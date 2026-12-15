import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { palette, info, type Kind, type PartInfo } from './shared';

/**
 * The kit every building is assembled from. All geometry is authored in metres. Meshes carry only
 * what batch() needs (kind, colour, flags in userData); materials are assigned when the town is baked.
 */
type Opt = Partial<Pick<PartInfo, 'overhang' | 'ramp' | 'floor' | 'noShadow' | 'free' | 'jitter'>> & {
  bevel?: number; segments?: number; ry?: number; rx?: number; rz?: number;
};
const col = (c: string | T.Color) => (c instanceof T.Color ? c.clone() : new T.Color(c));
const ph = new T.MeshBasicMaterial();

const boxCache = new Map<string, T.BufferGeometry>();
function roundedBox(w: number, h: number, d: number, r: number, seg: number) {
  const key = [w, h, d, r, seg].map((n) => n.toFixed(3)).join('|');
  let g = boxCache.get(key);
  if (!g) { g = new RoundedBoxGeometry(w, h, d, seg, r); boxCache.set(key, g); }
  return g;
}

export function mesh(g: T.Object3D, geo: T.BufferGeometry, colour: string | T.Color, kind: Kind, o: Opt = {}) {
  const m = new T.Mesh(geo, ph);
  const u = m.userData as PartInfo;
  u.kind = kind; u.colour = col(colour);
  if (o.overhang) u.overhang = true;
  if (o.ramp) u.ramp = o.ramp;
  if (o.floor !== undefined) u.floor = o.floor;
  if (o.noShadow) u.noShadow = true;
  if (o.free) u.free = true;
  if (o.jitter !== undefined) u.jitter = o.jitter;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rx) m.rotation.x = o.rx;
  if (o.rz) m.rotation.z = o.rz;
  g.add(m);
  return m;
}

export const grp = (parent: T.Object3D, x = 0, y = 0, z = 0, ry = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  return g;
};

/** Box centred on (x, y, z). Soft edge: r = clamp(0.2 * thinnest, 0.03, 0.12); plates under 0.06 stay sharp. */
export function box(g: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, colour: string | T.Color, kind: Kind, o: Opt = {}) {
  const thin = Math.min(w, h, d);
  const metal = kind === 'metal' ? 0.6 : 1;
  const r = thin < 0.06 ? 0 : Math.min(o.bevel ?? T.MathUtils.clamp(0.2 * thin, 0.03, 0.12) * metal, thin * 0.45);
  const geo = r > 0 ? roundedBox(w, h, d, r, o.segments ?? 2) : new T.BoxGeometry(w, h, d);
  const m = mesh(g, geo, colour, kind, o);
  m.position.set(x, y, z);
  return m;
}
/** Box standing on y0 (base-aligned), centred on x, z. */
export const block = (g: T.Object3D, x: number, y0: number, z: number, w: number, h: number, d: number, colour: string | T.Color, kind: Kind, o: Opt = {}) =>
  box(g, x, y0 + h / 2, z, w, h, d, colour, kind, o);

export function cyl(g: T.Object3D, x: number, y0: number, z: number, rTop: number, rBot: number, h: number, colour: string | T.Color, kind: Kind, o: Opt & { sides?: number } = {}) {
  const r = Math.max(rTop, rBot);
  const sides = o.sides ?? (r < 0.06 ? 8 : r < 0.2 ? 14 : 24);
  const m = mesh(g, new T.CylinderGeometry(rTop, rBot, h, sides), colour, kind, o);
  m.position.set(x, y0 + h / 2, z);
  return m;
}
export function sphere(g: T.Object3D, x: number, y: number, z: number, r: number, colour: string | T.Color, kind: Kind, o: Opt = {}) {
  const m = mesh(g, new T.SphereGeometry(r, 20, 14), colour, kind, o);
  m.position.set(x, y, z);
  return m;
}
export function dome(g: T.Object3D, x: number, y0: number, z: number, r: number, colour: string | T.Color, kind: Kind, o: Opt = {}) {
  const m = mesh(g, new T.SphereGeometry(r, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2), colour, kind, { overhang: true, ...o });
  m.position.set(x, y0, z);
  return m;
}
/** A four-sided pyramid (hip roof or spire), flat-shaded, w x d at the foot. */
export function pyramid(g: T.Object3D, x: number, y0: number, z: number, w: number, d: number, h: number, colour: string | T.Color, kind: Kind, o: Opt = {}) {
  let geo: T.BufferGeometry = new T.ConeGeometry(Math.SQRT1_2, h, 4, 1);
  geo.rotateY(Math.PI / 4);
  geo = geo.toNonIndexed(); geo.computeVertexNormals();
  const m = mesh(g, geo, colour, kind, { overhang: true, ...o });
  m.scale.set(w, 1, d); m.position.set(x, y0 + h / 2, z);
  return m;
}
/** A frustum roof (truncated pyramid), for tiered joglo-style roofs. */
export function frustum(g: T.Object3D, x: number, y0: number, z: number, w0: number, d0: number, w1: number, d1: number, h: number, colour: string | T.Color, kind: Kind, o: Opt = {}) {
  const geo = new T.BufferGeometry();
  const a = [[-w0, -d0], [w0, -d0], [w0, d0], [-w0, d0]].map(([px, pz]) => [px / 2, 0, pz / 2]);
  const b = [[-w1, -d1], [w1, -d1], [w1, d1], [-w1, d1]].map(([px, pz]) => [px / 2, h, pz / 2]);
  const v: number[] = [];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; v.push(...a[i], ...b[j], ...a[j], ...a[i], ...b[i], ...b[j]); }
  v.push(...b[0], ...b[2], ...b[1], ...b[0], ...b[3], ...b[2]);
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
  const m = mesh(g, geo, colour, kind, { overhang: true, ...o });
  m.position.set(x, y0, z);
  return m;
}

/** Extrude a plan polygon (x, z points) up by h from y0. */
export function prism(g: T.Object3D, pts: [number, number][], y0: number, h: number, colour: string | T.Color, kind: Kind, o: Opt & { bev?: number } = {}) {
  const s = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)));
  const bv = o.bev ?? 0;
  const geo = new T.ExtrudeGeometry(s, { depth: h - 2 * bv, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 20 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, y0 + bv, 0);
  return mesh(g, geo, colour, kind, o);
}

/** Gable roof: two bevelled slabs meeting at a ridge along z, with eave overhang and a ridge cap. */
export function gable(g: T.Object3D, x: number, y0: number, z: number, w: number, d: number, rise: number, ov: number, colour: string | T.Color, kind: Kind, o: { thick?: number; ridge?: string; ovEnd?: number } = {}) {
  const hs = w / 2 + ov, L = Math.hypot(hs, rise), ang = Math.atan2(rise, hs), t = o.thick ?? 0.16, dd = d + 2 * (o.ovEnd ?? ov * 0.6);
  const rg = new T.Group(); rg.position.set(x, y0, z); g.add(rg);
  for (const s of [-1, 1]) {
    const m = box(rg, (s * hs) / 2, rise / 2 + 0.02, 0, L + 0.04, t, dd, colour, kind, { overhang: true, bevel: 0.04 });
    m.rotation.z = -s * ang;
  }
  cyl(rg, 0, rise - 0.04 - dd / 2, 0, 0.09, 0.09, dd, o.ridge ?? colour, kind, { sides: 8 }).rotation.x = Math.PI / 2; // centre on the ridge line
  return rg;
}
/** Triangular gable-end fill under a gable roof, facing +z at local z = zf. */
export function gableEnd(g: T.Object3D, x: number, y0: number, zf: number, w: number, rise: number, colour: string | T.Color, kind: Kind) {
  const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, rise)]);
  const m = mesh(g, new T.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }), colour, kind);
  m.position.set(x, y0, zf - 0.06);
  return m;
}

function archShape(w: number, h: number, arch: boolean, x0 = 0, y0 = 0) {
  const s = new T.Shape(), hw = w / 2, r = hw, sh = arch ? h - r : h;
  s.moveTo(x0 - hw, y0);
  s.lineTo(x0 + hw, y0);
  s.lineTo(x0 + hw, y0 + sh);
  if (arch) s.absarc(x0, y0 + sh, r, 0, Math.PI, false); else s.lineTo(x0 - hw, y0 + sh);
  s.lineTo(x0 - hw, y0);
  return s;
}
/** A bevelled frame ring (rectangular or arched), `deep` out of the wall face at local z = 0 and standing on y0. */
export function frameRing(g: T.Object3D, x: number, y0: number, z: number, w: number, h: number, t: number, deep: number, colour: string | T.Color, kind: Kind, arch = false) {
  const s = archShape(w, h, arch);
  const hole = new T.Path();
  const iw = w - 2 * t, ih = h - 2 * t, ir = iw / 2, ish = arch ? ih - ir : ih;
  hole.moveTo(-iw / 2, t); hole.lineTo(iw / 2, t); hole.lineTo(iw / 2, t + ish);
  if (arch) hole.absarc(0, t + ish, ir, 0, Math.PI, false); else hole.lineTo(-iw / 2, t + ish);
  hole.lineTo(-iw / 2, t);
  s.holes.push(hole);
  const geo = new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 14 });
  const m = mesh(g, geo, colour, kind);
  m.position.set(x, y0, z);
  return m;
}
/** Window on a wall face (local +z out). Frame, mullions, sill, glass pane carrying its own night light. */
export function windowAt(g: T.Object3D, x: number, y0: number, z: number, w: number, h: number, o: { arch?: boolean; frame?: string; level?: number; tint?: number; out?: number; bars?: boolean; sill?: boolean; t?: number } = {}) {
  const t = o.t ?? 0.09, arch = !!o.arch, frame = o.frame ?? palette.frame;
  const pane = mesh(g, new T.ExtrudeGeometry(archShape(w - t, h - t, arch, 0, 0), { depth: 0.04, bevelEnabled: false, curveSegments: 14 }), palette.glass, 'glass');
  pane.position.set(x, y0 + t / 2, z - 0.01);
  pane.userData.glass = { level: o.level ?? 0.7, tint: o.tint ?? 0, out: o.out ?? 0.8 };
  frameRing(g, x, y0, z, w, h, t, 0.1, frame, 'paint', arch);
  if (o.bars !== false) {
    const sh = arch ? h - w / 2 : h;
    block(g, x, y0 + sh * 0.5, z + 0.04, w - t, 0.045, 0.06, frame, 'paint', { bevel: 0.015 });
    block(g, x, y0 + t / 2, z + 0.04, 0.045, sh - t, 0.06, frame, 'paint', { bevel: 0.015 });
  }
  if (o.sill !== false) block(g, x, y0 - 0.06, z + 0.07, w + 0.24, 0.1, 0.22, palette.trim, 'stone', { overhang: true, bevel: 0.03 });
  return pane;
}
export function door(g: T.Object3D, x: number, y0: number, z: number, w: number, h: number, colour: string, o: { arch?: boolean; frame?: string } = {}) {
  const arch = !!o.arch;
  const leaf = mesh(g, new T.ExtrudeGeometry(archShape(w - 0.14, h - 0.07, arch), { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 14 }), colour, 'wood');
  leaf.position.set(x, y0, z - 0.02);
  frameRing(g, x, y0, z, w, h, 0.1, 0.14, o.frame ?? palette.trim, 'stone', arch);
  block(g, x + w * 0.28, y0 + h * 0.4, z + 0.1, 0.05, 0.05, 0.06, palette.brass, 'metal', { bevel: 0.02 });
  block(g, x, y0 - 0.0, z + 0.14, w + 0.4, 0.08, 0.5, palette.plinth, 'stone', { bevel: 0.03 });
  return leaf;
}
export function column(g: T.Object3D, x: number, y0: number, z: number, h: number, r: number, colour: string, kind: Kind = 'stone') {
  cyl(g, x, y0, z, r * 1.5, r * 1.6, 0.18, colour, kind, { sides: 20 });
  cyl(g, x, y0 + 0.18, z, r * 0.84, r, h - 0.4, colour, kind, { sides: 22 });
  cyl(g, x, y0 + h - 0.22, z, r * 1.4, r * 0.9, 0.12, colour, kind, { sides: 20 });
  block(g, x, y0 + h - 0.1, z, r * 3.2, 0.1, r * 3.2, colour, kind, { bevel: 0.03 });
}
/** A stepped plinth course round a footprint. */
export function plinth(g: T.Object3D, x: number, z: number, w: number, d: number, h = 0.5, colour: string = palette.plinth) {
  return block(g, x, 0, z, w + 0.24, h, d + 0.24, colour, 'ashlar', { bevel: 0.05 });
}
/** Rooftop chimney / vent cluster etc. */
export const chimney = (g: T.Object3D, x: number, y0: number, z: number, w = 0.5, h = 1.1) => {
  block(g, x, y0, z, w, h, w, palette.brick, 'brick', { bevel: 0.04 });
  block(g, x, y0 + h, z, w + 0.12, 0.1, w + 0.12, palette.trim, 'stone', { bevel: 0.03 });
};
export const quoins = (g: T.Object3D, x: number, y0: number, z: number, h: number, depthA: number, depthB: number, colour: string, courses: number) => {
  for (let i = 0; i < courses; i++) {
    const hh = h / courses, long = i % 2 === 0;
    block(g, x + (long ? 0 : 0), y0 + i * hh, z, long ? depthA : depthB, hh - 0.02, long ? depthB : depthA, colour, 'ashlar', { bevel: 0.02 });
  }
};
export { archShape };
