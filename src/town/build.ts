import * as T from 'three';
import { CHAPTERS, type BuildingId } from '../content';
import { bakeGen, type BakeStats } from './bake';
import { buildGlasshouse, buildHall, buildLibrary, buildNoticeBoard, buildObservatory, buildPavilion, buildTreasury, buildWarung } from './buildings';
import { buildGround, pondShape } from './ground';
import { PARK } from './plan';
import type { Materials } from './materials';
import { buildMovers } from './movers';
import { buildPlanting } from './planting';
import { buildSurround } from './surround';
import { createPond } from './water';
import type { Ctx } from './shared';

export type Town = {
  root: T.Group; ctx: Ctx; stats: BakeStats; pond: ReturnType<typeof createPond>; movers: T.Group;
  hit: Map<BuildingId, T.Box3>;
};
export type Step = { label: string; p: number };

/** Build the whole town in phases. A generator, so the page can yield to the browser between phases. */
export function* buildTown(mats: Materials): Generator<Step, Town, void> {
  const ctx: Ctx = { lamps: [], hitBoxes: new Map(), movers: [], groups: new Map() };
  const src = new T.Group(), hit = new Map<BuildingId, T.Box3>();
  yield { label: 'Laying the ground', p: 0.04 };
  buildGround(src);
  yield { label: 'Raising the city blocks', p: 0.14 };
  buildSurround(src, ctx);
  yield { label: 'Planting trees', p: 0.26 };
  buildPlanting(src, ctx);
  const makers: Record<BuildingId, (r: T.Object3D, c: Ctx) => T.Object3D> = {
    pavilion: buildPavilion, library: buildLibrary, observatory: buildObservatory, hall: buildHall,
    treasury: buildTreasury, noticeboard: buildNoticeBoard, glasshouse: buildGlasshouse,
  };
  let i = 0;
  for (const c of CHAPTERS) {
    yield { label: `Building the ${c.place}`, p: 0.34 + (i++ / CHAPTERS.length) * 0.22 };
    const g = makers[c.building](src, ctx);
    hit.set(c.building, new T.Box3().setFromObject(g).expandByScalar(0.3));
  }
  buildWarung(src, ctx, 5.4, PARK.hz - 5.2, -0.2);
  yield { label: 'Baking light and shade', p: 0.6 };
  const stats: BakeStats = { tris: 0, meshes: 0 };
  const bg = bakeGen(src, mats, { stats });
  let r = bg.next(), k = 0;
  while (!r.done) { if (++k % 6 === 0) yield { label: 'Baking light and shade', p: Math.min(0.84, 0.6 + k * 0.003) }; r = bg.next(); }
  const root = r.value;
  const pond = createPond(pondShape(-0.05));
  yield { label: 'Adding people and traffic', p: 0.88 };
  const mg = buildMovers(ctx, mats);
  let mr = mg.next();
  while (!mr.done) { yield { label: 'Adding people and traffic', p: 0.9 }; mr = mg.next(); }
  const movers = mr.value;
  yield { label: 'Opening the gates', p: 1 };
  src.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) m.geometry.dispose(); });
  return { root, ctx, stats, pond, movers, hit };
}
