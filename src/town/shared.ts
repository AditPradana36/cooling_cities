import * as T from 'three';

/** Surface families. Each gets one material (and one merged mesh); colour lives in vertex colours. */
export type Kind =
  | 'brick' | 'ashlar' | 'stone' | 'slate' | 'pantile' | 'copper' | 'wood' | 'bark' | 'foliage'
  | 'paint' | 'render' | 'grass' | 'paving' | 'asphalt' | 'sand' | 'metal' | 'glass' | 'facade' | 'glazing';

/** Pattern ids written into the aBake attribute (the shader switches on them). */
export const PATTERN: Record<Kind, number> = {
  brick: 1, ashlar: 2, stone: 3, slate: 4, pantile: 5, copper: 6, wood: 7, bark: 8, foliage: 9,
  paint: 10, render: 11, grass: 12, paving: 13, asphalt: 14, sand: 15, metal: 16, facade: 17, glazing: 18, glass: 20,
};
export const GROUND_KINDS = new Set<Kind>(['grass', 'paving', 'asphalt', 'sand']);

export const palette = {
  // Sandstone, brick and roofs: Jakarta colonial-era civic buildings, muted.
  blonde: '#d9c08f', pale: '#e6d6ab', trim: '#efe3c3', frame: '#f4eddc', plinth: '#b9a37a', stoneDark: '#a8946e',
  brick: '#a84f38', brickDark: '#8e4231', brickLight: '#c06a4c',
  slate: '#74808c', slateLight: '#8d99a4', pantile: '#bf5a41', pantileLight: '#d27a5a', copper: '#6aa793', copperLight: '#8fc4b0',
  glass: '#7fb3c8', glassDark: '#4f7c90', ink: '#26313a',
  wood: '#9c6b40', woodDark: '#664228', woodLight: '#c19364', metal: '#4b545b', bronze: '#a47c48', brass: '#d7b878', white: '#f3eddd', render: '#eadfc6', cream: '#f0e6cb',
  teal: '#2f7d78', doorGreen: '#2f6a4c', doorBlue: '#2f5d86', doorRed: '#a8392f',
  // Ground
  grass: '#9fbe55', grassLight: '#b0cc63', grassDark: '#86a944', road: '#656d74', roadLine: '#e6e0c9', kerb: '#cdc2a4', pave: '#d3c4a1', paveDark: '#bba983',
  sand: '#e3cd98', sandWet: '#c3a977', soil: '#6b4a2e', path: '#c0a479',
  // Planting
  canopy: ['#7cab36', '#8db93f', '#6f9e30', '#86b43a'], canopyDark: '#5f8d2a', hedge: '#5e8f2c', palm: '#4f8f3d', palmLight: '#78ae4b', bark: '#6b4a2e', trunk: '#8a6c4a',
  blossom: ['#e98aa6', '#f0a7bd', '#e57d9a'], flowers: ['#e5483c', '#f6c63f', '#f18fb0', '#f5efe0', '#8e6ad0'],
  rubber: '#b4553f', rubberLine: '#efe6d2', concrete: ['#c9c3b5', '#bdb6a6', '#d3c6b0', '#b8b3a8', '#cbb9a2', '#a9b0ae', '#d6cdbb'], flame: ['#d8452f', '#e0643a', '#c93a2c'], soilTop: '#6b4a2e', clay: '#b98757', rock: '#8c8778', rockDark: '#6f6b60',
  lantern: '#ffd48a', tram: '#2f6b4a', tramCream: '#efe2c2', tramOrange: '#d9742a', boat: '#c8472f', boatBlue: '#2f5d86',
} as const;

export const hash1 = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const hash2 = (a: number, b: number) => hash1(a * 311 + b * 727 + 1);
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function noise2(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return T.MathUtils.lerp(T.MathUtils.lerp(hash2(ix, iz), hash2(ix + 1, iz), u), T.MathUtils.lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v);
}

/** What a build function leaves on a mesh so batch() can bake it. */
export type PartInfo = {
  kind: Kind;
  colour: T.Color;
  /** Casts a baked eave shadow on everything beneath it. */
  overhang?: boolean;
  /** Night window: level 0..1, tint 0 warm..1 cool, `out` = night-clock time (0..1) it goes dark. */
  glass?: { level: number; tint: number; out: number };
  /** Vertex-colour ramp: tone at the part's bottom and top (foliage, walls). */
  ramp?: [number, number];
  /** Ground the part sits on (default 0): contact darkening is measured from it. */
  floor?: number;
  noShadow?: boolean;
  /** No baked contact darkening (movers, floating things). */
  free?: boolean;
  /** Per-part tone jitter (default 0.025). */
  jitter?: number;
};
export const info = (m: T.Object3D) => m.userData as PartInfo;

/** Collected while building: what the scene needs besides the geometry. */
export type Lamp = { x: number; y: number; z: number };
export type Ctx = {
  lamps: Lamp[];
  hitBoxes: Map<string, T.Box3>;
  movers: { id: string; object: T.Object3D; update: (t: number, dt: number) => void }[];
  groups: Map<string, T.Group>;
};
