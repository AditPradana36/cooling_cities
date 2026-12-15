import * as T from 'three';
import { bakeGen } from './bake';
import { block, box, cyl, grp, mesh, sphere } from './kit';
import type { Materials } from './materials';
import { palette, rng, type Ctx } from './shared';
import { ROAD_IN, ROAD_OUT, TRACK, pondR, trackPoint } from './plan';

/** Moving things: cars and a bus on the street ring, joggers and walkers in the park. Each is one baked mesh set. */
const se = (a: number, hx: number, hz: number, k: number) => {
  const c = Math.cos(a), s = Math.sin(a), f = 1 / Math.pow(Math.pow(Math.abs(c), k) + Math.pow(Math.abs(s), k), 1 / k);
  return { x: c * f * hx, z: s * f * hz };
};
function buildCar(colour: string, len = 3.4, bus = false) {
  const c = new T.Group(), w = bus ? 1.9 : 1.55, h = bus ? 1.7 : 0.62;
  block(c, 0, 0.28, 0, w, h, len, colour, 'paint', { bevel: 0.07, free: true });
  if (!bus) block(c, 0, 0.9, -0.15, w - 0.18, 0.62, len * 0.52, palette.white, 'paint', { bevel: 0.08, free: true });
  for (const s of [-1, 1]) {
    if (bus) for (let i = 0; i < 4; i++) box(c, s * (w / 2 + 0.01), 1.45, -1.6 + i * 1.05, 0.03, 0.55, 0.85, palette.glassDark, 'glass', { free: true });
    else box(c, s * (w / 2 - 0.08), 0.95, -0.15, 0.03, 0.42, len * 0.42, palette.glassDark, 'glass', { free: true });
    for (const z of [-len * 0.32, len * 0.32]) { const wh = cyl(c, s * (w / 2 - 0.05), 0, z, 0.27, 0.27, 0.2, '#2a2d30', 'metal', { sides: 14, free: true }); wh.rotation.z = Math.PI / 2; wh.position.y = 0.27; }
    box(c, s * 0.5, 0.55, len / 2, 0.28, 0.12, 0.04, palette.lantern, 'paint', { free: true });
  }
  if (!bus) { box(c, 0, 0.95, len * 0.2, w - 0.3, 0.42, 0.03, palette.glassDark, 'glass', { free: true }); box(c, 0, 0.95, -len * 0.5 + 0.55, w - 0.3, 0.4, 0.03, palette.glassDark, 'glass', { free: true }); }
  return c;
}
function buildWalker(shirt: string, run: boolean) {
  const p = new T.Group();
  for (const s of [-1, 1]) block(p, s * 0.09, 0, 0, 0.12, 0.55, 0.14, '#31414f', 'paint', { bevel: 0.03, free: true });
  cyl(p, 0, 0.52, 0, 0.17, 0.2, 0.62, shirt, 'paint', { sides: 10, free: true });
  for (const s of [-1, 1]) block(p, s * 0.25, 0.55, 0.02, 0.09, 0.5, 0.1, shirt, 'paint', { bevel: 0.03, free: true, rx: run ? -0.5 : 0 } as never);
  sphere(p, 0, 1.28, 0, 0.14, '#c68a5f', 'paint', { free: true });
  const hair = mesh(p, new T.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), '#2a2118', 'paint', { free: true }); hair.position.set(0, 1.3, -0.01);
  return p;
}

export function* buildMovers(ctx: Ctx, mats: Materials): Generator<string, T.Group, void> {
  const out = new T.Group(), r = rng(808);
  const add = function* (id: string, src: T.Object3D, update: (o: T.Group, t: number, dt: number) => void) {
    const baked = yield* bakeGen(src, mats, { local: true });
    const o = new T.Group(); o.add(...baked.children); out.add(o);
    ctx.movers.push({ id, object: o, update: (t, dt) => update(o, t, dt) });
  };
  // traffic: drives on the left (Indonesia), anticlockwise seen from above
  const hx = (ROAD_IN.hx + ROAD_OUT.hx) / 2, hz = (ROAD_IN.hz + ROAD_OUT.hz) / 2;
  const colours = [palette.doorRed, '#e9e2d0', palette.teal, '#e2b53c', '#3c5f86'];
  const lane = (t: number, off: number) => se(t * Math.PI * 2, hx + off, hz + off, 9);
  for (let i = 0; i < 6; i++) {
    const bus = i === 2, speed = (bus ? 0.0185 : 0.024 + r() * 0.006), off = i % 2 ? -1.15 : 1.15, t0 = i / 6;
    const car = bus ? buildCar('#e3883a', 5.6, true) : buildCar(colours[i % colours.length], 3.1 + r() * 0.5);
    yield* add('car' + i, car, (o, t) => {
      const tt = ((t * speed * (off > 0 ? 1 : -1)) + t0 + 1000) % 1, p = lane(tt, off), q = lane(tt + (off > 0 ? 0.002 : -0.002), off);
      o.position.set(p.x, 0.1, p.z); o.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    });
  }
  // people: joggers on the track, walkers on the avenue and round the pond
  const shirts = [palette.doorRed, palette.teal, '#e2b53c', '#f0e6cb', palette.doorBlue, '#c6537b', palette.doorGreen];
  for (let i = 0; i < 5; i++) {
    const sp = 0.0058 + r() * 0.002, t0 = r(), dir = i % 2 ? 1 : -1;
    yield* add('jog' + i, buildWalker(shirts[i % shirts.length], true), (o, t) => {
      const tt = ((t * sp * dir) + t0 + 1000) % 1, p = trackPoint(tt), q = trackPoint(tt + 0.003 * dir);
      o.position.set(p.x, 0.07 + Math.abs(Math.sin(t * 9 + i)) * 0.06, p.z); o.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    });
  }
  for (let i = 0; i < 4; i++) {
    const t0 = r(), sp = 0.03;
    yield* add('walk' + i, buildWalker(shirts[(i + 2) % shirts.length], false), (o, t) => {
      const u = ((t * sp + t0) % 2), s = u < 1 ? u : 2 - u, z = 9.4 + s * 8.4;
      o.position.set((i % 2 ? 1 : -1) * 0.9 + Math.sin(s * 9) * 0.1, 0.05 + Math.abs(Math.sin(t * 5 + i)) * 0.03, z); o.rotation.y = u < 1 ? 0 : Math.PI;
    });
  }
  for (let i = 0; i < 3; i++) {
    const t0 = r(), sp = 0.004 * (i % 2 ? 1 : -1);
    yield* add('stroll' + i, buildWalker(shirts[(i + 4) % shirts.length], false), (o, t) => {
      const a = (t * sp + t0) * Math.PI * 2, rr = pondR(a) + 1.7;
      o.position.set(Math.sin(a) * rr, 0.06 + Math.abs(Math.sin(t * 5 + i * 2)) * 0.03, Math.cos(a) * rr); o.rotation.y = a + (sp > 0 ? Math.PI / 2 : -Math.PI / 2);
    });
  }
  void grp; void TRACK;
  return out;
}
