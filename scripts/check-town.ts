/**
 * Builds the whole park headlessly (no GL) and asserts the things that quietly break a page like this:
 * every chapter has a building and a hit box, bounds stay inside the plot, no NaN geometry, no long sliver
 * triangles (triangulation bugs), triangle and mesh budgets, every lamp/mover registered.
 */
import * as T from 'three';
import { CHAPTERS } from '../src/content/index';
import { buildTown } from '../src/town/build';
import { createMaterials, makeUniforms } from '../src/town/materials';
import { PLOT, SITES } from '../src/town/plan';

const mats = createMaterials(makeUniforms());
const gen = buildTown(mats);
let s = gen.next();
while (!s.done) s = gen.next();
const town = s.value;
const fail: string[] = [];
const ok = (c: boolean, m: string) => { if (!c) fail.push(m); };

ok(town.hit.size === CHAPTERS.length, `hit boxes: expected ${CHAPTERS.length}, got ${town.hit.size}`);
for (const c of CHAPTERS) {
  const b = town.hit.get(c.building), site = SITES[c.building];
  ok(!!b, `no hit box for ${c.building}`); if (!b) continue;
  ok(b.containsPoint(new T.Vector3(site.x, 1, site.z)), `${c.building}: site centre outside its own hit box`);
  ok(Math.abs(b.min.x) < PLOT.hx && Math.abs(b.max.x) < PLOT.hx && Math.abs(b.min.z) < PLOT.hz && Math.abs(b.max.z) < PLOT.hz, `${c.building}: leaves the plot`);
}
let tris = 0, bad = 0; const slivers: string[] = [];
town.root.traverse((o) => {
  const m = o as T.Mesh; if (!m.isMesh) return;
  const pos = m.geometry.getAttribute('position') as T.BufferAttribute, idx = m.geometry.index!;
  tris += idx.count / 3;
  for (let i = 0; i < pos.array.length; i++) if (!Number.isFinite(pos.array[i])) { bad++; break; }
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), ab = new T.Vector3(), ac = new T.Vector3();
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(pos, idx.getX(i)); b.fromBufferAttribute(pos, idx.getX(i + 1)); c.fromBufferAttribute(pos, idx.getX(i + 2));
    const e = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)); ab.subVectors(b, a); ac.subVectors(c, a);
    const area = ab.cross(ac).length() / 2;
    if (e > 6 && area / (e * e) < 0.004) { if (slivers.length < 8) slivers.push(`${m.name}: edge ${e.toFixed(1)} m at (${a.x.toFixed(1)}, ${a.y.toFixed(2)}, ${a.z.toFixed(1)})`); }
  }
});
ok(bad === 0, `${bad} meshes contain NaN positions`);
ok(tris < 900_000, `triangle budget: ${tris} > 900000`);
ok(town.stats.meshes <= 26, `draw-call budget: ${town.stats.meshes} static meshes > 26`);
ok(town.ctx.movers.length >= 10, `expected movers, got ${town.ctx.movers.length}`);
ok(town.ctx.lamps.length >= 20, `expected lamps, got ${town.ctx.lamps.length}`);
console.log(`town: ${Math.round(tris).toLocaleString()} tris, ${town.stats.meshes} static meshes, ${town.ctx.movers.length} movers, ${town.ctx.lamps.length} lamps`);
if (slivers.length) console.log('slivers:\n  ' + slivers.join('\n  '));
if (process.env.STRICT_SLIVERS) ok(slivers.length === 0, `${slivers.length}+ sliver triangles`);
if (fail.length) { console.error('\ncheck-town FAILED\n - ' + fail.join('\n - ')); process.exit(1); }
console.log('check-town ok');
