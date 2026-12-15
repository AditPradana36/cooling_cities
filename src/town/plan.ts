import type { BuildingId } from '../content';

/**
 * The park diorama in metres. Origin = centre of the pond; +z is south, +x east. A park (|x| < 25, |z| < 19)
 * sits inside a ring of streets and dense city blocks, cut out of the ground like a soil sample. Building
 * fronts face the pond.
 */
export const PARK = { hx: 27, hz: 21 };
export const WALL = { hx: PARK.hx + 0.9, hz: PARK.hz + 0.9 };
export const SIDEWALK = 1.8, ROAD = 3.8;
export const ROAD_IN = { hx: WALL.hx + SIDEWALK, hz: WALL.hz + SIDEWALK };
export const ROAD_OUT = { hx: ROAD_IN.hx + ROAD, hz: ROAD_IN.hz + ROAD };
export const PLOT = { hx: 42, hz: 36 };
export const TRACK = { hx: 24.2, hz: 18.4, w: 1.9, r: 7 };

/** The kidney-shaped pond: radius by bearing, then its island. */
export const pondR = (a: number) => 8.2 + 0.9 * Math.sin(2 * a + 0.4) + 0.6 * Math.sin(3 * a + 1.9) + 0.25 * Math.sin(5 * a);
export const ISLAND_R = 4.9;
export const POND_Y = 0.12;

export type Site = { x: number; z: number; ry: number; zoom: number; lift: number; yaw: number };
const site = (x: number, z: number, zoom: number, lift: number, swing: number): Site => {
  const ry = Math.atan2(-x, -z);
  return { x, z, ry, zoom, lift, yaw: ry + swing };
};
export const SITES: Record<BuildingId, Site> = {
  pavilion: { x: 0, z: 0, ry: 0, zoom: 3.0, lift: 2.6, yaw: Math.PI * 0.2 },
  library: site(-16.8, -3.6, 3.0, 2.6, -0.62),
  observatory: site(-5.5, -13.6, 3.0, 3.0, 0.62),
  hall: site(12.2, -9.6, 2.7, 2.7, -0.62),
  treasury: site(17.4, 3.8, 3.2, 2.5, -0.55),
  noticeboard: site(8.6, 13.4, 4.4, 1.5, 0.6),
  glasshouse: site(-11.6, 12.6, 3.0, 2.2, 0.6),
};
export const OVERVIEW = { x: 0, z: 2, lift: 0, yaw: Math.PI / 4, radius: 58 };
export const PITCH = 0.62;
export const GATE = { x: 0, z: PARK.hz };

/** Is a lawn point free of buildings, pond, paths and the track (for planting)? */
export function clearOf(x: number, z: number, pad = 0): boolean {
  const a = Math.atan2(x, z), r = Math.hypot(x, z);
  if (r < pondR(a) + 3.4 + pad) return false;
  if (Math.abs(x) < 2.0 + pad && z > 0) return false;
  const e = Math.pow(Math.abs(x) / (TRACK.hx + 0.2), 4) + Math.pow(Math.abs(z) / (TRACK.hz + 0.2), 4); // superellipse track
  if (Math.abs(e - 1) < 0.16 + pad * 0.05) return false;
  for (const s of Object.values(SITES)) if (Math.hypot(x - s.x, z - s.z) < 6.8 + pad) return false;
  return true;
}
export const insidePark = (x: number, z: number, m = 0) => Math.abs(x) < PARK.hx - m && Math.abs(z) < PARK.hz - m;
export const trackPoint = (t: number) => {
  const a = t * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 4;
  const f = 1 / Math.pow(Math.pow(Math.abs(c), k) + Math.pow(Math.abs(s), k), 1 / k);
  return { x: c * f * TRACK.hx, z: s * f * TRACK.hz };
};
