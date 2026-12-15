/** The sky over Jakarta (6.2 S, 106.85 E, UTC+7): solar position from the clock, and how night it is. */
export type SkyState = { elevation: number; azimuth: number; night: number; golden: number; clock: string; hour: number };
const LAT = (-6.2 * Math.PI) / 180, LON = 106.85, TZ = 7;
const rad = (d: number) => (d * Math.PI) / 180;

export function jakartaHour(date = new Date()): number {
  const utc = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  return (utc + TZ + 24) % 24;
}
export function jakartaSky(date = new Date(), hourOverride?: number): SkyState {
  const hour = hourOverride ?? jakartaHour(date);
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const doy = Math.floor((date.getTime() - start) / 86400000);
  const decl = rad(23.44) * Math.sin(rad((360 / 365) * (doy - 81)));
  const B = rad((360 / 364) * (doy - 81));
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // minutes
  const solar = hour + (eot + 4 * (LON - 15 * TZ)) / 60;
  const ha = rad(15 * (solar - 12));
  const sinEl = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(ha);
  const elevation = Math.asin(sinEl);
  const azimuth = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(LAT) - Math.tan(decl) * Math.cos(LAT)) + Math.PI; // from north, clockwise
  const deg = (elevation * 180) / Math.PI;
  const night = 1 - Math.min(1, Math.max(0, (deg + 7) / 11));
  const golden = Math.max(0, 1 - Math.abs(deg - 5) / 12) * (1 - night);
  const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
  return { elevation, azimuth, night, golden, hour, clock: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` };
}
export function skyCaption(s: SkyState, mode: 'auto' | 'day' | 'night'): string {
  if (mode === 'day') return 'Manual · daylight';
  if (mode === 'night') return 'Manual · night';
  const d = (s.elevation * 180) / Math.PI;
  return `${s.clock} WIB · ${d < -6 ? 'lamps on' : d < 6 ? 'twilight' : d < 15 ? 'low sun' : 'daylight'}`;
}
