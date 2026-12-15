import * as T from 'three';
import { block, box, chimney, column, cyl, door, dome, frustum, gable, gableEnd, grp, mesh, plinth, pyramid, quoins, sphere, windowAt } from './kit';
import { palette, rng, type Ctx } from './shared';
import { palm } from './nature';
import { SITES } from './plan';
import type { BuildingId } from '../content';
import { bench, lamp, planter } from './props';
import { bed } from './ground';
import { tree } from './nature';

/**
 * One function per building. Dimensions are named constants; every member is at least 0.07 thick
 * (most 0.12+) so detail still reads from the far camera. Local frame: front is +z, origin at the
 * footprint centre, y up from the ground.
 */
const lights = (r: () => number, lit = 0.7) => ({ level: r() < lit ? 0.55 + r() * 0.45 : 0, tint: r() < 0.12 ? 1 : 0, out: 0.3 + r() * 0.65 });
const place = (root: T.Object3D, id: BuildingId) => { const s = SITES[id]; return grp(root, s.x, 0, s.z, s.ry); };

/** Window ranks along a wall: a row of equal windows at the given x positions. */
function row(g: T.Object3D, xs: number[], y0: number, z: number, w: number, h: number, r: () => number, o: Parameters<typeof windowAt>[6] = {}, lit = 0.7) {
  for (const x of xs) windowAt(g, x, y0, z, w, h, { ...lights(r, lit), ...o });
}
const wallFrame = (b: T.Object3D, side: 1 | -1, half: number) => grp(b, side * half, 0, 0, side * Math.PI / 2);

/* ───────────────────────── Park Pavilion (About) ───────────────────────── */
export function buildPavilion(root: T.Object3D, ctx: Ctx) {
  const b = place(root, 'pavilion'), r = rng(11);
  const R = 3.45, N = 10, H = 3.7;
  cyl(b, 0, 0.05, 0, 5.3, 5.5, 0.28, palette.blonde, 'ashlar', { sides: 48 });
  cyl(b, 0, 0.33, 0, 4.7, 4.9, 0.28, palette.pale, 'ashlar', { sides: 48 });
  cyl(b, 0, 0.61, 0, 4.2, 4.3, 0.18, palette.trim, 'stone', { sides: 48 });
  cyl(b, 0, 0.78, 0, 3.9, 3.9, 0.04, palette.pave, 'paving', { sides: 48 });
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; column(b, Math.sin(a) * R, 0.8, Math.cos(a) * R, H, 0.26, palette.trim); }
  // entablature: architrave ring, frieze with teal band, cornice
  cyl(b, 0, 0.8 + H, 0, 3.95, 3.95, 0.42, palette.trim, 'stone', { sides: 48, overhang: true });
  cyl(b, 0, 0.8 + H + 0.42, 0, 3.8, 3.8, 0.34, palette.teal, 'paint', { sides: 48 });
  cyl(b, 0, 0.8 + H + 0.76, 0, 4.15, 4.0, 0.22, palette.trim, 'stone', { sides: 48, overhang: true });
  const yd = 0.8 + H + 0.98;
  dome(b, 0, yd, 0, 3.7, palette.copper, 'copper', { ramp: [0.9, 1.1] });
  // lantern and finial
  cyl(b, 0, yd + 3.55, 0, 0.55, 0.62, 0.7, palette.trim, 'stone', { sides: 16 });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; box(b, Math.sin(a) * 0.5, yd + 3.9, Math.cos(a) * 0.5, 0.22, 0.4, 0.05, palette.glass, 'glass', { ry: a }).userData.glass = { level: 0.9, tint: 0, out: 1 }; }
  cyl(b, 0, yd + 4.25, 0, 0.01, 0.3, 0.45, palette.copperLight, 'copper', { sides: 14 });
  sphere(b, 0, yd + 4.78, 0, 0.1, palette.brass, 'metal');
  // the young tree at the centre (the project's subject), a bench ring
  tree(b, 0, 0, 0.5, 7, 1);
  cyl(b, 0, 0.8, 0, 0.9, 0.9, 0.22, palette.blonde, 'stone', { sides: 24 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; bench(b, Math.sin(a) * 2.3, Math.cos(a) * 2.3, a + Math.PI); }
  // steps down to the causeway on the south side
  for (let i = 0; i < 3; i++) block(b, 0, 0.3 - i * 0.1, 5.05 + i * 0.35, 3.4 + (2 - i) * 0.1, 0.5 - i * 0.18, 0.5, palette.pale, 'ashlar', { bevel: 0.04 });
  return b;
}

/* ───────────────────────── Library (Outputs) ───────────────────────── */
export function buildLibrary(root: T.Object3D, ctx: Ctx) {
  const b = place(root, 'library'), r = rng(23);
  const W = 10, D = 6.4, y0 = 0.5, HW = 5.3, F = D / 2, E = W / 2;
  plinth(b, 0, 0, W, D, 0.55, palette.plinth);
  block(b, 0, y0, 0, W, HW, D, palette.brick, 'brick', { bevel: 0.06 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) quoins(b, sx * E, y0, sz * F, HW, 0.5, 0.36, palette.blonde, 14);
  block(b, 0, 3.0, 0, W + 0.16, 0.2, D + 0.16, palette.trim, 'stone', { overhang: true, bevel: 0.04 });
  block(b, 0, y0 + HW - 0.05, 0, W + 0.5, 0.3, D + 0.5, palette.trim, 'stone', { overhang: true, bevel: 0.05 });
  const top = y0 + HW + 0.25, rise = 2.6, rg = grp(b, 0, top, 0, Math.PI / 2);
  gable(rg, 0, 0, 0, D, W, rise, 0.55, palette.slate, 'slate', { ridge: palette.slateLight });
  for (const s of [-1, 1]) { const ge = grp(b, s * E, top, 0, s * Math.PI / 2); gableEnd(ge, 0, -0.04, 0.02, D, rise - 0.08, palette.brick, 'brick'); windowAt(ge, 0, 0.5, 0.02, 0.9, 1.3, { arch: true, ...lights(r) }); }
  // front: arched ground-floor windows, tall upper windows, a pedimented door
  row(b, [-4.0, -2.5, 2.5, 4.0], y0 + 0.5, F, 1.0, 2.3, r, { arch: true });
  row(b, [-3.8, -1.9, 0, 1.9, 3.8], 3.5, F, 0.95, 1.65, r, { frame: palette.trim });
  door(b, 0, y0 + 0.08, F, 1.5, 2.35, palette.doorGreen, { arch: true });
  gableEnd(b, 0, 2.95, F + 0.3, 2.5, 0.55, palette.trim, 'stone');
  for (let i = 0; i < 3; i++) block(b, 0, y0 - 0.2 + i * 0.12, F + 0.7 - i * 0.2, 2.6 + (2 - i) * 0.3, 0.14, 0.5, palette.pale, 'ashlar', { bevel: 0.03 });
  for (const s of [-1, 1]) {
    const w = wallFrame(b, s as 1 | -1, E);
    row(w, [-1.7, 1.7], y0 + 0.5, 0, 1.0, 2.3, r, { arch: true }); row(w, [-1.7, 1.7], 3.5, 0, 0.95, 1.65, r, { frame: palette.trim });
  }
  // rear annex, cupola, chimneys
  block(b, 0, y0, -D / 2 - 1.5, 5.6, 3.2, 3.1, palette.brickDark, 'brick', { bevel: 0.05 });
  block(b, 0, y0 + 3.2, -D / 2 - 1.5, 6.0, 0.2, 3.5, palette.trim, 'stone', { overhang: true });
  const ridge = top + rise;
  block(b, 0, ridge - 0.5, 0, 1.5, 1.2, 1.5, palette.trim, 'render', { bevel: 0.05 });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const f = grp(b, 0, 0, 0, a); windowAt(f, 0, ridge - 0.3, 0.76, 0.5, 0.8, { arch: true, level: 0.9, out: 0.95, sill: false, bars: false }); }
  pyramid(b, 0, ridge + 0.7, 0, 1.9, 1.9, 1.5, palette.copper, 'copper');
  cyl(b, 0, ridge + 2.15, 0, 0.02, 0.05, 0.9, palette.metal, 'metal', { sides: 6 });
  chimney(b, -3.4, top + 1.3, -1.0, 0.6, 1.7); chimney(b, 3.4, top + 1.3, -1.0, 0.6, 1.7);
  bed(b, -5.8, F + 1.2, 2.6, 1.0, 0, 3); bed(b, 5.8, F + 1.2, 2.6, 1.0, 0, 4);
  return b;
}

/* ───────────────────────── Observatory (Data) ───────────────────────── */
export function buildObservatory(root: T.Object3D, ctx: Ctx) {
  const b = place(root, 'observatory'), r = rng(37);
  const W = 9.4, D = 6, F = D / 2, G = '#303b44';
  block(b, 0, 0, 0, W + 0.5, 0.3, D + 0.5, palette.plinth, 'ashlar', { bevel: 0.05 });
  block(b, 0, 0.3, 0, W, 3.0, D, palette.render, 'render', { bevel: 0.06 });
  // glazed ground-floor bays between slim piers
  for (let i = 0; i < 4; i++) { const x = -3.45 + i * 2.3; windowAt(b, x, 0.55, F, 1.9, 2.5, { frame: G, ...lights(r, 0.9), sill: false, t: 0.1 }); }
  for (let i = 0; i <= 4; i++) block(b, -4.6 + i * 2.3, 0.3, F + 0.04, 0.22, 3.0, 0.2, palette.white, 'render', { bevel: 0.04 });
  // timber-clad upper floor cantilevered forward, ribbon windows
  block(b, 0, 3.3, 0.45, W + 0.4, 2.7, D + 0.9, palette.woodLight, 'wood', { bevel: 0.05, overhang: true });
  row(b, [-3.1, 0, 3.1], 3.85, F + 0.9, 2.5, 1.5, r, { frame: G, bars: false }, 0.85);
  for (const s of [-1, 1]) { const w = grp(b, s * (W / 2 + 0.2), 0, 0.45, s * Math.PI / 2); row(w, [-1.4, 1.4], 3.85, 0, 1.4, 1.5, r, { frame: G }); }
  block(b, 0, 6.0, 0.45, W + 1.4, 0.3, D + 1.9, palette.white, 'render', { overhang: true, bevel: 0.05 });
  // observatory dome on a drum, sensor mast, dish, solar panels
  cyl(b, -2.4, 6.3, -0.4, 1.55, 1.7, 0.55, palette.white, 'render', { sides: 28 });
  dome(b, -2.4, 6.85, -0.4, 1.55, '#eef0ee', 'paint', {});
  block(b, -2.4, 6.95, 0.75, 0.55, 1.35, 0.35, '#1f2a31', 'metal', { bevel: 0.03 });
  cyl(b, 2.8, 6.3, -1.2, 0.09, 0.12, 3.4, palette.metal, 'metal', { sides: 10 });
  box(b, 2.8, 9.0, -1.2, 1.2, 0.08, 0.08, palette.metal, 'metal', {}); box(b, 2.8, 8.7, -1.2, 0.08, 0.08, 1.0, palette.metal, 'metal', {});
  for (const [dx, dz] of [[0.6, 0], [-0.6, 0]] as const) sphere(b, 2.8 + dx, 9.0, -1.2 + dz, 0.09, palette.white, 'metal');
  const dish = dome(b, 3.8, 6.75, 1.1, 0.7, palette.white, 'paint', {}); dish.rotation.x = -1.05; dish.rotation.z = 0.35;
  cyl(b, 3.8, 6.3, 1.1, 0.07, 0.07, 0.6, palette.metal, 'metal', { sides: 8 });
  for (let i = 0; i < 3; i++) box(b, 0.2 + i * 1.3, 6.7, 1.6, 1.15, 0.06, 0.95, '#243b57', 'metal', { rx: -0.4, bevel: 0.01 });
  // Stevenson screen, rain gauge and a seat: the instruments
  const s = grp(b, 6.4, 0, 2.6, 0.3);
  for (const [lx, lz] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]] as const) block(s, lx, 0, lz, 0.06, 0.9, 0.06, palette.white, 'paint', { bevel: 0.01 });
  block(s, 0, 0.9, 0, 0.7, 0.55, 0.55, palette.white, 'paint', { bevel: 0.03 });
  for (let i = 0; i < 4; i++) block(s, 0, 0.98 + i * 0.12, 0.28, 0.6, 0.02, 0.03, '#d9dfe2', 'paint', { bevel: 0 });
  block(s, 0, 1.46, 0, 0.85, 0.05, 0.7, palette.white, 'paint', { overhang: true, rx: -0.12 });
  cyl(b, 5.2, 0, 3.4, 0.12, 0.1, 0.45, palette.metal, 'metal', { sides: 12 });
  bed(b, -5.8, F + 1.2, 2.4, 1.0, 0, 5);
  return b;
}

/* ───────────────────────── Campus Hall (Related) — joglo-inspired ───────────────────────── */
export function buildHall(root: T.Object3D, ctx: Ctx) {
  const b = place(root, 'hall'), r = rng(51);
  const W = 11, D = 9, base = 0.85;
  block(b, 0, 0, 0, W + 0.5, base, D + 0.5, palette.plinth, 'ashlar', { bevel: 0.06 });
  const cw = 7.2, cd = 4.8, ch = 3.1;
  block(b, 0, base, -0.4, cw, ch, cd, palette.render, 'render', { bevel: 0.05 });
  // core front: double doors, lattice windows
  const F = -0.4 + cd / 2;
  door(b, 0, base + 0.05, F, 1.6, 2.4, palette.woodDark, { frame: palette.woodLight });
  row(b, [-2.5, 2.5], base + 0.7, F, 1.0, 1.5, r, { frame: palette.woodDark, bars: true }, 0.85);
  for (const s of [-1, 1]) { const w = grp(b, s * cw / 2, 0, -0.4, s * Math.PI / 2); row(w, [-1.3, 1.3], base + 0.7, 0, 1.0, 1.5, r, { frame: palette.woodDark }); }
  // veranda: square timber posts and a lintel ring
  const xs = [-4.8, -2.4, 0, 2.4, 4.8], zs = [-3.8, 3.7];
  const posts: [number, number][] = [];
  for (const x of xs) for (const z of zs) posts.push([x, z]);
  for (const z of [-1.9, 0, 1.9]) for (const x of [-4.8, 4.8]) posts.push([x, z]);
  for (const [x, z] of posts) { block(b, x, base, z, 0.34, 3.1, 0.34, palette.woodDark, 'wood', { bevel: 0.04 }); block(b, x, base, z, 0.55, 0.18, 0.55, palette.stoneDark, 'stone', { bevel: 0.03 }); }
  for (const z of zs) block(b, 0, base + 3.1, z, W - 0.4, 0.3, 0.4, palette.woodDark, 'wood', { bevel: 0.04, overhang: true });
  for (const x of [-4.8, 4.8]) block(b, x, base + 3.1, 0, 0.4, 0.3, 7.6, palette.woodDark, 'wood', { bevel: 0.04, overhang: true });
  // carved fascia boards under the skirt roof
  for (const z of zs) for (let i = 0; i < 17; i++) block(b, -4.8 + i * 0.6, base + 2.7, z + Math.sign(z) * 0.02, 0.18, 0.42, 0.06, palette.brass, 'wood', { bevel: 0.015 });
  // tiered pantile roof: skirt, middle tier, ridge
  const y1 = base + 3.4;
  frustum(b, 0, y1, -0.1, 12.6, 10.4, 8.6, 6.6, 1.35, palette.pantile, 'pantile');
  const y2 = y1 + 1.35;
  frustum(b, 0, y2 - 0.05, -0.1, 8.4, 6.4, 4.8, 2.9, 1.6, palette.pantile, 'pantile');
  const y3 = y2 + 1.55;
  frustum(b, 0, y3, -0.1, 4.8, 3.0, 3.0, 0.3, 1.25, palette.pantileLight, 'pantile');
  box(b, 0, y3 + 1.3, -0.1, 3.2, 0.14, 0.2, palette.pantileLight, 'pantile', {});
  for (const s of [-1, 1]) { cyl(b, s * 1.6, y3 + 1.22, -0.1, 0.02, 0.1, 0.55, palette.brass, 'metal', { sides: 8 }); }
  // front steps
  for (let i = 0; i < 4; i++) block(b, 0, base - 0.2 - i * 0.2, 5.0 + i * 0.5, 4.8 + i * 0.3, 0.2 + i * 0.1, 0.5, palette.pale, 'ashlar', { bevel: 0.03 });
  for (const sx of [-4.4, 4.4]) { planter(b, sx, 5.4); }
  lamp(b, ctx, -3.2, 6.1, 2.8); lamp(b, ctx, 3.2, 6.1, 2.8);
  return b;
}

/* ───────────────────────── Treasury (Funding) ───────────────────────── */
export function buildTreasury(root: T.Object3D, ctx: Ctx) {
  const b = place(root, 'treasury'), r = rng(64);
  const W = 8, D = 6, F = D / 2, H = 4.3, S = 0.7;
  block(b, 0, 0, 0, W + 0.5, S, D + 0.5, palette.plinth, 'ashlar', { bevel: 0.05 });
  block(b, 0, S, 0, W, H, D, palette.blonde, 'ashlar', { bevel: 0.05 });
  for (const sx of [-1, 1]) quoins(b, sx * W / 2, S, F, H, 0.5, 0.34, palette.pale, 12);
  block(b, 0, S + H, 0, W + 0.5, 0.45, D + 0.5, palette.trim, 'stone', { overhang: true, bevel: 0.05 });
  const top = S + H + 0.45, rise = 2.1;
  gable(b, 0, top, 0, W, D, rise, 0.5, palette.slate, 'slate', { ridge: palette.slateLight, ovEnd: 0.9 });
  // portico: four columns, entablature, pediment with a bronze roundel
  const pz = F + 1.25;
  block(b, 0, S - 0.1, F + 0.9, W - 0.8, 0.2, 2.4, palette.pale, 'ashlar', { bevel: 0.04 });
  for (const x of [-3.0, -1.0, 1.0, 3.0]) column(b, x, S + 0.1, pz, H - 0.3, 0.3, palette.trim);
  block(b, 0, S + H - 0.2, pz - 0.2, W - 0.4, 0.55, 2.2, palette.trim, 'stone', { overhang: true, bevel: 0.04 });
  gableEnd(b, 0, S + H + 0.35, pz + 0.4, W - 0.2, 1.35, palette.pale, 'stone');
  const rd = mesh(b, new T.CylinderGeometry(0.42, 0.42, 0.1, 24), palette.bronze, 'metal', {}); rd.rotation.x = Math.PI / 2; rd.position.set(0, S + H + 0.85, pz + 0.48);
  door(b, 0, S + 0.05, F, 1.8, 2.9, palette.bronze, { arch: false, frame: palette.trim });
  row(b, [-2.7, 2.7], S + 0.9, F, 1.0, 2.6, r, { arch: true, frame: palette.trim }, 0.85);
  for (const s of [-1, 1]) { const w = wallFrame(b, s as 1 | -1, W / 2); row(w, [-1.7, 0, 1.7], S + 0.9, 0, 1.0, 2.6, r, { arch: true, frame: palette.trim }); }
  for (let i = 0; i < 5; i++) block(b, 0, S - 0.28 - i * 0.12, F + 2.6 + i * 0.34, W - 0.4 + i * 0.3, 0.14 + i * 0.1, 0.4, palette.pale, 'ashlar', { bevel: 0.03 });
  for (const s of [-1, 1]) { sphere(b, s * 2.1, S + 1.7, F + 2.8, 0.17, palette.lantern, 'glass').userData.glass = { level: 1, tint: 0, out: 1 }; cyl(b, s * 2.1, S - 0.2, F + 2.8, 0.07, 0.09, 1.9, palette.metal, 'metal', { sides: 8 }); }
  ctx.lamps.push({ x: -2.1, y: 2.4, z: 3 }); void chimney;
  bed(b, -5.2, F + 1.0, 2.2, 1.0, 0, 8); bed(b, 5.2, F + 1.0, 2.2, 1.0, 0, 9);
  return b;
}

/* ───────────────────────── Notice Board (News) ───────────────────────── */
export function buildNoticeBoard(root: T.Object3D, ctx: Ctx) {
  const b = place(root, 'noticeboard'), r = rng(77); b.scale.setScalar(1.35);
  block(b, 0, 0, 0, 4.6, 0.14, 2.2, palette.pave, 'paving', { bevel: 0.03 });
  for (const s of [-1, 1]) block(b, s * 1.55, 0.14, 0, 0.2, 2.9, 0.2, palette.woodDark, 'wood', { bevel: 0.03 });
  block(b, 0, 1.0, -0.02, 3.3, 1.8, 0.14, palette.woodDark, 'wood', { bevel: 0.03 });
  block(b, 0, 1.12, 0.06, 3.0, 1.55, 0.05, '#b98d5a', 'wood', { bevel: 0.01, jitter: 0.04 });
  const notes = [palette.cream, '#f2d46b', '#a9cde0', '#f0b6c1', palette.white, '#b9d9a1', palette.cream, '#f2d46b', '#a9cde0'];
  for (let i = 0; i < 9; i++) {
    const nx = -1.2 + (i % 5) * 0.58 + (r() - 0.5) * 0.12, ny = 1.55 - Math.floor(i / 5) * 0.62 - (i % 2) * 0.12;
    block(b, nx, ny - 0.28, 0.1, 0.42 + r() * 0.1, 0.5 + r() * 0.1, 0.012, notes[i], 'paint', { bevel: 0, ry: 0, rz: (r() - 0.5) * 0.12, free: true } as never);
    sphere(b, nx, ny + 0.02, 0.12, 0.028, palette.doorRed, 'metal', { noShadow: true });
  }
  gable(b, 0, 2.95, 0, 3.3, 1.4, 0.7, 0.35, palette.woodDark, 'wood', { thick: 0.12 });
  bench(b, 0, 1.7, Math.PI);
  planter(b, -2.2, 1.0, 0.48); planter(b, 2.2, 1.0, 0.48);
  lamp(b, ctx, 2.9, -0.3, 3.0);
  return b;
}

/* ───────────────────────── Nursery Glasshouse (Team) ───────────────────────── */
export function buildGlasshouse(root: T.Object3D, ctx: Ctx) {
  const b = place(root, 'glasshouse'), r = rng(91);
  const W = 10.4, D = 6.0, F = D / 2, E = W / 2, dw = 0.85, wallTop = 3.3, iron = '#e9eee6', rise = 2.3;
  const IRON = (g: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number) => block(g, x, y, z, w, h, d, iron, 'metal', { bevel: 0.015 });
  block(b, 0, 0, 0, W + 0.4, 0.12, D + 0.4, palette.pave, 'paving', { bevel: 0.03 });
  block(b, 0, 0.1, 0, W, dw - 0.1, D, palette.cream, 'render', { bevel: 0.05 });
  block(b, 0, dw - 0.04, 0, W + 0.2, 0.14, D + 0.2, palette.trim, 'stone', { bevel: 0.03, overhang: true });
  const pane = (g: T.Object3D, x: number, y: number, z: number, w: number, h: number, i: number) => {
    const m = box(g, x, y, z, w, h, 0.05, palette.glass, 'glazing', {}); m.userData.glass = { level: i % 5 === 0 ? 0.35 : 0.9, tint: 0, out: 0.55 + r() * 0.4 };
  };
  const wallPanes = (g: T.Object3D, len: number, cols: number) => {
    const cw = len / cols, rows = 3, rh = (wallTop - dw) / rows;
    for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) pane(g, -len / 2 + cw * (c + 0.5), dw + rh * (rr + 0.5), 0, cw - 0.07, rh - 0.07, c + rr);
    for (let c = 0; c <= cols; c++) IRON(g, -len / 2 + c * cw, dw + (wallTop - dw) / 2, 0, 0.1, wallTop - dw, 0.14);
    for (let rr = 0; rr <= rows; rr++) IRON(g, 0, dw + rr * rh, 0, len, 0.08, 0.14);
  };
  const fr = grp(b, 0, 0, F); wallPanes(fr, W, 6);
  door(fr, 0, dw - 0.7, 0.05, 1.6, 2.9, '#2f6a4c', { frame: iron });
  wallPanes(grp(b, 0, 0, -F, Math.PI), W, 6);
  for (const s of [-1, 1]) wallPanes(grp(b, s * E, 0, 0, s * Math.PI / 2), D, 4);
  // glazed gabled roof: ribs every 1.3 m, a ridge crest, a ventilation lantern
  const top = wallTop + 0.05, rg = grp(b, 0, top, 0, Math.PI / 2);
  gable(rg, 0, 0, 0, D, W, rise, 0.35, palette.glass, 'glazing', { thick: 0.07, ridge: iron });
  for (let i = 0; i <= 8; i++) { const x = -E + (i * W) / 8; for (const s of [-1, 1]) { const hs = D / 2 + 0.35, L = Math.hypot(hs, rise), a = Math.atan2(rise, hs); const m = box(b, x, top + rise / 2 + 0.05, s * hs / 2, 0.08, 0.08, L, iron, 'metal', {}); m.rotation.x = s * a; } }
  for (const s of [-1, 1]) { const ge = grp(b, s * E, top, 0, s * Math.PI / 2); const gl = mesh(ge, new T.ShapeGeometry(new T.Shape([new T.Vector2(-D / 2, 0), new T.Vector2(D / 2, 0), new T.Vector2(0, rise)])), palette.glass, 'glazing', {}); gl.position.z = 0.02; gl.userData.glass = { level: 0.8, tint: 0, out: 0.8 }; }
  block(b, 0, top + rise - 0.1, 0, 3.0, 0.7, 1.0, iron, 'metal', { bevel: 0.02 });
  box(b, 0, top + rise + 0.25, 0.51, 2.8, 0.5, 0.04, palette.glass, 'glazing', {}).userData.glass = { level: 0.9, tint: 0, out: 1 };
  pyramid(b, 0, top + rise + 0.6, 0, 3.4, 1.4, 0.7, palette.copper, 'copper');
  for (const s of [-1, 1]) cyl(b, s * 1.55, top + rise + 0.55, 0, 0.02, 0.06, 0.5, palette.brass, 'metal', { sides: 6 });
  // inside: rows of benches with seedlings, a few palms and ferns
  for (const z of [-1.6, 1.4]) { block(b, 0, 0.12, z, W - 1.6, 0.7, 0.9, palette.woodDark, 'wood', { bevel: 0.04 }); for (let i = 0; i < 12; i++) { sphere(b, -4.0 + i * 0.73, 1.0 + (i % 3) * 0.03, z + (i % 2 ? 0.15 : -0.15), 0.28 + r() * 0.1, palette.canopy[i % 4], 'foliage', { noShadow: true, ramp: [0.8, 1.1] }); } }
  for (const [x, z, h] of [[-3.8, 0, 3.6], [3.6, -0.1, 3.2], [0.5, 0.0, 2.4]] as const) palm(b, x, z, h, Math.round(x * 7 + 3), 0.1).position.y = 0.1;
  // outside: potting benches with seedlings, a wheelbarrow, terracotta pots, a bed
  for (let i = 0; i < 6; i++) { const px = -3.6 + (i % 3) * 0.55 + (i > 2 ? 6.6 : 0); cyl(b, px, 0.1, F + 1.1 + Math.floor(i / 3) * 0.55 - (i > 2 ? 0.55 : 0), 0.2, 0.15, 0.34, palette.pantile, 'pantile', { sides: 12 }); sphere(b, px, 0.55, F + 1.1 + Math.floor(i / 3) * 0.55 - (i > 2 ? 0.55 : 0), 0.2, palette.canopy[i % 4], 'foliage', { noShadow: true }); }
  for (let i = 0; i < 3; i++) block(b, 0, 0.0 + i * 0.1 - 0.15, F + 0.9 + (2 - i) * 0.0 + 0.4 + i * 0.25, 2.0 + i * 0.2, 0.14, 0.4, palette.pale, 'ashlar', { bevel: 0.02 });
  lamp(b, ctx, 4.4, F + 1.7, 2.6); bed(b, -6.6, F + 1.3, 2.4, 1.0, 0, 13);
  ctx.lamps.push({ x: 0, y: 2.2, z: 0 });
  return b;
}

/* ───────────────────────── Warung cart (street-food stall by the gate) ───────────────────────── */
export function buildWarung(root: T.Object3D, ctx: Ctx, x: number, z: number, ry: number) {
  const b = grp(root, x, 0, z, ry), r = rng(5);
  block(b, 0, 0.5, 0, 2.4, 0.95, 1.1, palette.wood, 'wood', { bevel: 0.04 });
  block(b, 0, 1.45, 0, 2.6, 0.08, 1.2, palette.woodDark, 'wood', { bevel: 0.02, overhang: true });
  for (const sx of [-1.15, 1.15]) block(b, sx, 1.45, -0.45, 0.07, 1.1, 0.07, palette.woodDark, 'wood', { bevel: 0.01 });
  for (let i = 0; i < 8; i++) { const a = box(b, -1.2 + i * 0.34 + 0.17, 2.52, 0.08, 0.34, 0.06, 1.55, i % 2 ? palette.doorRed : palette.cream, 'paint', { rx: 0.45, bevel: 0.01, overhang: true }); a.position.z = 0.48; }
  for (const sx of [-0.8, 0.8]) { const w = mesh(b, new T.TorusGeometry(0.4, 0.06, 6, 16), palette.metal, 'metal', {}); w.position.set(sx, 0.4, 0.62); }
  for (let i = 0; i < 3; i++) { cyl(b, -0.7 + i * 0.7, 0, 1.4, 0.17, 0.19, 0.46, palette.woodLight, 'wood', { sides: 10 }); }
  for (let i = 0; i < 4; i++) sphere(b, -0.8 + i * 0.5, 1.15, -0.1, 0.14, palette.flowers[i], 'paint', { noShadow: true });
  sphere(b, 0.9, 2.1, 0.5, 0.14, palette.lantern, 'glass').userData.glass = { level: 1, tint: 0, out: 1 };
  ctx.lamps.push({ x, y: 2, z }); void r;
  return b;
}
