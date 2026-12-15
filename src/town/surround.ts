import * as T from 'three';
import { block, box, cyl, grp } from './kit';
import { palette, rng, type Ctx } from './shared';
import { PLOT, ROAD_OUT, SIDEWALK, WALL, ROAD_IN } from './plan';
import { lamp } from './props';
import { tree } from './nature';

/**
 * The built city around the park: a ring of mid-rise blocks whose facades are drawn by the 'facade'
 * shader (window grids, slabs, lit windows at night), with flat asphalt roofs, tanks and AC units.
 * This is the contrast the project measures: heat-absorbing fabric against a green open space.
 */
export function buildSurround(g: T.Object3D, ctx: Ctx) {
  const r = rng(404), inx = ROAD_OUT.hx + SIDEWALK + 0.2, inz = ROAD_OUT.hz + SIDEWALK + 0.2;
  const col = () => palette.concrete[Math.floor(r() * palette.concrete.length)];
  const blockAt = (cx: number, cz: number, w: number, d: number, h: number) => {
    const b = grp(g, cx, 0, cz);
    block(b, 0, 0, 0, w, h, d, col(), 'facade', { bevel: 0.06, jitter: 0.04 });
    block(b, 0, h, 0, w + 0.3, 0.32, d + 0.3, '#a8a49a', 'paving', { bevel: 0.03, overhang: true });
    block(b, 0, h + 0.3, 0, w - 0.2, 0.08, d - 0.2, '#585e63', 'asphalt', { bevel: 0.01 });
    if (r() < 0.7) { const tx = (r() - 0.5) * (w - 2), tz = (r() - 0.5) * (d - 2); cyl(b, tx, h + 0.5, tz, 0.7, 0.7, 1.1, '#c9d0d3', 'metal', { sides: 14 }); for (const s of [-1, 1]) block(b, tx + s * 0.4, h + 0.3, tz, 0.08, 0.4, 0.08, palette.metal, 'metal', {}); }
    for (let i = 0; i < 2 + Math.floor(r() * 3); i++) block(b, (r() - 0.5) * (w - 1.5), h + 0.38, (r() - 0.5) * (d - 1.5), 0.8, 0.5, 0.6, '#d9d6cd', 'paint', { bevel: 0.03 });
    if (r() < 0.5) block(b, (r() - 0.5) * (w - 3), h + 0.38, (r() - 0.5) * (d - 3), 1.6, 1.5, 1.8, col(), 'render', { bevel: 0.04 });
    return b;
  };
  const run = (len: number, fn: (c: number, w: number) => void) => {
    let c = -len;
    while (c < len - 6) { const w = 6.5 + r() * 5; if (c + w > len) break; fn(c + w / 2, w); c += w + 0.5; }
  };
  const tallish = () => 4.6 + Math.floor(r() * 5) * 1.35 + (r() < 0.12 ? 4.5 : 0);
  // north and south rows span the full width, east and west columns fit between them
  for (const s of [-1, 1]) run(PLOT.hx - 0.7, (c, w) => blockAt(c, s * (inz + (PLOT.hz - inz) / 2), w, PLOT.hz - inz - 0.3, s < 0 ? tallish() + 1.5 : tallish() * 0.75));
  for (const s of [-1, 1]) run(inz - 0.6, (c, w) => blockAt(s * (inx + (PLOT.hx - inx) / 2), c, PLOT.hx - inx - 0.3, w, s < 0 ? tallish() + 1 : tallish() * 0.8));
  // street lamps along the park pavement, street trees on the outer pavement
  const hxm = (WALL.hx + ROAD_IN.hx) / 2, hzm = (WALL.hz + ROAD_IN.hz) / 2;
  for (let x = -hxm + 4; x < hxm - 2; x += 11) for (const s of [-1, 1]) lamp(g, ctx, x, s * hzm, 3.8);
  for (let z = -hzm + 4; z < hzm - 2; z += 11) for (const s of [-1, 1]) lamp(g, ctx, s * hxm, z, 3.8);
  const hxo = ROAD_OUT.hx + SIDEWALK / 2, hzo = ROAD_OUT.hz + SIDEWALK / 2;
  for (let x = -hxo + 5; x < hxo - 3; x += 8) for (const s of [-1, 1]) tree(g, x + (r() - 0.5), s * hzo, 0.62, Math.round(x * 3 + s), 1);
  for (let z = -hzo + 5; z < hzo - 3; z += 8) for (const s of [-1, 1]) tree(g, s * hxo, z + (r() - 0.5), 0.62, Math.round(z * 3 + s + 99), 3);
  void box;
}
