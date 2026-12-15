import { CHAPTERS, type ChapterId } from './content';

/** Addresses: #read/<chapter> scrolls the story, #city/<chapter> opens the free-roam park with a building selected. */
export type Route = { mode: 'read' | 'city'; id: ChapterId | null };
const ids = new Set<string>(CHAPTERS.map((c) => c.id));
export function parseHash(h = location.hash): Route {
  const m = /^#(read|city)(?:\/([a-z-]+))?$/.exec(h);
  if (!m) return { mode: 'read', id: null };
  return { mode: m[1] as Route['mode'], id: m[2] && ids.has(m[2]) ? (m[2] as ChapterId) : null };
}
export const hashFor = (r: Route) => `#${r.mode}${r.id ? '/' + r.id : ''}`;
export const chapterOf = (id: string | null) => CHAPTERS.find((c) => c.id === id) ?? null;
export const chapterOfBuilding = (b: string | null) => CHAPTERS.find((c) => c.building === b) ?? null;
