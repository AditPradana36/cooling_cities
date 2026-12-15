import * as T from 'three';
import { block, grp } from './kit';
import { palette, rng, type Ctx } from './shared';
import { GATE, PARK, TRACK, clearOf, insidePark, pondR, trackPoint } from './plan';
import { bench, bin, lamp, planter } from './props';
import { bush, hedge, palm, tree } from './nature';
import { bed } from './ground';

/** Groves, palms, hedges, beds, benches and lamps: the green that makes the park a park. */
export function buildPlanting(g: T.Object3D, ctx: Ctx) {
  const r = rng(2026);
  // hedge border just inside the wall (gap at the south gate)
  const hx = PARK.hx - 0.7, hz = PARK.hz - 0.7;
  hedge(g, -hx, -hz, hx, -hz); hedge(g, -hx, -hz, -hx, hz); hedge(g, hx, -hz, hx, hz);
  hedge(g, -hx, hz, -3.4, hz); hedge(g, 3.4, hz, hx, hz);
  // royal palms lining the entrance avenue and the pond apron
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) palm(g, s * 3.5, PARK.hz - 1.8 - i * 1.95, 5.6 + r() * 1.4, i * 7 + (s > 0 ? 1 : 2), 0.15);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5, rr = pondR(a) + 2.7; if (Math.abs(Math.sin(a)) < 0.3 && Math.cos(a) > 0) continue; palm(g, Math.sin(a) * rr, Math.cos(a) * rr, 4.6 + r() * 1.6, 40 + i, 0.4); }
  // groves: rejection-sampled, clustered by noise; tall rain trees, round shade trees, flame trees in red
  const placed: [number, number][] = [];
  for (let n = 0, ok = 0; n < 1400 && ok < 70; n++) {
    const x = (r() - 0.5) * 2 * (PARK.hx - 2.6), z = (r() - 0.5) * 2 * (PARK.hz - 2.6);
    if (!insidePark(x, z, 2.6) || !clearOf(x, z, 0.4)) continue;
    if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 4.6)) continue;
    placed.push([x, z]); ok++;
    const roll = r(), kind = roll < 0.3 ? 'tall' : roll < 0.52 ? 'flame' : roll < 0.62 ? 'blossom' : 'round';
    tree(g, x, z, 0.95 + r() * 0.55, n, Math.floor(r() * 4), kind);
  }
  for (let n = 0; n < 60; n++) { const x = (r() - 0.5) * 2 * (PARK.hx - 1.8), z = (r() - 0.5) * 2 * (PARK.hz - 1.8); if (insidePark(x, z, 1.6) && clearOf(x, z, 0.2)) bush(g, x, z, 0.45 + r() * 0.35, n, r() < 0.25 ? palette.palm : palette.hedge); }
  // the track: benches facing it, bins, lamps
  for (let i = 0; i < 9; i++) { const t = (i + 0.3) / 9, p = trackPoint(t), q = trackPoint(t + 0.004), nx = -(q.z - p.z), nz = q.x - p.x, l = Math.hypot(nx, nz), sgn = p.x * nx + p.z * nz > 0 ? -1 : 1; bench(g, p.x + (sgn * nx / l) * 1.8, p.z + (sgn * nz / l) * 1.8, Math.atan2(-sgn * nx, -sgn * nz) + Math.PI); }
  for (let i = 0; i < 12; i++) { const p = trackPoint((i + 0.5) / 12), l = Math.hypot(p.x, p.z); lamp(g, ctx, p.x - (p.x / l) * 1.9, p.z - (p.z / l) * 1.9, 3.3); }
  for (let i = 0; i < 4; i++) { const p = trackPoint(i / 4 + 0.07); bin(g, p.x - Math.sign(p.x) * 1.5, p.z - Math.sign(p.z) * 1.0); }
  // beds on the pond apron; planters flanking the gate avenue
  for (const [x, z, ry] of [[-6.8, 8.2, 0.6], [6.4, 8.6, -0.6], [-9.2, -5.2, 1.2], [9.6, 4.8, 1.5]] as const) bed(g, x, z, 2.8, 1.1, ry, Math.round(x * 3));
  for (const s of [-1, 1]) planter(g, s * 2.4, GATE.z - 1.4, 0.55);
}
export { grp, TRACK };
