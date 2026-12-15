import * as T from 'three';
import { block, box, cyl, grp, mesh, prism } from './kit';
import { palette } from './shared';
import { GATE, ISLAND_R, PARK, PLOT, POND_Y, ROAD_IN, ROAD_OUT, SIDEWALK, SITES, TRACK, WALL, pondR, trackPoint } from './plan';

export function rrShape(hx: number, hz: number, r: number) {
  const s = new T.Shape(), x = hx, z = hz;
  s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.absarc(x - r, -z + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, z - r); s.absarc(x - r, z - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, z); s.absarc(-x + r, z - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -z + r); s.absarc(-x + r, -z + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
export function rrRing(inner: { hx: number; hz: number }, outer: { hx: number; hz: number }, ri: number, ro: number) {
  const s = rrShape(outer.hx, outer.hz, ro), h = rrShape(inner.hx, inner.hz, ri); s.holes.push(new T.Path(h.getPoints(24).reverse())); return s;
}
export function slab(g: T.Object3D, shape: T.Shape, y0: number, h: number, colour: string, kind: Parameters<typeof mesh>[3], o: { bevel?: number; overhang?: boolean; floor?: number; jitter?: number } = {}) {
  const geo = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: !!o.bevel, bevelSize: o.bevel ?? 0, bevelThickness: o.bevel ?? 0, bevelSegments: 1, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0);
  return mesh(g, geo, colour, kind, { jitter: 0.012, ...o });
}
const pondPts = (inset = 0, n = 120) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = pondR(a) + inset; return new T.Vector2(r * Math.sin(a), -r * Math.cos(a)); });
export const pondShape = (inset = 0) => new T.Shape(pondPts(inset));
export function pondRing(inner: number, outer: number) { const s = new T.Shape(pondPts(outer)); s.holes.push(new T.Path(pondPts(inner).reverse())); return s; }

/** A ribbon of constant width along a curve, as a flat paving slab. */
export function ribbon(g: T.Object3D, pts: { x: number; z: number }[], w: number, y0: number, h: number, colour: string, kind: Parameters<typeof mesh>[3], closed = false) {
  const L: T.Vector2[] = [], R: T.Vector2[] = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], c = pts[i];
    let tx = b.x - a.x, tz = b.z - a.z; if (!closed && (i === 0 || i === n - 1)) { tx = (i === 0 ? pts[1].x - c.x : c.x - pts[n - 2].x); tz = (i === 0 ? pts[1].z - c.z : c.z - pts[n - 2].z); }
    const len = Math.hypot(tx, tz) || 1, nx = -tz / len, nz = tx / len;
    L.push(new T.Vector2(c.x + nx * w / 2, -(c.z + nz * w / 2))); R.push(new T.Vector2(c.x - nx * w / 2, -(c.z - nz * w / 2)));
  }
  let shape: T.Shape;
  if (closed) { shape = new T.Shape(L); shape.holes.push(new T.Path(R.reverse())); }
  else shape = new T.Shape([...L, ...R.reverse()]);
  return slab(g, shape, y0, h, colour, kind, { jitter: 0.015 });
}
const straight = (x0: number, z0: number, x1: number, z1: number, n = 10) => Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / n, z: z0 + ((z1 - z0) * i) / n }));
export const pathTo = (g: T.Object3D, x0: number, z0: number, x1: number, z1: number, w = 2.0) => ribbon(g, straight(x0, z0, x1, z1), w, 0, 0.05, palette.path, 'paving');

/**
 * The diorama: strata under the plot (rock, clay, topsoil, all visible at the cut), then streets, pavements,
 * the park lawn with its perimeter wall, the jogging track, paths, pond coping and the bridge.
 */
export function buildGround(g: T.Object3D) {
  const plot = rrShape(PLOT.hx, PLOT.hz, 2.2);
  slab(g, plot, -6.2, 3.6, palette.rock, 'stone');                                         // bedrock
  slab(g, rrShape(PLOT.hx + 0.04, PLOT.hz + 0.04, 2.2), -2.6, 1.7, palette.clay, 'stone');   // clay
  slab(g, rrShape(PLOT.hx + 0.08, PLOT.hz + 0.08, 2.2), -0.9, 0.9, palette.soilTop, 'stone'); // topsoil
  slab(g, rrShape(PLOT.hx, PLOT.hz, 2.2), -0.04, 0.04, palette.pave, 'paving');             // city ground between blocks
  // streets and pavements
  slab(g, rrRing(ROAD_IN, ROAD_OUT, 3, 7), 0, 0.06, palette.road, 'asphalt');
  slab(g, rrRing(ROAD_IN, { hx: ROAD_IN.hx + 0.06, hz: ROAD_IN.hz + 0.06 }, 3, 3.1), 0, 0.14, palette.kerb, 'paving');
  slab(g, rrRing(WALL, ROAD_IN, 0.8, 3), 0, 0.14, palette.paveDark, 'paving');
  slab(g, rrRing({ hx: ROAD_OUT.hx, hz: ROAD_OUT.hz }, { hx: ROAD_OUT.hx + 2.2, hz: ROAD_OUT.hz + 2.2 }, 7, 9), 0, 0.14, palette.paveDark, 'paving');
  const mid = { hx: (ROAD_IN.hx + ROAD_OUT.hx) / 2, hz: (ROAD_IN.hz + ROAD_OUT.hz) / 2 };
  slab(g, rrRing({ hx: mid.hx - 0.07, hz: mid.hz - 0.07 }, { hx: mid.hx + 0.07, hz: mid.hz + 0.07 }, 5, 5.2), 0.06, 0.006, palette.roadLine, 'paint');
  // the park: lawn with a low perimeter wall (and a gate on the south side)
  { const lawn = rrShape(PARK.hx, PARK.hz, 1.6); lawn.holes.push(new T.Path(pondPts(0.02).reverse())); slab(g, lawn, 0, 0.1, palette.grass, 'grass'); }
  slab(g, rrRing({ hx: PARK.hx, hz: PARK.hz }, WALL, 1.6, 2.4), 0, 0.55, palette.blonde, 'ashlar', { bevel: 0.05 });
  slab(g, rrRing({ hx: PARK.hx + 0.1, hz: PARK.hz + 0.1 }, WALL, 1.7, 2.4), 0.55, 0.16, palette.trim, 'stone', { bevel: 0.04, overhang: true });
  // jogging track (rubber, with a lane line) and the entrance avenue
  const tp = Array.from({ length: 96 }, (_, i) => trackPoint(i / 96));
  ribbon(g, tp, TRACK.w, 0, 0.07, palette.rubber, 'paving', true);
  ribbon(g, tp.map((p) => ({ x: p.x * 1.002, z: p.z * 1.002 })), 0.08, 0.07, 0.006, palette.rubberLine, 'paint', true);
  ribbon(g, [{ x: 0, z: GATE.z + 1.6 }, { x: 0.3, z: GATE.z - 4 }, { x: -0.2, z: GATE.z - 8.5 }, { x: 0, z: 11.4 }], 3.0, 0, 0.06, palette.path, 'paving');
  block(g, 0, 0, WALL.hz - 0.45, 3.4, 0.62, 2.0, palette.path, 'paving', { bevel: 0.03 });
  // pond: coping, paved apron, floor
  slab(g, pondRing(-0.02, 0.85), 0, 0.34, palette.trim, 'ashlar', { bevel: 0.05 });
  slab(g, pondRing(0.85, 2.4), 0, 0.05, palette.paveDark, 'paving');
  slab(g, pondShape(-0.05), -0.12, 0.2, '#c8bb98', 'paving');
  // island under the pavilion, with a low ashlar rim
  slab(g, (() => { const s = new T.Shape(); s.absarc(0, 0, ISLAND_R, 0, Math.PI * 2, false); return s; })(), 0, 0.36, palette.pale, 'paving');
  // footpaths to every building door
  for (const id of ['library', 'observatory', 'hall', 'treasury', 'noticeboard', 'glasshouse'] as const) {
    const s = SITES[id], r = Math.hypot(s.x, s.z), d = 5.8, a = Math.atan2(s.x, s.z);
    pathTo(g, s.x - (s.x / r) * d, s.z - (s.z / r) * d, Math.sin(a) * (pondR(a) + 1.4), Math.cos(a) * (pondR(a) + 1.4), 1.9);
  }
  // arched footbridge from the south apron to the island
  const br = grp(g, 0, 0, 0);
  const steps = 14, x0 = 0, zA = ISLAND_R - 0.2, zB = pondR(0) + 0.9;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps, z = zA + (zB - zA) * t, y = 0.5 + Math.sin(t * Math.PI) * 0.75;
    block(br, x0, y - 0.22, z, 3.0, 0.22, (zB - zA) / steps + 0.03, palette.pave, 'paving', { bevel: 0.015 });
    for (const s of [-1, 1]) { block(br, s * 1.45, y - 0.22, z, 0.2, 0.62, (zB - zA) / steps + 0.03, palette.blonde, 'ashlar', { bevel: 0.03, overhang: i % 3 === 1 }); }
  }
  for (const s of [-1, 1]) for (const zz of [zA + 0.1, zB - 0.1]) block(br, s * 1.45, 0.2, zz, 0.36, 1.2, 0.36, palette.trim, 'stone', { bevel: 0.05 });
  // gate piers and an arch lintel at the south entrance
  for (const s of [-1, 1]) {
    block(g, s * 2.5, 0, WALL.hz - 0.45, 1.0, 2.9, 1.0, palette.blonde, 'ashlar', { bevel: 0.05 });
    block(g, s * 2.5, 2.9, WALL.hz - 0.45, 1.2, 0.22, 1.2, palette.trim, 'stone', { bevel: 0.04, overhang: true });
    cyl(g, s * 2.5, 3.12, WALL.hz - 0.45, 0.05, 0.3, 0.34, palette.copper, 'copper', { sides: 12 });
  }
  box(g, 0, 3.0, WALL.hz - 0.45, 5.0, 0.2, 0.3, palette.palm, 'paint', {});
  return { plot };
}
/** A planted bed: soil, a border of low blooms and a scatter of flower heads. */
export function bed(g: T.Object3D, x: number, z: number, w: number, d: number, ry: number, seed: number) {
  const bg = grp(g, x, 0, z, ry);
  block(bg, 0, 0, 0, w, 0.18, d, palette.soil, 'grass', { jitter: 0.05 });
  for (let i = 0; i < Math.round(w * d * 3.4); i++) {
    const px = (((Math.sin(i * 12.9898 + seed) * 43758.5453) % 1) + 1) % 1, pz = (((Math.sin(i * 78.233 + seed * 3.1) * 12345.678) % 1) + 1) % 1;
    const c = palette.flowers[Math.floor(px * 977) % palette.flowers.length];
    const f = mesh(bg, new T.IcosahedronGeometry(0.09 + (i % 3) * 0.02, 0), c, 'foliage', { noShadow: true, jitter: 0.06 });
    f.position.set((px - 0.5) * (w - 0.3), 0.3 + (i % 4) * 0.02, (pz - 0.5) * (d - 0.3));
  }
}
export { box, prism, SIDEWALK };
