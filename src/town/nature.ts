import * as T from 'three';
import { cyl, grp, mesh } from './kit';
import { noise2, palette, rng } from './shared';

function canopyGeo(r: number, seed: number, squash = 0.86, detail = 1) {
  const g = new T.SphereGeometry(r, 18 * detail, 12 * detail);
  const p = g.getAttribute('position') as T.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise2(x * 1.7 + seed, z * 1.7 + y * 1.4) * 0.34 + noise2(x * 4 + seed, y * 4 + z * 4) * 0.1;
    const k = 1 + (n - 0.22) * 0.55; p.setXYZ(i, x * k, y * k * squash, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A rounded two-tone broadleaf tree: bark trunk, 3 noisy canopy lobes shaded dark under, light above. */
export function tree(g: T.Object3D, x: number, z: number, s = 1, seed = 1, palIdx = 0, kind: 'round' | 'tall' | 'blossom' | 'flame' = 'round') {
  const r = rng(seed * 977 + 13), t = grp(g, x, 0, z, r() * 6.28);
  const h = (kind === 'tall' ? 2.6 : 1.9) * s;
  const broad = kind === 'tall';
  cyl(t, 0, 0, 0, 0.14 * s, 0.24 * s, h, palette.bark, 'bark', { sides: 9 });
  const col = kind === 'blossom' ? palette.blossom[palIdx % 3] : kind === 'flame' ? palette.flame[palIdx % 3] : palette.canopy[palIdx % palette.canopy.length];
  const lobes: [number, number, number, number][] = kind === 'tall'
    ? [[0, h + 1.5 * s, 0, 1.55 * s], [0.5 * s, h + 0.7 * s, 0.3 * s, 1.1 * s], [-0.5 * s, h + 0.9 * s, -0.3 * s, 1.0 * s]]
    : [[0, h + 0.75 * s, 0, 1.6 * s], [0.95 * s, h + 0.3 * s, 0.3 * s, 1.0 * s], [-0.85 * s, h + 0.4 * s, -0.4 * s, 1.05 * s]];
  lobes.forEach(([lx, ly, lz, lr], i) => {
    const m = mesh(t, canopyGeo(lr, seed + i * 7, 0.86), col, 'foliage', { ramp: [0.72, 1.14], jitter: 0.05 });
    m.position.set(lx, ly, lz);
  });
  return t;
}

/** A coconut / royal palm: curved ringed trunk and a crown of drooping fronds. */
export function palm(g: T.Object3D, x: number, z: number, h = 6, seed = 1, lean = 0.3) {
  const r = rng(seed * 331 + 5), p = grp(g, x, 0, z, r() * 6.28);
  const pts = [0, 0.35, 0.7, 1].map((t) => new T.Vector3(Math.sin(t * 1.4) * lean * h * 0.18 * t, t * h, 0));
  const curve = new T.CatmullRomCurve3(pts);
  const tube = new T.TubeGeometry(curve, 14, 0.2, 9, false);
  const tp = tube.getAttribute('position') as T.BufferAttribute;
  for (let i = 0; i < tp.count; i++) { const k = 1 - (tp.getY(i) / h) * 0.32; const c = curve.getPointAt(Math.min(1, Math.max(0, tp.getY(i) / h))); tp.setX(i, c.x + (tp.getX(i) - c.x) * k); tp.setZ(i, (tp.getZ(i)) * k); }
  tube.computeVertexNormals();
  mesh(p, tube, '#a5977c', 'bark', { jitter: 0.04 });
  const top = curve.getPoint(1), crown = new T.Group(); crown.position.copy(top); p.add(crown);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.3, len = 2.6 + r() * 0.8, droop = 0.6 + r() * 0.3, segs = 7, w = 0.52;
    const v: number[] = [], idx: number[] = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, fw = w * Math.sin(Math.min(1, t * 1.15 + 0.08) * Math.PI * 0.92) + 0.02;
      const px = t * len, py = 0.45 * Math.sin(t * 1.6) * len * 0.35 - droop * t * t * len * 0.55;
      v.push(px, py, -fw, px, py + 0.04, fw);
      if (s) { const b = (s - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); geo.setIndex(idx);
    // double-sided: append the reverse winding
    const back = idx.slice().reverse(); geo.setIndex([...idx, ...back]); geo.computeVertexNormals();
    const f = mesh(crown, geo, i % 2 ? palette.palm : palette.palmLight, 'foliage', { ramp: [0.78, 1.1], noShadow: i % 2 === 0, jitter: 0.06 });
    f.rotation.y = a; f.rotation.z = 0.1 + r() * 0.2;
  }
  for (let i = 0; i < 3; i++) { const c = mesh(crown, new T.SphereGeometry(0.16, 8, 6), '#7a5c32', 'bark', {}); c.position.set(Math.cos(i * 2.1) * 0.22, -0.2, Math.sin(i * 2.1) * 0.22); }
  return p;
}

/** A clipped hedge run along a straight line. */
export function hedge(g: T.Object3D, x0: number, z0: number, x1: number, z1: number, h = 0.8, w = 0.7) {
  const len = Math.hypot(x1 - x0, z1 - z0), hg = grp(g, (x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0));
  const geo = new T.CapsuleGeometry(w / 2, Math.max(0.01, len - w), 4, 10);
  geo.rotateX(Math.PI / 2); geo.scale(1, h / w, 1);
  const m = mesh(hg, geo, palette.hedge, 'foliage', { ramp: [0.78, 1.1] }); m.position.y = h / 2 - 0.02;
}
export function bush(g: T.Object3D, x: number, z: number, r = 0.7, seed = 1, colour: string = palette.hedge) {
  const m = mesh(g, canopyGeo(r, seed, 0.8, 0.7), colour, 'foliage', { ramp: [0.74, 1.12], jitter: 0.07 }); m.position.set(x, r * 0.6, z);
}
export { canopyGeo };
