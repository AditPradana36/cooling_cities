import * as T from 'three';
import { block, box, cyl, grp, mesh, sphere } from './kit';
import { palette, type Ctx } from './shared';

/** Cast-iron lamp standard with a glass lantern whose emissive is lit at night (see scene lamps). */
export function lamp(g: T.Object3D, ctx: Ctx, x: number, z: number, h = 3.4) {
  const l = grp(g, x, 0, z);
  cyl(l, 0, 0, 0, 0.14, 0.2, 0.28, palette.metal, 'metal', { sides: 10 });
  cyl(l, 0, 0.28, 0, 0.055, 0.085, h - 0.5, palette.metal, 'metal', { sides: 8 });
  box(l, 0, h, 0, 0.34, 0.44, 0.34, palette.lantern, 'glass', { bevel: 0.05 }).userData.glass = { level: 1, tint: 0, out: 1 };
  cyl(l, 0, h + 0.22, 0, 0.05, 0.3, 0.14, palette.metal, 'metal', { sides: 10 });
  sphere(l, 0, h + 0.4, 0, 0.06, palette.metal, 'metal');
  ctx.lamps.push({ x, y: h, z });
}
export function bench(g: T.Object3D, x: number, z: number, ry: number) {
  const b = grp(g, x, 0, z, ry);
  block(b, 0, 0.42, 0, 1.5, 0.06, 0.48, palette.woodLight, 'wood', { bevel: 0.02 });
  block(b, 0, 0.7, -0.22, 1.5, 0.34, 0.05, palette.woodLight, 'wood', { bevel: 0.02, rx: -0.15 } as never);
  for (const s of [-0.65, 0.65]) block(b, s, 0, 0, 0.07, 0.44, 0.44, palette.metal, 'metal', { bevel: 0.02 });
}
export function bin(g: T.Object3D, x: number, z: number) {
  cyl(g, x, 0, z, 0.2, 0.17, 0.62, palette.doorGreen, 'paint', { sides: 12 });
  cyl(g, x, 0.62, z, 0.22, 0.22, 0.05, palette.metal, 'metal', { sides: 12 });
}
export function bollard(g: T.Object3D, x: number, z: number) {
  cyl(g, x, 0, z, 0.1, 0.12, 0.7, palette.metal, 'metal', { sides: 10 });
  sphere(g, x, 0.72, z, 0.1, palette.metal, 'metal');
}
export function planter(g: T.Object3D, x: number, z: number, r = 0.55) {
  cyl(g, x, 0, z, r, r * 0.86, 0.5, palette.blonde, 'stone', { sides: 18 });
  cyl(g, x, 0.46, z, r * 0.88, r * 0.88, 0.06, palette.soil, 'grass', { sides: 16 });
  for (let i = 0; i < 7; i++) { const a = i * 0.9; sphere(g, x + Math.cos(a) * r * 0.4, 0.62, z + Math.sin(a) * r * 0.4, 0.14, palette.flowers[i % 5], 'foliage', { noShadow: true }); }
}
/** Crosswalk stripes across a road at (x, z) running along `ry`. */
export function zebra(g: T.Object3D, x: number, z: number, ry: number, width = 3.6) {
  const zg = grp(g, x, 0.108, z, ry);
  for (let i = 0; i < 6; i++) block(zg, (i - 2.5) * 0.62, 0, 0, 0.34, 0.01, 2.2, palette.roadLine, 'paint', { bevel: 0, free: true } as never);
  void width;
}
export function bikeRack(g: T.Object3D, x: number, z: number, ry: number) {
  const r = grp(g, x, 0, z, ry);
  for (let i = 0; i < 4; i++) { const m = mesh(r, new T.TorusGeometry(0.28, 0.03, 6, 14, Math.PI), palette.metal, 'metal', {}); m.position.set(i * 0.42 - 0.63, 0.3, 0); }
  block(r, 0, 0, 0, 1.8, 0.04, 0.1, palette.metal, 'metal', {});
}
export function crate(g: T.Object3D, x: number, z: number, ry: number, s = 0.5) { block(g, x, 0, z, s, s, s, palette.woodLight, 'wood', { ry, bevel: 0.03 }); }
