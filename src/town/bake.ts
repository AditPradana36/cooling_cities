import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUND_KINDS, PATTERN, hash1, info, type Kind } from './shared';
import type { Materials } from './materials';

/**
 * Static batching by surface family. Every part is moved into one frame, given
 *   color  - its palette colour x a small per-part tone x a top-lit gradient (feet darker, tops lighter),
 *   aBake  - (height above floor, depth under the nearest overhang, 0, pattern id) as normalised bytes,
 *   aWin   - (night level, tint, out-time, 0) for glass panes,
 * and merged by kind. Contact and eave shading are therefore free at runtime: the fragment shader reads them.
 * No SSAO and no outlines: both draw ghost copies of thin shapes.
 */
export const BAKE_RANGE = 4;
export type BakeStats = { tris: number; meshes: number };

export function* bakeGen(root: T.Object3D, mats: Materials, opts: { local?: boolean; stats?: BakeStats } = {}): Generator<string, T.Group, void> {
  root.updateMatrixWorld(true);
  const inv = opts.local ? root.matrixWorld.clone().invert() : null;
  type Part = { mesh: T.Mesh; geo: T.BufferGeometry; kind: Kind; box: T.Box3 };
  const parts: Part[] = [];
  root.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh || !info(m).kind) return;
    const geo = m.geometry.clone();
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
    geo.clearGroups();
    const mx = inv ? inv.clone().multiply(m.matrixWorld) : m.matrixWorld;
    geo.applyMatrix4(mx);
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    if (!geo.index) { const n = geo.getAttribute('position').count; const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) idx[i] = i; geo.setIndex(new T.BufferAttribute(idx, 1)); }
    geo.computeBoundingBox();
    parts.push({ mesh: m, geo, kind: info(m).kind, box: geo.boundingBox!.clone() });
  });
  yield 'collect';
  const casters = parts.filter((p) => info(p.mesh).overhang);
  const out = new Map<string, T.BufferGeometry[]>();
  let n = 0;
  for (const [pi, p] of parts.entries()) {
    const u = info(p.mesh), pos = p.geo.getAttribute('position') as T.BufferAttribute, count = pos.count;
    const colour = new Float32Array(count * 3), bake = new Uint8Array(count * 4), win = new Float32Array(count * 4);
    const ground = GROUND_KINDS.has(p.kind), floor = u.floor ?? 0, jit = u.jitter ?? 0.025;
    const tone = 1 + (hash1(pi * 1.731 + 0.3) - 0.5) * 2 * jit;
    const lo = p.box.min.y, span = Math.max(1e-4, p.box.max.y - lo), pat = PATTERN[p.kind];
    for (let i = 0; i < count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      let k: number;
      if (u.ramp) k = T.MathUtils.lerp(u.ramp[0], u.ramp[1], T.MathUtils.clamp((y - lo) / span, 0, 1));
      else if (ground || u.free) k = 1;
      else k = T.MathUtils.lerp(0.93, 1.05, T.MathUtils.clamp((y - floor) / 5, 0, 1));
      colour[i * 3] = u.colour.r * tone * k; colour[i * 3 + 1] = u.colour.g * tone * k; colour[i * 3 + 2] = u.colour.b * tone * k;
      let h = ground || u.free ? BAKE_RANGE : T.MathUtils.clamp(y - floor, 0, BAKE_RANGE);
      let eave = BAKE_RANGE;
      if (!ground && !u.free && p.kind !== 'foliage') {
        for (const c of casters) {
          if (c === p) continue;
          const b = c.box;
          if (x > b.min.x - 0.04 && x < b.max.x + 0.04 && z > b.min.z - 0.04 && z < b.max.z + 0.04 && b.min.y > y + 0.03) { const d = b.min.y - y; if (d < eave) eave = d; }
        }
      }
      bake[i * 4] = Math.round((h / BAKE_RANGE) * 255); bake[i * 4 + 1] = Math.round((eave / BAKE_RANGE) * 255); bake[i * 4 + 2] = 0; bake[i * 4 + 3] = pat;
      if (u.glass) { win[i * 4] = u.glass.level; win[i * 4 + 1] = u.glass.tint; win[i * 4 + 2] = u.glass.out; }
    }
    p.geo.setAttribute('color', new T.BufferAttribute(colour, 3));
    p.geo.setAttribute('aBake', new T.BufferAttribute(bake, 4, true));
    p.geo.setAttribute('aWin', new T.BufferAttribute(win, 4));
    const key = p.kind + (u.noShadow ? ':ns' : '');
    (out.get(key) ?? out.set(key, []).get(key)!).push(p.geo);
    if (++n % 60 === 0) yield 'bake';
  }
  const group = new T.Group();
  for (const [key, list] of out) {
    const kind = key.split(':')[0] as Kind;
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (!merged) continue;
    merged.computeBoundingSphere();
    const m = new T.Mesh(merged, mats.get(kind));
    m.name = key; m.castShadow = !GROUND_KINDS.has(kind) && kind !== 'glazing' && !key.endsWith(':ns'); if (kind === 'glazing') m.renderOrder = 5; m.receiveShadow = true; m.frustumCulled = false;
    group.add(m);
    if (opts.stats) { opts.stats.tris += (merged.index!.count / 3) | 0; opts.stats.meshes++; }
    yield 'merge';
  }
  return group;
}
