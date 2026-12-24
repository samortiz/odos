// The sewers under Aldermouth: every floor made as the game runs (docs/architecture.md, Sewers).
//
// `generate(seed, level)` makes a CompiledMap, the same thing a map file holds, so walking, drawing
// and fighting need know nothing of it. The same seed and level always give the same floor: that is
// what makes a reload, a test and a bug report work, so nothing here may read a clock, Math.random or
// the state of the game. All it draws from is in data/sewers.ts. It uses no DOM: it runs in the
// map workers (fields.worker.ts), and in tools/sewers.ts.
//
// A floor is laid out on a grid of 1 m cells: rooms and passages are cut out of the rock, joined
// up, and the floor's outline and holes traced round what is left. Passages are two cells or wider
// and everything is stamped in blocks at least that size, so nothing is narrower than 1.6 m. A floor that
// breaks a rule (`Unfit`) is thrown away and made again from the next try's numbers; the last
// resort is a plain layout that cannot fail.

import { BOSSES, DEPTH, FIXED, PIECES, SEWERS, SHAPES, SWARMS, THEMES } from "./data/sewers";
import type { CompiledMap, Door, EdgeInfo, Glow, Lake, Pt, River, Swarm } from "./mapdata";
import { fbm, mulberry32 } from "./noise";
import type { LandscapeAssetMeta } from "./landscape";
import { yawOffset } from "./props";
import { type WallBlocks, layBlocks } from "./walls";

// ------------------------------------------------------------------- what the data says (data/sewers.ts)

export type SpaceStyle = "rooms" | "halls" | "maze" | "cistern" | "blend";
export type PassageStyle = "straight" | "winding";

/** Something that lives in a theme. `levels`: the first it is met on, where it is commonest, and where it has
 *  faded out. `group`: how many run together. `with`: the kind that comes with it, a couple of
 *  them. `wet`: it is put in the water, and comes only where there is some. */
export interface SewerFoe {
  kind: string;
  levels: [first: number, most: number, gone: number];
  group: [number, number];
  w: number;
  wet?: boolean;
  with?: string;
}

/** A piece of furniture or rubbish: `wall`, stood against a far wall (`back`: its yaws against the
 *  north-west and the north-east one, 0 and 270 if left out); `glow`: it gives the theme's light. */
export interface Dressing {
  asset: string;
  w: number;
  wall?: boolean;
  back?: [number, number];
  glow?: boolean;
}

export interface SewerTheme {
  name: string;
  /** The level it is commonest on, and how many levels either way it stays common. */
  levels: { peak: number; spread: number };
  /** Ground (mapdata.ts GROUND_SWATCHES), and patches of others over it with the share they cover. */
  floor: string;
  patches: [ground: string, share: number][];
  /** The solid blocks its walls are of, painted (landscape.ts, paintedId). */
  wall: WallBlocks;
  /** The hole in the wall its swarms come out of, painted. */
  hole: string;
  /** The light: what the world is multiplied by. */
  light: [number, number, number];
  /** Channels down its passages and pools in its rooms: the chance of each, and how deep. */
  water?: { channels: number; pools: number; depth: number; foul?: boolean; dye?: string };
  /** The prop that leads on down. */
  down: string;
  /** The chance that a room's doorway has a door. */
  doors: number;
  /** How broken its edges are (0 to 1). */
  rough?: number;
  passages: Record<PassageStyle, number>;
  spaces: Record<SpaceStyle, number>;
  /** Litter on the floor: one piece every so many square metres; the third number, 1: it glows. */
  decor: { every: number; of: [asset: string, w: number, glows?: number][] };
  /** Solid things in its rooms: one every so many square metres of room. */
  dressing: { every: number; of: Dressing[] };
  /** The light its glowing things give. */
  glow?: { rgb: [number, number, number]; reach: number; up?: number; flicker?: boolean };
  /** Plants that can be foraged. */
  forage: [asset: string, w: number][];
  foes: SewerFoe[];
}

export interface DepthDef {
  full: number;
  beyond: { most: number; over: number };
  strength: { hp: number; damage: number; xp: number };
  packs: { first: number; full: number; area: number };
  roaming: { first: number; full: number; reach: number };
  groups: { first: number; full: number };
  most: number;
  clear: number;
  well: [number, number];
  tiers: { levels: number; count: number };
  chests: [number, number];
  forage: [number, number];
  boss: number;
  mix: number;
  three: number;
}

export interface SwarmDef {
  from: number;
  count: { first: number; full: number };
  together: [number, number];
  stream: { count: [number, number]; every: [number, number]; chance: number };
  most: number;
  /** How common each way of setting one off is. */
  when: Record<Swarm["when"], number>;
  say: Record<Swarm["when"] | "stream", string[]>;
}

export interface ShapeDef {
  size: { least: number; most: number; first: number; full: number; vary: number };
  mazeMost: number;
  bossLeast: number;
  chamber: [number, number];
  /** Widths of passage, metres, and the shares of a floor's passages joined up in loops, weighted. */
  widths: [number, number][];
  loops: [number, number][];
  spurs: [number, number];
}

export interface BossDef {
  kind: string;
  /** The theme its floor always has. */
  theme: string;
  with: [kind: string, count: number][];
  /** Its chamber has a pool in the middle, and it lies in it. */
  pool?: boolean;
}

/** Something a quest wants on a level: in every run while the quest stands at that step, and the
 *  player has none of it yet. In the best chest of the level, or on a stone that can be read. */
export interface FixedDef {
  level: number;
  quest: string;
  step: string;
  item: string;
  in: "chest" | "stone";
  /** What the stone says. */
  sign?: string;
}

// ------------------------------------------------------------------- floors by name

/** What the generator must know of the landscape's props, which the workers do not have. */
export type SewerKit = Record<string, Pick<LandscapeAssetMeta, "collision_box" | "collision_radius" | "default_state" | "states" | "doors"> & { variants: { yaw: number; state?: string }[] }>;

export function sewerKit(assets: Record<string, { meta: LandscapeAssetMeta }>): SewerKit {
  const kit: SewerKit = {};
  for (const id of sewerAssets()) {
    const m = assets[id]?.meta;
    if (!m) throw new Error(`data/sewers.ts: no prop ${id}`);
    kit[id] = {
      collision_box: m.collision_box, collision_radius: m.collision_radius, default_state: m.default_state, states: m.states, doors: m.doors,
      variants: m.variants.map((v) => ({ yaw: v.yaw, state: v.state })),
    };
  }
  return kit;
}

const bare = (id: string) => id.split("?")[0];

/** Every prop a floor may hold (unpainted ids). */
export function sewerAssets(): string[] {
  const ids = new Set<string>([PIECES.well, PIECES.chest, PIECES.bossChest, PIECES.door, PIECES.stone]);
  for (const t of Object.values(THEMES)) {
    for (const id of [t.wall.tall, t.wall.low, t.hole, t.down, ...t.decor.of.map((d) => d[0]), ...t.dressing.of.map((d) => d.asset), ...t.forage.map((f) => f[0])]) ids.add(bare(id));
  }
  return [...ids];
}

/** Every creature that may be met down there (bosses and their followers too), every tier of treasure its chests
 *  are of, and the plants it grows: what the sewers are a source of. */
export function sewerLife(): { kinds: string[]; tiers: string[]; plants: string[] } {
  const kinds = new Set<string>();
  for (const t of Object.values(THEMES)) for (const f of t.foes) for (const k of [f.kind, ...(f.with ? [f.with] : [])]) kinds.add(k);
  for (const b of BOSSES) for (const k of [b.kind, ...b.with.map(([w]) => w)]) kinds.add(k);
  return {
    kinds: [...kinds], tiers: Array.from({ length: DEPTH.tiers.count }, (_, i) => `sewer_${i + 1}`),
    plants: [...new Set(Object.values(THEMES).flatMap((t) => t.forage.map((f) => bare(f[0]))))],
  };
}

/** A floor's map id: it says all there is to know of it. */
export const sewerId = (seed: number, level: number) => `sewer_${level}_${seed}`;
export function sewerOf(id: string): { seed: number; level: number } | null {
  const m = /^sewer_(\d+)_(\d+)$/.exec(id);
  return m ? { level: Number(m[1]), seed: Number(m[2]) } : null;
}
/** The place a map is in for the journal and the marks: every floor of the sewers is one place. */
export const placeId = (map: string) => (sewerOf(map) ? SEWERS.place : map);

// ------------------------------------------------------------------- how it grows

/** How far down a level is, 0 at the first and 1 at the full one; a little more past it. */
export function deep(level: number): number {
  const { full, beyond } = DEPTH;
  return level <= full ? (level - 1) / (full - 1) : 1 + beyond.most * (1 - Math.exp(-(level - full) / beyond.over));
}

/** What a level multiplies its creatures' HP, damage and XP by. */
export function strength(level: number): { hp: number; damage: number; xp: number } {
  const k = deep(level);
  const { hp, damage, xp } = DEPTH.strength;
  return { hp: 1 + (hp - 1) * k, damage: 1 + (damage - 1) * k, xp: 1 + (xp - 1) * k };
}

/** The tier of a level's chests; its best ones are a tier better. */
export function tierOf(level: number, best = false): string {
  const { levels, count } = DEPTH.tiers;
  return `sewer_${Math.min(count, Math.ceil(level / levels) + (best ? 1 : 0))}`;
}

export const isBossLevel = (level: number) => level % DEPTH.boss === 0;

/** Past the full level kinds and themes come as they did somewhere in the last thirty above it, over and over. */
const shallow = (level: number) => (level <= DEPTH.full ? level : DEPTH.full - 29 + ((level - DEPTH.full - 1) % 30));

/** How common a kind is on a level: rising from its first to its commonest, falling to nothing. */
export function commonness(levels: [number, number, number], level: number): number {
  const [first, most, gone] = levels;
  if (level < first || level >= gone) return 0;
  return level <= most ? 0.25 + 0.75 * ((level - first) / Math.max(1, most - first)) : (gone - level) / (gone - most);
}

/** The foes a theme has on a level, with their weights. */
export function foesAt(theme: string, level: number): [SewerFoe, number][] {
  const l = Math.min(level, DEPTH.full);
  return THEMES[theme].foes.map((f): [SewerFoe, number] => [f, f.w * commonness(f.levels, l)]).filter(([, w]) => w > 0);
}

const themeWeight = (theme: string, level: number) => {
  const { peak, spread } = THEMES[theme].levels;
  return 0.015 + Math.exp(-(((shallow(level) - peak) / spread) ** 2));
};

/** Numbers mixed into one seed. */
function mixSeed(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) {
    h = Math.imul(h ^ (v >>> 0), 0x01000193);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

type Rng = () => number;
const between = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
function pick<T>(rng: Rng, of: [T, number][]): T {
  let at = rng() * of.reduce((n, [, w]) => n + w, 0);
  for (const [v, w] of of) if ((at -= w) < 0) return v;
  return of[of.length - 1][0];
}
function shuffled<T>(rng: Rng, of: T[]): T[] {
  const out = [...of];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The boss of a level (a multiple of ten): the five in order, then any, but never the same twice running. */
export function bossOf(seed: number, level: number): BossDef {
  const n = level / DEPTH.boss;
  if (n <= BOSSES.length) return BOSSES[n - 1];
  let last = BOSSES.length - 1;
  for (let i = BOSSES.length + 1; i <= n; i++) {
    const k = Math.floor(mulberry32(mixSeed(seed, i, 77))() * (BOSSES.length - 1));
    last = k >= last ? k + 1 : k;
  }
  return BOSSES[last];
}

/** The main theme of each level of a run from the first down to this one: drawn by how common each
 *  is there, and never the same more than two levels running. */
export function themeOf(seed: number, level: number): string {
  let [before, last] = ["", ""];
  for (let l = 1; l <= level; l++) {
    const rng = mulberry32(mixSeed(seed, l, 11));
    // A boss's floor is its own theme: the level above it may not make that a third.
    const own = isBossLevel(l) ? bossOf(seed, l).theme : null;
    const next = isBossLevel(l + 1) ? bossOf(seed, l + 1).theme : null;
    const after = isBossLevel(l - 1) ? last : null;
    const open = Object.keys(THEMES).filter((t) => !(t === last && t === before) && !(t === last && t === next) && t !== after);
    const theme = own ?? pick(rng, open.map((t) => [t, themeWeight(t, l)]));
    [before, last] = [last, theme];
  }
  return last;
}

export interface FloorPlan {
  themes: string[];
  spaces: SpaceStyle;
  passages: PassageStyle;
  width: number;
  loops: number;
  size: number;
  boss: BossDef | null;
}

/** What a level is to be, before any of it is laid out. */
export function planOf(seed: number, level: number, attempt = 0): FloorPlan {
  const rng = mulberry32(mixSeed(seed, level, 23));
  const main = themeOf(seed, level);
  const themes = [main];
  if (rng() < DEPTH.mix) {
    const more = rng() < DEPTH.three ? 2 : 1;
    while (themes.length <= more) themes.push(pick(rng, Object.keys(THEMES).filter((t) => !themes.includes(t)).map((t) => [t, themeWeight(t, level)])));
  }
  const boss = isBossLevel(level) ? bossOf(seed, level) : null;
  const def = THEMES[main];
  const spaces = pick(rng, Object.entries(def.spaces) as [SpaceStyle, number][]);
  const passages = pick(rng, Object.entries(def.passages) as [PassageStyle, number][]);
  const width = pick(rng, SHAPES.widths);
  const loops = pick(rng, SHAPES.loops);
  const s = SHAPES.size;
  const k = Math.min(1, deep(level));
  let size = s.first + (s.full - s.first) * k + (rng() + rng() - 1) * s.vary * (0.6 + 0.6 * k);
  // Now and then a deep floor is as big as they come.
  if (rng() < 0.12 * k) size = s.most;
  if (spaces === "maze") size = Math.min(size, SHAPES.mazeMost);
  if (boss) size = Math.max(size, SHAPES.bossLeast);
  // A floor that would not fit is given a little more room at each try.
  size = Math.max(s.least, Math.min(s.most, Math.round((size + attempt * 4) / 2) * 2));
  return { themes, spaces, passages, width, loops, size, boss };
}

// ------------------------------------------------------------------- the grid

/** A floor that breaks a rule: made again. */
class Unfit extends Error {}

interface Box { x: number; y: number; w: number; h: number }
interface Room extends Box {
  kind: "room" | "hall" | "nook" | "cistern" | "chamber" | "end";
  /** Where passages come in to it (its middle, or a walkway). */
  hub: Pt;
}

const MARGIN = 4;

class Grid {
  /** 1: floor. */
  readonly floor: Uint8Array;
  /** 1: deep water, which nobody walks through. */
  readonly deep: Uint8Array;
  /** 1: stood on, or to be kept clear. */
  readonly taken: Uint8Array;
  /** Ground kept back for the boss's chamber: nothing is cut there. */
  barred: Box | null = null;

  constructor(readonly n: number) {
    this.floor = new Uint8Array(n * n);
    this.deep = new Uint8Array(n * n);
    this.taken = new Uint8Array(n * n);
  }

  at(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.n && y < this.n && this.floor[y * this.n + x] === 1;
  }

  cut(x: number, y: number, w: number, h: number): void {
    const b = this.barred;
    for (let j = Math.max(MARGIN, y); j < Math.min(this.n - MARGIN, y + h); j++) {
      for (let i = Math.max(MARGIN, x); i < Math.min(this.n - MARGIN, x + w); i++) {
        if (b && i >= b.x && i < b.x + b.w && j >= b.y && j < b.y + b.h) continue;
        this.floor[j * this.n + i] = 1;
      }
    }
  }

  fill(x: number, y: number, w: number, h: number): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.floor[j * this.n + i] = 0;
  }

  all(b: Box, test: (i: number) => boolean): boolean {
    if (b.x < 0 || b.y < 0 || b.x + b.w > this.n || b.y + b.h > this.n) return false;
    for (let j = b.y; j < b.y + b.h; j++) for (let i = b.x; i < b.x + b.w; i++) if (!test(j * this.n + i)) return false;
    return true;
  }

  take(b: Box, pad = 0): void {
    for (let j = Math.max(0, Math.floor(b.y - pad)); j < Math.min(this.n, Math.ceil(b.y + b.h + pad)); j++) {
      for (let i = Math.max(0, Math.floor(b.x - pad)); i < Math.min(this.n, Math.ceil(b.x + b.w + pad)); i++) this.taken[j * this.n + i] = 1;
    }
  }
}

/** A passage from a to b, `w` wide: legs along the axes, straight there or by way of a few bends. */
function passage(g: Grid, rng: Rng, a: Pt, b: Pt, w: number, style: PassageStyle): void {
  const stops: Pt[] = [a];
  if (style === "winding") {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const bends = Math.min(4, Math.floor(d / 9));
    for (let i = 1; i <= bends; i++) {
      const t = i / (bends + 1);
      const off = Math.min(9, d * 0.3);
      stops.push([Math.round(a[0] + (b[0] - a[0]) * t + (rng() - 0.5) * 2 * off), Math.round(a[1] + (b[1] - a[1]) * t + (rng() - 0.5) * 2 * off)]);
    }
  }
  stops.push(b);
  const clamp = (v: number) => Math.max(MARGIN + w, Math.min(g.n - MARGIN - w, v));
  const half = w >> 1;
  for (let i = 0; i < stops.length - 1; i++) {
    const [x0, y0] = stops[i].map(clamp);
    const [x1, y1] = stops[i + 1].map(clamp);
    const xFirst = rng() < 0.5;
    const [cx, cy] = xFirst ? [x1, y0] : [x0, y1];
    for (const [px, py, qx, qy] of [[x0, y0, cx, cy], [cx, cy, x1, y1]]) {
      g.cut(Math.min(px, qx) - half, Math.min(py, qy) - half, Math.abs(qx - px) + w, Math.abs(qy - py) + w);
    }
  }
}

/** Rooms of a size set down at random, clear of each other. */
function scatterRooms(g: Grid, rng: Rng, area: Box, count: number, size: [number, number], kind: "room" | "hall", rooms: Room[]): void {
  for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
    const w = between(rng, size[0], Math.min(size[1], area.w - 2));
    const h = between(rng, size[0], Math.min(size[1], area.h - 2));
    if (w < 4 || h < 4) return;
    const x = between(rng, area.x, area.x + area.w - w);
    const y = between(rng, area.y, area.y + area.h - h);
    const gap = 3;
    if (rooms.some((r) => x < r.x + r.w + gap && x + w + gap > r.x && y < r.y + r.h + gap && y + h + gap > r.y)) continue;
    const b = g.barred;
    if (b && x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y) continue;
    g.cut(x, y, w, h);
    rooms.push({ x, y, w, h, kind, hub: [x + (w >> 1), y + (h >> 1)] });
    i++;
  }
}

interface Laid {
  g: Grid;
  rooms: Room[];
  /** The far ends of ways that go nowhere. */
  ends: Room[];
  pools: { box: Box; deep: boolean }[];
  /** Straight stretches of passage a channel may run down. */
  runs: { a: Pt; b: Pt }[];
  chamber: Room | null;
}

/** Fills part of a floor in one of the ways. */
function fillSpaces(laid: Laid, rng: Rng, area: Box, style: SpaceStyle, width: number, loops: number): void {
  const { g, rooms } = laid;
  const m2 = area.w * area.h;
  if (style === "blend") {
    // A way of its own for each quarter.
    const mx = Math.round(area.w * (0.42 + rng() * 0.16));
    const my = Math.round(area.h * (0.42 + rng() * 0.16));
    const styles = shuffled(rng, ["rooms", "halls", "maze", rng() < 0.5 ? "rooms" : "halls"] as SpaceStyle[]);
    const quarters: Box[] = [
      { x: area.x, y: area.y, w: mx - 2, h: my - 2 }, { x: area.x + mx + 2, y: area.y, w: area.w - mx - 2, h: my - 2 },
      { x: area.x, y: area.y + my + 2, w: mx - 2, h: area.h - my - 2 }, { x: area.x + mx + 2, y: area.y + my + 2, w: area.w - mx - 2, h: area.h - my - 2 },
    ];
    quarters.forEach((q, i) => fillSpaces(laid, rng, q, styles[i], width, loops));
    return;
  }
  if (style === "rooms") scatterRooms(g, rng, area, Math.max(3, Math.round(m2 / 330)), [5, 10], "room", rooms);
  else if (style === "halls") {
    const most = Math.max(10, Math.min(24, Math.round(Math.min(area.w, area.h) / 2.6)));
    scatterRooms(g, rng, area, Math.max(2, Math.round(m2 / 950)), [Math.max(9, Math.round(most * 0.55)), most], "hall", rooms);
    scatterRooms(g, rng, area, Math.round(m2 / 1800), [5, 7], "room", rooms);
  } else if (style === "cistern") {
    // One great hall of pools, with walkways three metres wide round and between them.
    const walk = 3;
    const pool = between(rng, 8, 12);
    const count = (span: number) => Math.max(2, Math.min(6, Math.floor((span * 0.68 - walk) / (pool + walk))));
    const [nx, ny] = [count(area.w), count(area.h)];
    const [w, h] = [nx * (pool + walk) + walk, ny * (pool + walk) + walk];
    let x = area.x + between(rng, 0, Math.max(0, area.w - w));
    let y = area.y + between(rng, 0, Math.max(0, area.h - h));
    const b = g.barred;
    if (b && x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y) {
      // Away from the chamber's corner.
      x = b.x < g.n / 2 ? area.x + area.w - w : area.x;
      y = b.y < g.n / 2 ? area.y + area.h - h : area.y;
      if (x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y) throw new Unfit("no room for a cistern");
    }
    g.cut(x, y, w, h);
    const hall: Room = { x, y, w, h, kind: "cistern", hub: [x + 2 + (pool + walk) * (nx >> 1), y + 2 + (pool + walk) * (ny >> 1)] };
    rooms.push(hall);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const p: Box = { x: x + walk + i * (pool + walk), y: y + walk + j * (pool + walk), w: pool, h: pool };
        if (rng() < 0.12) continue; // drained
        // Pillars stand in some, holding up the vault.
        const pillars = rng() < 0.55;
        laid.pools.push({ box: p, deep: true });
        for (let v = p.y; v < p.y + p.h; v++) for (let u = p.x; u < p.x + p.w; u++) g.deep[v * g.n + u] = 1;
        if (pillars) g.fill(p.x + (p.w >> 1) - 1, p.y + (p.h >> 1) - 1, 2, 2);
      }
    }
    scatterRooms(g, rng, area, Math.max(4, Math.round(m2 / 1100)), [5, 9], "room", rooms);
  } else {
    // A maze: a lattice of passages, every node on one tree, some of its walls knocked through.
    const w = Math.min(3, width);
    const pitch = w + 4;
    const nx = Math.floor((area.w - w) / pitch) + 1;
    const ny = Math.floor((area.h - w) / pitch) + 1;
    const b = g.barred;
    const free = (i: number, j: number) => {
      const [x, y] = [area.x + i * pitch, area.y + j * pitch];
      return i >= 0 && j >= 0 && i < nx && j < ny && !(b && x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + w > b.y);
    };
    const seen = new Set<number>();
    const degree = new Map<number, number>();
    const key = (i: number, j: number) => j * nx + i;
    const link = (i: number, j: number, u: number, v: number) => {
      const [x0, y0] = [area.x + Math.min(i, u) * pitch, area.y + Math.min(j, v) * pitch];
      g.cut(x0, y0, Math.abs(u - i) * pitch + w, Math.abs(v - j) * pitch + w);
      for (const k of [key(i, j), key(u, v)]) degree.set(k, (degree.get(k) ?? 0) + 1);
    };
    let start: Pt = [nx >> 1, ny >> 1];
    if (!free(...start)) start = [b && b.x < g.n / 2 ? nx - 1 : 0, b && b.y < g.n / 2 ? ny - 1 : 0];
    if (!free(...start)) return;
    const stack: Pt[] = [start];
    seen.add(key(...start));
    while (stack.length) {
      const [i, j] = stack[stack.length - 1];
      const next = ([[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as Pt[]).filter(([u, v]) => free(u, v) && !seen.has(key(u, v)));
      if (!next.length) {
        stack.pop();
        continue;
      }
      const [u, v] = next[Math.floor(rng() * next.length)];
      seen.add(key(u, v));
      link(i, j, u, v);
      stack.push([u, v]);
    }
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        if (!seen.has(key(i, j))) continue;
        for (const [u, v] of [[i + 1, j], [i, j + 1]]) if (seen.has(key(u, v)) && free(u, v) && rng() < 0.06 + loops * 0.3) link(i, j, u, v);
      }
    }
    const [sx, sy] = [area.x + start[0] * pitch, area.y + start[1] * pitch];
    rooms.push({ x: sx, y: sy, w, h: w, kind: "nook", hub: [sx + (w >> 1), sy + (w >> 1)] });
    // A few chambers in it, and its blind ends.
    const nodes = shuffled(rng, [...seen]);
    let chambers = Math.max(1, Math.round(nodes.length / 28));
    for (const k of nodes) {
      const [i, j] = [k % nx, Math.floor(k / nx)];
      const [x, y] = [area.x + i * pitch, area.y + j * pitch];
      if (degree.get(k) === 1 && key(...start) !== k) laid.ends.push({ x, y, w, h: w, kind: "end", hub: [x + (w >> 1), y + (w >> 1)] });
      else if (chambers > 0 && i > 0 && j > 0 && i < nx - 1 && j < ny - 1) {
        const s = Math.min(8, pitch + 1);
        const r: Room = { x: x - ((s - w) >> 1), y: y - ((s - w) >> 1), w: s, h: s, kind: "room", hub: [x + (w >> 1), y + (w >> 1)] };
        if (b && r.x < b.x + b.w && r.x + s > b.x && r.y < b.y + b.h && r.y + s > b.y) continue;
        g.cut(r.x, r.y, s, s);
        rooms.push(r);
        chambers--;
      }
    }
  }
}

/** Joins the rooms: each to the nearest already joined, then some more ways for loops. */
function joinRooms(laid: Laid, rng: Rng, plan: FloorPlan): void {
  const { g, rooms, runs } = laid;
  const far = (a: Room, b: Room) => Math.hypot(a.hub[0] - b.hub[0], a.hub[1] - b.hub[1]);
  const wide = () => (rng() < 0.75 ? plan.width : Math.max(2, Math.min(4, plan.width - 1)));
  const join = (a: Room, b: Room) => {
    const w = wide();
    passage(g, rng, a.hub, b.hub, w, plan.passages);
    if (w >= 3) runs.push({ a: a.hub, b: b.hub });
  };
  const joined = [rooms[0]];
  const left = rooms.slice(1);
  const made = new Set<string>();
  const pair = (a: Room, b: Room) => [rooms.indexOf(a), rooms.indexOf(b)].sort((p, q) => p - q).join();
  while (left.length) {
    let best: [Room, Room, number] | null = null;
    for (const a of joined) for (const b of left) if (!best || far(a, b) < best[2]) best = [a, b, far(a, b)];
    const [a, b] = best!;
    join(a, b);
    made.add(pair(a, b));
    joined.push(b);
    left.splice(left.indexOf(b), 1);
  }
  const more = Math.round(rooms.length * plan.loops);
  const near = rooms.flatMap((a, i) => rooms.slice(i + 1).map((b) => ({ a, b, d: far(a, b) }))).filter(({ a, b }) => !made.has(pair(a, b)))
    .sort((p, q) => p.d - q.d).slice(0, more * 2);
  for (const { a, b } of shuffled(rng, near).slice(0, more)) join(a, b);
}

/** Blind ways off the rest, each ending in a small chamber. */
function addSpurs(laid: Laid, rng: Rng, count: number): void {
  const { g, ends } = laid;
  const n = g.n;
  for (let i = 0, tries = 0; i < count && tries < 1200; tries++) {
    const x = between(rng, MARGIN, n - MARGIN - 2);
    const y = between(rng, MARGIN, n - MARGIN - 2);
    if (!g.at(x, y) || !g.at(x + 1, y + 1) || !g.at(x + 1, y) || !g.at(x, y + 1) || g.deep[y * n + x]) continue;
    const [dx, dy] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as Pt[])[Math.floor(rng() * 4)];
    const run = between(rng, 4, 11);
    const s = between(rng, 4, 5);
    // The rock it needs: the way and the chamber, with two metres of wall all round.
    const way: Box = dx ? { x: dx > 0 ? x + 2 : x - run, y, w: run, h: 2 } : { x, y: dy > 0 ? y + 2 : y - run, w: 2, h: run };
    const end: Box = dx
      ? { x: dx > 0 ? x + 2 + run : x - run - s, y: y + 1 - (s >> 1), w: s, h: s }
      : { x: x + 1 - (s >> 1), y: dy > 0 ? y + 2 + run : y - run - s, w: s, h: s };
    const rock = (b: Box, px: number, py: number) => g.all({ x: b.x - px, y: b.y - py, w: b.w + 2 * px, h: b.h + 2 * py }, (k) => !g.floor[k]);
    const inside = end.x >= MARGIN && end.y >= MARGIN && end.x + s <= n - MARGIN && end.y + s <= n - MARGIN;
    const b = g.barred;
    if (!inside || !rock(way, dx ? 0 : 2, dx ? 2 : 0) || !rock(end, 2, 2)) continue;
    if (b && end.x < b.x + b.w + 1 && end.x + s > b.x - 1 && end.y < b.y + b.h + 1 && end.y + s > b.y - 1) continue;
    if (b && way.x < b.x + b.w && way.x + way.w > b.x && way.y < b.y + b.h && way.y + way.h > b.y) continue;
    g.cut(way.x, way.y, way.w, way.h);
    g.cut(end.x, end.y, s, s);
    ends.push({ ...end, kind: "end", hub: [end.x + (s >> 1), end.y + (s >> 1)] });
    i++;
  }
}

/** Broken edges: bites of rock taken out along the walls, two metres at a time. */
function roughen(g: Grid, rng: Rng, share: (x: number, y: number) => number): void {
  const n = g.n;
  const bites: Pt[] = [];
  for (let y = MARGIN; y < n - MARGIN - 1; y++) {
    for (let x = MARGIN; x < n - MARGIN - 1; x++) {
      const near = g.at(x - 1, y) || g.at(x + 2, y) || g.at(x, y - 1) || g.at(x, y + 2);
      if (near && !g.at(x, y) && rng() < share(x, y) * 0.3) bites.push([x, y]);
    }
  }
  for (const [x, y] of bites) g.cut(x, y, 2, 2);
}

/** No two bits of floor that only touch at a corner, no sliver of rock a metre thick, and no
 *  floor narrower than two metres. */
function tidy(g: Grid): void {
  const n = g.n;
  for (let again = true, rounds = 0; again && rounds < 30; rounds++) {
    again = false;
    for (let y = 1; y < n - 1; y++) {
      for (let x = 1; x < n - 1; x++) {
        if (!g.at(x, y)) {
          if ((g.at(x - 1, y) && g.at(x + 1, y)) || (g.at(x, y - 1) && g.at(x, y + 1))) {
            g.floor[y * n + x] = 1;
            again = true;
          }
          continue;
        }
        for (const dx of [1, -1]) {
          if (g.at(x + dx, y + 1) && !g.at(x + dx, y) && !g.at(x, y + 1)) {
            g.floor[y * n + x + dx] = 1;
            g.floor[(y + 1) * n + x] = 1;
            again = true;
          }
        }
      }
    }
    // Every cell in some block of four.
    for (let y = 1; y < n - 1; y++) {
      for (let x = 1; x < n - 1; x++) {
        if (!g.at(x, y)) continue;
        const block = (i: number, j: number) => g.at(i, j) && g.at(i + 1, j) && g.at(i, j + 1) && g.at(i + 1, j + 1);
        if (!block(x, y) && !block(x - 1, y) && !block(x, y - 1) && !block(x - 1, y - 1)) {
          g.floor[y * n + x] = 0;
          again = true;
        }
      }
    }
  }
}

// ------------------------------------------------------------------- walking it

/** Half the narrowest way, metres. */
const HALF_WAY = 0.8;

/** Something solid: its box, metres (a round one's square). */
interface Solid { x0: number; y0: number; x1: number; y1: number }

/**
 * Walking distances over a floor on a lattice of half metres, for a body as wide as the narrowest
 * way: metres from a point to every place it can get to (Infinity elsewhere).
 */
class Ways {
  readonly m: number;
  private readonly open: Uint8Array;

  constructor(g: Grid, solids: Solid[], shut: (x: number, y: number) => boolean = () => false) {
    const n = g.n;
    const m = (this.m = n * 2 + 1);
    // Rock counted in a running total, so a box is asked about in one step.
    const total = new Uint32Array((n + 1) * (n + 1));
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const k = y * n + x;
        const rock = !g.floor[k] || g.deep[k] || shut(x, y) ? 1 : 0;
        total[(y + 1) * (n + 1) + x + 1] = rock + total[y * (n + 1) + x + 1] + total[(y + 1) * (n + 1) + x] - total[y * (n + 1) + x];
      }
    }
    this.open = new Uint8Array(m * m);
    for (let j = 2; j < m - 2; j++) {
      const y0 = Math.floor(j / 2 - HALF_WAY), y1 = Math.ceil(j / 2 + HALF_WAY);
      for (let i = 2; i < m - 2; i++) {
        const x0 = Math.floor(i / 2 - HALF_WAY), x1 = Math.ceil(i / 2 + HALF_WAY);
        const rock = total[y1 * (n + 1) + x1] - total[y0 * (n + 1) + x1] - total[y1 * (n + 1) + x0] + total[y0 * (n + 1) + x0];
        if (!rock) this.open[j * m + i] = 1;
      }
    }
    for (const s of solids) {
      for (let j = Math.max(0, Math.ceil((s.y0 - HALF_WAY) * 2)); j <= Math.min(m - 1, Math.floor((s.y1 + HALF_WAY) * 2)); j++) {
        for (let i = Math.max(0, Math.ceil((s.x0 - HALF_WAY) * 2)); i <= Math.min(m - 1, Math.floor((s.x1 + HALF_WAY) * 2)); i++) this.open[j * m + i] = 0;
      }
    }
  }

  /** The nearest open place to a point within `reach` metres, as a lattice index, or -1. */
  near(p: Pt, reach = 1.6): number {
    let best = -1;
    let least = Infinity;
    const r = Math.ceil(reach * 2);
    const [ci, cj] = [Math.round(p[0] * 2), Math.round(p[1] * 2)];
    for (let j = Math.max(0, cj - r); j <= Math.min(this.m - 1, cj + r); j++) {
      for (let i = Math.max(0, ci - r); i <= Math.min(this.m - 1, ci + r); i++) {
        if (!this.open[j * this.m + i]) continue;
        const d = Math.hypot(i / 2 - p[0], j / 2 - p[1]);
        if (d <= reach && d < least) [best, least] = [j * this.m + i, d];
      }
    }
    return best;
  }

  from(p: Pt): Float32Array {
    const { m, open } = this;
    const dist = new Float32Array(m * m).fill(Infinity);
    const start = this.near(p);
    if (start < 0) return dist;
    // Buckets by distance: straight steps are 5, slanting ones 7 (tenths of a metre).
    const buckets: number[][] = [[start]];
    dist[start] = 0;
    for (let d = 0; d < buckets.length; d++) {
      for (const k of buckets[d] ?? []) {
        if (Math.round(dist[k] * 10) !== d) continue;
        for (let q = 0; q < 8; q++) {
          const dx = STEPS[q][0], dy = STEPS[q][1];
          const to = k + dy * m + dx;
          if (!open[to] || (dx && dy && (!open[k + dx] || !open[k + dy * m]))) continue;
          const nd = d + (dx && dy ? 7 : 5);
          if (nd >= dist[to] * 10 - 0.5) continue;
          dist[to] = nd / 10;
          (buckets[nd] ??= []).push(to);
        }
      }
    }
    return dist;
  }

  /** The distance at a point, from a `from`. */
  at(dist: Float32Array, p: Pt, reach = 1.6): number {
    let best = Infinity;
    const r = Math.ceil(reach * 2);
    const [ci, cj] = [Math.round(p[0] * 2), Math.round(p[1] * 2)];
    for (let j = Math.max(0, cj - r); j <= Math.min(this.m - 1, cj + r); j++) {
      for (let i = Math.max(0, ci - r); i <= Math.min(this.m - 1, ci + r); i++) {
        if (Math.hypot(i / 2 - p[0], j / 2 - p[1]) <= reach) best = Math.min(best, dist[j * this.m + i]);
      }
    }
    return best;
  }
}
const STEPS: Pt[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// ------------------------------------------------------------------- outlines

/** The outline of a set of cells: every ring round it and round the holes in it, corners only. */
function trace(n: number, has: (x: number, y: number) => boolean): Pt[][] {
  // Edges with the cells on their right, by where each begins.
  const from = new Map<number, number[]>();
  const id = (x: number, y: number) => y * (n + 1) + x;
  const add = (x0: number, y0: number, x1: number, y1: number) => {
    const k = id(x0, y0);
    const l = from.get(k);
    if (l) l.push(id(x1, y1));
    else from.set(k, [id(x1, y1)]);
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!has(x, y)) continue;
      if (!has(x, y - 1)) add(x, y, x + 1, y);
      if (!has(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!has(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!has(x - 1, y)) add(x, y + 1, x, y);
    }
  }
  const rings: Pt[][] = [];
  const pt = (k: number): Pt => [k % (n + 1), Math.floor(k / (n + 1))];
  for (const [start, outs] of from) {
    while (outs.length) {
      const ring: number[] = [start];
      let last = start;
      let k = outs.pop()!;
      while (k !== start) {
        ring.push(k);
        const next = from.get(k)!;
        let q = 0;
        if (next.length > 1) {
          // Two corners meet here: turn right, so each patch keeps its own ring.
          const [lx, ly] = pt(last), [x, y] = pt(k);
          const [dx, dy] = [x - lx, y - ly];
          q = next.findIndex((t) => {
            const [tx, ty] = pt(t);
            return tx - x === -dy && ty - y === dx;
          });
          if (q < 0) q = 0;
        }
        last = k;
        k = next.splice(q, 1)[0];
      }
      const pts = ring.map(pt);
      rings.push(pts.filter((p, i) => {
        const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
        return !((a[0] === p[0] && b[0] === p[0]) || (a[1] === p[1] && b[1] === p[1]));
      }));
    }
  }
  return rings;
}

function areaOf(ring: Pt[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % ring.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

// ------------------------------------------------------------------- the floor

/** Which of the floor's themes each cell is in: each theme round a point of its own, the line
 *  between them wandering, so one gives way raggedly to the next. */
function partsOf(plan: FloorPlan, rng: Rng, chamber: Room | null): (x: number, y: number) => number {
  if (plan.themes.length === 1) return () => 0;
  const n = plan.size;
  const turn = rng() * Math.PI * 2;
  const seeds: Pt[] = plan.themes.map((_, i) => {
    const a = turn + (i / plan.themes.length) * Math.PI * 2;
    return [n / 2 + Math.cos(a) * n * 0.27, n / 2 + Math.sin(a) * n * 0.27];
  });
  // The boss's chamber is in the main theme's part.
  if (chamber) {
    let near = 0;
    seeds.forEach((s, i) => {
      if (Math.hypot(s[0] - chamber.hub[0], s[1] - chamber.hub[1]) < Math.hypot(seeds[near][0] - chamber.hub[0], seeds[near][1] - chamber.hub[1])) near = i;
    });
    [seeds[0], seeds[near]] = [seeds[near], seeds[0]];
  }
  const salt = Math.floor(rng() * 1e6);
  return (x, y) => {
    const wx = x + (fbm(x / 13, y / 13, salt, 3) - 0.5) * 34;
    const wy = y + (fbm(x / 13, y / 13, salt + 1, 3) - 0.5) * 34;
    let best = 0;
    for (let i = 1; i < seeds.length; i++) {
      if (Math.hypot(seeds[i][0] - wx, seeds[i][1] - wy) < Math.hypot(seeds[best][0] - wx, seeds[best][1] - wy)) best = i;
    }
    return best;
  };
}

/** The passages and rooms of a floor. */
function layOut(plan: FloorPlan, rng: Rng, plain: boolean): Laid {
  const n = plan.size;
  const g = new Grid(n);
  const laid: Laid = { g, rooms: [], ends: [], pools: [], runs: [], chamber: null };
  const area: Box = { x: MARGIN + 1, y: MARGIN + 1, w: n - 2 * MARGIN - 2, h: n - 2 * MARGIN - 2 };
  let chamber: Room | null = null;
  if (plan.boss) {
    const s = plain ? SHAPES.chamber[0] : between(rng, ...SHAPES.chamber);
    const [right, low] = plain ? [true, true] : [rng() < 0.5, rng() < 0.5];
    const x = right ? n - MARGIN - 1 - s : MARGIN + 1;
    const y = low ? n - MARGIN - 1 - s : MARGIN + 1;
    chamber = { x, y, w: s, h: s, kind: "chamber", hub: [x + (s >> 1), y + (s >> 1)] };
    g.barred = { x: x - 4, y: y - 4, w: s + 8, h: s + 8 };
  }
  if (plain) {
    // Nine rooms in rows, each joined to the next and the one below by a broad straight way.
    const step = Math.floor((n - 2 * MARGIN) / 3);
    const s = Math.min(12, step - 5);
    const rows: (Room | null)[][] = [0, 1, 2].map((j) => [0, 1, 2].map((i) => {
      if (chamber && i === 2 && j === 2) return null;
      const [x, y] = [MARGIN + 2 + i * step, MARGIN + 2 + j * step];
      const b = g.barred;
      if (b && x + s > b.x && y + s > b.y) return null;
      g.cut(x, y, s, s);
      const r: Room = { x, y, w: s, h: s, kind: "room", hub: [x + (s >> 1), y + (s >> 1)] };
      laid.rooms.push(r);
      return r;
    }));
    rows.forEach((row, j) => row.forEach((r, i) => {
      for (const o of [row[i + 1], rows[j + 1]?.[i]]) if (r && o) passage(g, () => 0, r.hub, o.hub, 4, "straight");
    }));
  } else {
    fillSpaces(laid, rng, area, plan.spaces, plan.width, plan.loops);
    if (laid.rooms.length < 2) throw new Unfit("too few rooms");
    joinRooms(laid, rng, plan);
    addSpurs(laid, rng, between(rng, ...SHAPES.spurs));
    // Pillars hold up the great halls.
    for (const r of laid.rooms) {
      if (r.kind !== "hall" || r.w < 13 || r.h < 13 || rng() < 0.3) continue;
      for (const px of [0.27, 0.73]) {
        for (const py of [0.27, 0.73]) g.fill(Math.round(r.x + r.w * px) - 1, Math.round(r.y + r.h * py) - 1, 2, 2);
      }
    }
  }
  if (chamber) {
    // One broad way in, from the nearest room.
    g.barred = null;
    const near = laid.rooms.reduce((a, b) => (Math.hypot(a.hub[0] - chamber!.hub[0], a.hub[1] - chamber!.hub[1]) <= Math.hypot(b.hub[0] - chamber!.hub[0], b.hub[1] - chamber!.hub[1]) ? a : b));
    g.cut(chamber.x, chamber.y, chamber.w, chamber.h);
    passage(g, plain ? () => 0 : rng, near.hub, chamber.hub, 4, "straight");
    laid.chamber = chamber;
  }
  return laid;
}

interface Item {
  asset: string;
  variant: number;
  x: number;
  y: number;
  id?: string;
  state?: string;
  sign?: string;
  loot?: string;
  /** What it blocks, for the ways (null: nothing). */
  solid?: Solid | null;
  /** It may be left out if it is in the way. */
  loose?: boolean;
  glow?: Glow;
}

/** A place against a far wall: the floor's corner of it, and which wall. */
interface Site { x: number; y: number; side: "nw" | "ne" }

/** One floor, or an Unfit. */
function attemptFloor(seed: number, level: number, attempt: number, plain: boolean, kit: SewerKit): CompiledMap {
  const plan = planOf(seed, level, attempt);
  if (plain) Object.assign(plan, { size: plan.boss ? 100 : 72, spaces: "rooms", passages: "straight" });
  const rng = mulberry32(mixSeed(seed, level, 41, attempt));
  const n = plan.size;
  const themes = plan.themes.map((t) => THEMES[t]);
  const laid = layOut(plan, rng, plain);
  const { g, rooms, ends, chamber } = laid;
  const part = partsOf(plan, rng, chamber);
  const partOf = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) partOf[y * n + x] = part(x + 0.5, y + 0.5);
  const themeAt = (x: number, y: number) => themes[partOf[Math.max(0, Math.min(n - 1, Math.floor(y))) * n + Math.max(0, Math.min(n - 1, Math.floor(x)))]];
  if (!plain && themes.some((t) => t.rough)) roughen(g, rng, (x, y) => themeAt(x, y).rough ?? 0);
  tidy(g);
  for (let k = 0; k < n * n; k++) if (!g.floor[k]) g.deep[k] = 0;

  // ---- where the ways are
  const inChamber = (x: number, y: number) => !!chamber && x >= chamber.x && x < chamber.x + chamber.w && y >= chamber.y && y < chamber.y + chamber.h;
  const bareWays = new Ways(g, []);
  const open = rooms.filter((r) => r.kind !== "cistern" && r.kind !== "nook");
  const some = open.length ? open : rooms;
  // The arrival: far from the way down. Try a few rooms, and keep the pair furthest apart.
  const sites = wallSites(g, 4, 4).filter((s) => plainSides(g, s, 4, 4));
  const downAsset = kit[bare(themes[0].down)];
  const wellAsset = kit[PIECES.well];
  let arrival: Pt = [0, 0];
  let fromStart: Float32Array | null = null;
  let downSite: Site | null = null;
  let toDown = 0;
  for (const r of plain ? [some[0]] : shuffled(rng, some).slice(0, 5)) {
    const dist = bareWays.from(r.hub);
    for (const s of sites) {
      if (chamber && !(inChamber(s.x, s.y) && inChamber(s.x + 3, s.y + 3))) continue;
      const d = bareWays.at(dist, [s.x + 2, s.y + 2], 1);
      if (Number.isFinite(d) && d > toDown) [toDown, downSite, arrival, fromStart] = [d, s, r.hub, dist];
    }
  }
  if (!downSite || !fromStart) throw new Unfit("no place for the way down");
  if (toDown < n * 0.45 && !plain) throw new Unfit("the way down is too near");
  const items: Item[] = [];
  const doors: Door[] = [];
  const glows: Glow[] = [];
  const down = placeAtWall(themes[0].down, downAsset, downSite);
  items.push(down.item);
  g.take({ x: downSite.x, y: downSite.y, w: 4, h: 4 }, 1);
  // The well: near the arrival, so a run can always be ended from where a floor is entered, though not on
  // top of it. On a boss's level, where the chamber need not be crossed.
  const outside = chamber ? new Ways(g, [], inChamber) : bareWays;
  const toWell = chamber ? outside.from(arrival) : fromStart;
  let wellSite: Site | null = null;
  let best = Infinity;
  for (const s of wallSites(g, 3, 4).filter((q) => plainSides(g, q, 3, 4))) {
    if (inChamber(s.x, s.y) || inChamber(s.x + 2, s.y + 2)) continue;
    if (Math.hypot(s.x - downSite.x, s.y - downSite.y) < 14) continue; // not the other side of its wall
    const mid: Pt = [s.x + 1.5, s.y + 1.5];
    const d = outside.at(toWell, mid, 1);
    if (d >= DEPTH.well[0] && d < best) [best, wellSite] = [d, s];
  }
  if (!wellSite || (best > DEPTH.well[1] && !plain)) throw new Unfit("no place for the well");
  const well = placeAtWall(PIECES.well, wellAsset, wellSite);
  well.item.id = "sewer_well";
  down.item.id = "sewer_down";
  items.push(well.item);
  g.take({ x: wellSite.x, y: wellSite.y, w: 4, h: 4 }, 1);
  glows.push({ at: [well.item.x, well.item.y], up: PIECES.wellGlow.up, reach: PIECES.wellGlow.reach, rgb: PIECES.wellGlow.rgb });
  doors.push({ ...down.door, to: sewerId(seed, level + 1), arrive: [0, 0], sewer: "down", ...(plan.boss ? { slain: "0.0", shut: "The way down is barred, and what guards it still lives" } : {}) });
  doors.push({ ...well.door, to: SEWERS.town, arrive: [0, 0], sewer: "well" });
  g.take({ x: arrival[0] - 1, y: arrival[1] - 1, w: 2, h: 2 }, 1);

  // ---- water
  const lakes: Lake[] = [];
  const rivers: River[] = [];
  /** Where something that lives in water can lie. */
  const wet: { at: Pt; pool: boolean }[] = [];
  /** Water shallow enough to walk in. */
  const waded: Pt[] = [];
  const watery = (t: SewerTheme) => ({ bank: -1, bankWidth: 0, ...(t.water?.foul ? { foul: true } : {}), ...(t.water?.dye ? { dye: t.water.dye } : {}) });
  for (const p of laid.pools) {
    const { x, y, w, h } = p.box;
    const t = themeAt(x + w / 2, y + h / 2);
    lakes.push({ outline: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], depth: 1.1, ...watery(t), foul: true });
    wet.push({ at: [x + 1.6, y + h / 2], pool: true });
  }
  if (chamber && plan.boss?.pool) {
    const r = chamber.w * 0.24;
    const [cx, cy] = [chamber.x + chamber.w / 2, chamber.y + chamber.h / 2];
    lakes.push({ outline: round(cx, cy, r, r, rng), depth: 0.42, ...watery(themes[0]) });
  }
  if (!plain) {
    for (const r of [...rooms, ...ends]) {
      if (r.w < 7 || r.h < 7 || r.kind === "cistern") continue;
      const t = themeAt(...r.hub);
      if (!t.water || rng() >= t.water.pools) continue;
      const [rx, ry] = [r.w * (0.2 + rng() * 0.12), r.h * (0.2 + rng() * 0.12)];
      const [cx, cy] = [r.x + r.w * (0.38 + rng() * 0.24), r.y + r.h * (0.38 + rng() * 0.24)];
      if (Math.hypot(arrival[0] - cx, arrival[1] - cy) < Math.max(rx, ry) + 1.5) continue;
      lakes.push({ outline: round(cx, cy, rx, ry, rng), depth: t.water.depth, ...watery(t) });
      wet.push({ at: [cx, cy], pool: true });
      waded.push([cx, cy]);
    }
    // Channels: along the broad ways, in straight legs down the middle of the floor there.
    for (const run of channels(g)) {
      const t = themeAt((run.a[0] + run.b[0]) / 2, (run.a[1] + run.b[1]) / 2);
      if (!t.water || rng() >= t.water.channels || rivers.length + lakes.length > 200) continue;
      const len = Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]);
      const points: Pt[] = Array.from({ length: Math.ceil(len / 2) + 1 }, (_, i, ) => {
        const k = i / Math.ceil(len / 2);
        return [run.a[0] + (run.b[0] - run.a[0]) * k, run.a[1] + (run.b[1] - run.a[1]) * k];
      });
      waded.push(points[Math.floor(points.length / 2)]);
      rivers.push({ points, widths: points.map(() => Math.min(1.5, run.wide * 0.32)), depth: Math.min(0.3, t.water.depth), flow: 0.3, ...watery(t) });
    }
  }

  // ---- doors
  if (!plain) {
    let count = 0;
    for (const r of rooms) {
      if (r.kind !== "room") continue;
      const t = themeAt(...r.hub);
      for (const m of mouths(g, r)) {
        if (rng() >= t.doors) continue;
        const asset = kit[PIECES.door];
        const yaw = m.along === "x" ? 0 : 90;
        const box: Box = m.along === "x" ? { x: m.x - 1, y: Math.floor(m.y) - 1, w: 2, h: 3 } : { x: Math.floor(m.x) - 1, y: m.y - 1, w: 3, h: 2 };
        if (!g.all(box, (k) => !g.taken[k])) continue;
        items.push({ asset: PIECES.door, variant: variantAt(asset, yaw), x: m.x, y: m.y, id: `sewer_door_${++count}`, state: "shut" });
        g.take(box);
      }
    }
  }

  // ---- chests: blind ends first, then whichever rooms are furthest off
  const chestAt: Pt[] = [];
  const putChest = (r: Room, asset: string, loot: string): boolean => {
    const a = kit[asset];
    const spots = wallSites(g, 2, 2, r).filter((s) => g.all({ x: s.x, y: s.y, w: 2, h: 2 }, (k) => !g.taken[k]));
    if (!spots.length) return false;
    const s = spots[Math.floor(rng() * spots.length)];
    const placed = placeAtWall(asset, a, s, 2).item;
    items.push({ ...placed, id: `sewer_chest_${chestAt.length + 1}`, loot });
    chestAt.push([placed.x, placed.y]);
    g.take({ x: s.x, y: s.y, w: 2, h: 2 });
    return true;
  };
  const fixed = FIXED.filter((f) => f.level === level);
  const wantChests = between(rng, ...DEPTH.chests);
  const nests: Room[] = [];
  if (chamber && !putChest(chamber, PIECES.bossChest, tierOf(level, true))) throw new Unfit("no place for the boss's chest");
  const offTheWay = (r: Room) => bareWays.at(fromStart!, r.hub, 2.5);
  for (const r of shuffled(rng, ends.filter((e) => Number.isFinite(offTheWay(e))))) {
    if (chestAt.length < wantChests && rng() < 0.8 && putChest(r, PIECES.chest, tierOf(level, true))) continue;
    nests.push(r);
  }
  const byFar = [...rooms].filter((r) => r.kind !== "nook" && r.hub !== arrival).sort((a, b) => offTheWay(b) - offTheWay(a));
  for (const r of byFar) {
    if (chestAt.length >= wantChests) break;
    if (Number.isFinite(offTheWay(r))) putChest(r, PIECES.chest, tierOf(level));
  }
  if (chestAt.length < DEPTH.chests[0]) throw new Unfit("too few chests");

  // A stone that can be read, on the levels that have one: against a wall, off by itself.
  for (const f of fixed.filter((q) => q.in === "stone")) {
    const at = [...nests, ...byFar].flatMap((r) => wallSites(g, 2, 2, r)).find((s) => g.all({ x: s.x, y: s.y, w: 2, h: 2 }, (k) => !g.taken[k]));
    if (!at) throw new Unfit("no place for the stone");
    const asset = kit[PIECES.stone];
    const stone: Item = { asset: PIECES.stone, variant: variantAt(asset, 0), x: at.x + (at.side === "nw" ? 0.6 : 1), y: at.y + (at.side === "nw" ? 1 : 0.6), id: `sewer_stone_${f.item}`, sign: f.sign };
    stone.solid = solidOf(asset, stone);
    items.push(stone);
    g.take({ x: at.x, y: at.y, w: 2, h: 2 });
  }

  // ---- foes
  const spawns: CompiledMap["spawns"] = [];
  let foes = 0;
  const kept = DEPTH.clear + 4;
  const clearOf = (p: Pt, spread: number) => Math.hypot(p[0] - arrival[0], p[1] - arrival[1]) - spread >= kept;
  if (plan.boss && chamber) {
    const at: Pt = [chamber.x + chamber.w / 2, chamber.y + chamber.h / 2];
    if (!clearOf(at, chamber.w / 2)) throw new Unfit("the boss is too near the arrival");
    spawns.push({ kind: plan.boss.kind, count: 1, at, spread: 0, wander: 2, pack: "boss", active: "always" });
    plan.boss.with.forEach(([kind, count], i) => {
      const a = (i / plan.boss!.with.length) * Math.PI * 2 + 0.8;
      spawns.push({ kind, count, at: [at[0] + Math.cos(a) * 4, at[1] + Math.sin(a) * 4], spread: 2, wander: 4, pack: "boss", active: "always" });
      foes += count;
    });
    foes++;
  }
  let floorArea = 0;
  for (let k = 0; k < n * n; k++) floorArea += g.floor[k] && !g.deep[k] ? 1 : 0;
  const k = Math.min(1, deep(level));
  const packs = Math.max(3, Math.round((DEPTH.packs.first + (DEPTH.packs.full - DEPTH.packs.first) * k) * Math.min(1.6, Math.max(0.65, Math.sqrt(floorArea / DEPTH.packs.area)))));
  const grow = DEPTH.groups.first + (DEPTH.groups.full - DEPTH.groups.first) * k;
  const roam = DEPTH.roaming.first + (DEPTH.roaming.full - DEPTH.roaming.first) * k;
  const lairs = [...nests.slice(0, 4), ...shuffled(rng, rooms.filter((r) => r.kind !== "chamber" && Number.isFinite(offTheWay(r))))];
  // More packs than rooms: some along the ways.
  const along: Pt[] = [];
  for (let tries = 0; tries < 400 && along.length < packs; tries++) {
    const p: Pt = [between(rng, MARGIN, n - MARGIN) , between(rng, MARGIN, n - MARGIN)];
    if (inChamber(p[0], p[1]) || !Number.isFinite(bareWays.at(fromStart, p, 0.4)) || along.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 9)) continue;
    if (lairs.some((r) => p[0] > r.x - 3 && p[0] < r.x + r.w + 3 && p[1] > r.y - 3 && p[1] < r.y + r.h + 3)) continue;
    along.push(p);
  }
  const usedWet = new Set<number>();
  let made = 0;
  for (const at of [...lairs.map((r) => ({ p: r.hub, r: Math.min(r.w, r.h) / 3 })), ...along.map((p) => ({ p, r: 0.8 }))]) {
    if (made >= packs || foes >= DEPTH.most) break;
    const t = plan.themes[partOf[Math.floor(at.p[1]) * n + Math.floor(at.p[0])]];
    const spread = Math.max(0.5, Math.min(2.5, at.r));
    if (!clearOf(at.p, spread)) continue;
    // What lives in water goes to the nearest pool in reach that has nobody yet.
    let pool = -1;
    wet.forEach((q, i) => {
      if (usedWet.has(i) || !clearOf(q.at, 1.5)) return;
      const d = Math.hypot(q.at[0] - at.p[0], q.at[1] - at.p[1]);
      if (d < 22 && (pool < 0 || d < Math.hypot(wet[pool].at[0] - at.p[0], wet[pool].at[1] - at.p[1]))) pool = i;
    });
    const choices = foesAt(t, level).filter(([f]) => !f.wet || pool >= 0);
    if (!choices.length) continue;
    const foe = pick(rng, choices);
    const count = Math.max(1, Math.min(DEPTH.most - foes, Math.round(between(rng, ...foe.group) * (foe.group[1] > 1 ? grow : 1))));
    const where = foe.wet ? wet[pool].at : at.p;
    if (foe.wet) usedWet.add(pool);
    const pack = `p${made}`;
    const roams = !foe.wet && rng() < roam ? { wander: DEPTH.roaming.reach } : {};
    spawns.push({ kind: foe.kind, count, at: where, spread: foe.wet ? 1 : spread, pack, active: "always", ...roams });
    foes += count;
    if (foe.with && foes < DEPTH.most) {
      const more = Math.min(DEPTH.most - foes, between(rng, 1, 2) + (grow > 1.1 ? 1 : 0));
      spawns.push({ kind: foe.with, count: more, at: where, spread, pack, active: "always", ...roams });
      foes += more;
    }
    made++;
  }
  if (made < 3) throw new Unfit("too few foes");

  // ---- dressing, litter and forage
  const roomArea = (r: Room) => r.w * r.h;
  if (!plain) {
    for (const r of [...rooms, ...ends]) {
      if (r.kind === "nook" || r.kind === "cistern") continue;
      const t = themeAt(...r.hub);
      const want = roomArea(r) / t.dressing.every;
      const count = Math.floor(want) + (rng() < want % 1 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const d = pick(rng, t.dressing.of.map((o) => [o, o.w]));
        const a = kit[bare(d.asset)];
        if (d.wall) {
          const spots = wallSites(g, 2, 2, r).filter((s) => g.all({ x: s.x, y: s.y, w: 2, h: 2 }, (q) => !g.taken[q]));
          if (!spots.length) continue;
          const s = spots[Math.floor(rng() * spots.length)];
          items.push({ ...placeAtWall(d.asset, a, s, 2, d.back).item, loose: true });
          g.take({ x: s.x, y: s.y, w: 2, h: 2 });
          continue;
        }
        // In the open, but toward the walls, and never where a way comes in.
        for (let tries = 0; tries < 14; tries++) {
          const x = between(rng, r.x, r.x + r.w - 2), y = between(rng, r.y, r.y + r.h - 2);
          const edge = Math.min(x - r.x, y - r.y, r.x + r.w - 2 - x, r.y + r.h - 2 - y);
          if (edge > 2 && rng() < 0.7) continue;
          if (!g.all({ x, y, w: 2, h: 2 }, (q) => !!g.floor[q] && !g.taken[q] && !g.deep[q])) continue;
          if (inWater([...lakes], [x + 1, y + 1])) continue;
          const variants = baseOf(a);
          const item: Item = { asset: d.asset, variant: variants[Math.floor(rng() * variants.length)], x: x + 0.6 + rng() * 0.8, y: y + 0.6 + rng() * 0.8, loose: true };
          item.solid = solidOf(a, item);
          if (d.glow && t.glow) item.glow = { at: [item.x, item.y], up: t.glow.up ?? 0.3, reach: t.glow.reach, rgb: t.glow.rgb, flicker: t.glow.flicker };
          items.push(item);
          g.take({ x, y, w: 2, h: 2 });
          break;
        }
      }
    }
  }
  const flat = (id: string, p: Pt): Item => {
    const vs = baseOf(kit[bare(id)]);
    return { asset: id, variant: vs[Math.floor(rng() * vs.length)], x: p[0], y: p[1], solid: null, loose: true };
  };
  // Forage: in what blind ends are left, and here and there.
  const finds = between(rng, ...DEPTH.forage);
  for (let i = 0; i < finds; i++) {
    const r = i < nests.length ? nests[i] : rooms[Math.floor(rng() * rooms.length)];
    if (r.kind === "cistern" || r.kind === "nook") continue;
    const t = themeAt(...r.hub);
    const id = pick(rng, t.forage);
    for (let j = 0, some = between(rng, 1, 3); j < some; j++) {
      const p: Pt = [r.x + 0.5 + rng() * (r.w - 1), r.y + 0.5 + rng() * (r.h - 1)];
      if (g.at(Math.floor(p[0]), Math.floor(p[1])) && !g.taken[Math.floor(p[1]) * n + Math.floor(p[0])] && !inWater(lakes, p)) items.push(flat(id, p));
    }
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const q = y * n + x;
      if (!g.floor[q] || g.deep[q] || g.taken[q]) continue;
      const t = themes[partOf[q]];
      if (rng() >= 1 / t.decor.every) continue;
      const [id, , glows1] = pick(rng, t.decor.of.map((o) => [o, o[1]]));
      const item = flat(id, [x + 0.2 + rng() * 0.6, y + 0.2 + rng() * 0.6]);
      if (inWater(lakes, [item.x, item.y])) continue;
      const a = kit[bare(id)];
      if (a.collision_radius || a.collision_box) continue; // litter blocks nothing
      if (glows1 && t.glow) item.glow = { at: [item.x, item.y], up: t.glow.up ?? 0.1, reach: t.glow.reach * (0.7 + rng() * 0.5), rgb: t.glow.rgb, flicker: t.glow.flicker };
      items.push(item);
    }
  }

  // ---- the rules
  const targets: [string, Pt][] = [
    ["way down", [down.door.x, down.door.y]], ["well", [well.door.x, well.door.y]], ...chestAt.map((c, i): [string, Pt] => [`chest ${i + 1}`, c]),
  ];
  const check = (list: Item[]) => {
    const solids = list.flatMap((i) => (i.solid ? [i.solid] : []));
    const ways = new Ways(g, solids);
    const dist = ways.from(arrival);
    return { ways, dist, miss: targets.find(([, p]) => !Number.isFinite(ways.at(dist, p, 1.9)))?.[0] };
  };
  let kept1 = items;
  let walk = check(items);
  if (walk.miss) {
    // Something stands in the way: clear out the loose things and look again.
    kept1 = items.filter((i) => !i.loose || !i.solid);
    walk = check(kept1);
  }
  if (walk.miss) throw new Unfit(`no way to the ${walk.miss}`);
  // What was put down since may have made the way to the well a long one.
  if (!plain && walk.ways.at(walk.dist, [well.door.x, well.door.y], 1.9) > DEPTH.well[1] + 4) throw new Unfit("the well is a long way round");
  if (chamber) {
    const about = new Ways(g, kept1.flatMap((i) => (i.solid ? [i.solid] : [])), inChamber);
    if (!Number.isFinite(about.at(about.from(arrival), [well.door.x, well.door.y], 1.9))) throw new Unfit("the well is past the boss");
  }
  for (const i of kept1) if (i.glow) glows.push(i.glow);

  // ---- swarms: of their own numbers, so that the rest of a floor is the same with them or without
  const swarms: Swarm[] = [];
  if (!plain && level >= SWARMS.from) {
    const own = mulberry32(mixSeed(seed, level, attempt, 977));
    const { first, full } = SWARMS.count;
    const want = first + (full - first) * Math.min(1, deep(level));
    const count = Math.floor(want) + (own() < want % 1 ? 1 : 0);
    const far = (p: Pt) => Math.hypot(p[0] - arrival[0], p[1] - arrival[1]) >= kept;
    const open = (p: Pt) => far(p) && !inChamber(p[0], p[1]) && Number.isFinite(walk.ways.at(walk.dist, p, 0.8));
    // Holes in the far walls, with floor before them that nothing stands on.
    const holesIn = wallSites(g, 2, 2).filter((s) => open([s.x + 1, s.y + 1]) && plainSides(g, s, 2, 1));
    const doorsAt = kept1.filter((i) => i.id?.startsWith("sewer_door_")).map((i): Pt => [i.x, i.y]);
    const places: Record<Swarm["when"], Pt[]> = {
      near: rooms.filter((r) => r.kind === "room" || r.kind === "hall").map((r) => r.hub),
      door: doorsAt,
      water: waded,
      back: [...rooms.filter((r) => r.kind === "nook").map((r) => r.hub), ...along],
    };
    let left = SWARMS.most;
    for (let tries = 0; tries < count * 6 && swarms.length < count && left > 1; tries++) {
      const when = pick(own, (Object.keys(places) as Swarm["when"][]).filter((w) => places[w].length).map((w) => [w, SWARMS.when[w]]));
      const at = places[when][Math.floor(own() * places[when].length)];
      if (!far(at) || inChamber(...at) || swarms.some((s) => Math.hypot(s.at[0] - at[0], s.at[1] - at[1]) < 14)) continue;
      if (when !== "door" && !open(at)) continue;
      const kinds = foesAt(plan.themes[partOf[Math.floor(at[1]) * n + Math.floor(at[0])]], level).filter(([f]) => !!f.wet === (when === "water") && f.group[1] > (when === "water" ? 0 : 1));
      if (!kinds.length) continue;
      const foe = pick(own, kinds);
      const stream = !foe.wet && foe.group[1] >= 3 && own() < SWARMS.stream.chance;
      const some = Math.min(left, foe.wet ? between(own, 1, 2) : between(own, ...(stream ? SWARMS.stream.count : SWARMS.together)));
      let from: Pt[] = [at];
      if (!foe.wet) {
        // The nearest holes that are a few steps off, one or two of them, clear of everything put down.
        const ways = walk.ways.from(at);
        const near = holesIn.map((s) => ({ s, p: [s.x + 1, s.y + 1] as Pt })).map((h) => ({ ...h, d: walk.ways.at(ways, h.p, 0.8) }))
          .filter(({ s, d }) => d >= 3 && d <= 13 && g.all({ x: s.x, y: s.y, w: 2, h: 2 }, (q) => !g.taken[q]))
          .sort((a, b) => a.d - b.d);
        if (!near.length) continue;
        const second = near.find((h) => Math.hypot(h.p[0] - near[0].p[0], h.p[1] - near[0].p[1]) > 4);
        const used = second && !stream && own() < 0.5 ? [near[0], second] : [near[0]];
        for (const { s } of used) {
          g.take({ x: s.x, y: s.y, w: 2, h: 2 });
          const theme = themeAt(s.x + 1, s.y + 1);
          kept1.push({ asset: theme.hole, variant: variantAt(kit[bare(theme.hole)], s.side === "nw" ? 0 : 270), x: s.side === "nw" ? s.x + 0.06 : s.x + 1, y: s.side === "nw" ? s.y + 1 : s.y + 0.06, solid: null });
        }
        from = used.map(({ s }): Pt => (s.side === "nw" ? [s.x + 0.6, s.y + 1] : [s.x + 1, s.y + 0.6]));
      }
      const say = SWARMS.say[stream ? "stream" : when];
      const [least, most] = SWARMS.stream.every;
      swarms.push({
        id: `s${swarms.length + 1}`, when, at, r: when === "door" ? 1.3 : when === "water" ? 5 : when === "back" ? 3 : 3.5, from,
        foes: [{ kind: foe.kind, count: some }], ...(stream ? { every: Math.round((least + own() * (most - least)) * 10) / 10 } : {}),
        say: say[Math.floor(own() * say.length)],
      });
      left -= some;
    }
  }

  // ---- the outlines, ground and walls
  const has = (x: number, y: number) => g.at(x, y);
  const rings = trace(n, has);
  const outer = rings.reduce((a, b) => (Math.abs(areaOf(b)) > Math.abs(areaOf(a)) ? b : a));
  const holes = rings.filter((r) => r !== outer);
  // Bits of floor apart from the rest would be rings too, going round the same way as the outline.
  if (holes.some((h) => Math.sign(areaOf(h)) === Math.sign(areaOf(outer)))) throw new Unfit("the floor is in pieces");
  const materials = ["void"];
  const mat = (name: string) => {
    const at = materials.indexOf(name);
    return at >= 0 ? at : materials.push(name) - 1;
  };
  const areas: CompiledMap["areas"] = [{ outline: outer, ground: mat(themes[0].floor) }];
  const lay = (ground: string, want: (x: number, y: number) => boolean) => {
    const at = mat(ground);
    const rs = trace(n, (x, y) => has(x, y) && want(x, y));
    // Rings inside a patch are holes in it: it is cut up so that each piece is one ring.
    if (rs.every((r) => areaOf(r) > 0)) for (const r of rs) areas.push({ outline: r, ground: at });
    else for (const r of strips(n, (x, y) => has(x, y) && want(x, y))) areas.push({ outline: r, ground: at });
  };
  themes.forEach((t, i) => {
    if (i > 0) lay(t.floor, (x, y) => partOf[y * n + x] === i);
    t.patches.forEach(([ground, share], q) => {
      const salt = mixSeed(seed, level, i, q) % 100000;
      // The noise lies about a half: this turns a share into the level it must pass.
      const level0 = 0.5 + (0.5 - share) * 0.42;
      lay(ground, (x, y) => partOf[y * n + x] === i && fbm(x / 6.5, y / 6.5, salt, 3) > level0);
    });
  });
  for (const h of holes) areas.push({ outline: h, ground: 0 });
  const walls = layBlocks(has, n, (x, y) => themeAt(x, y).wall, (id) => kit[bare(id)].variants.length);

  // ---- the map
  const propAssets: string[] = [];
  const props: number[] = [];
  const named: CompiledMap["named"] = [];
  const spots: Record<string, Pt> = { arrival, way_down: [down.door.x, down.door.y], well: [well.door.x, well.door.y] };
  const round2 = (v: number) => Math.round(v * 100) / 100;
  for (const i of [...kept1, ...walls] as Item[]) {
    let a = propAssets.indexOf(i.asset);
    if (a < 0) a = propAssets.push(i.asset) - 1;
    if (i.id) {
      named.push({ prop: props.length / 4, id: i.id, ...(i.state ? { state: i.state } : {}), ...(i.sign ? { sign: i.sign } : {}), ...(i.loot ? { loot: i.loot } : {}) });
      spots[i.id] = [round2(i.x), round2(i.y)];
    }
    props.push(a, i.variant, round2(i.x), round2(i.y));
  }
  // The light of each part, about its middle.
  const light: CompiledMap["light"] = themes.map((t, i) => {
    let [sx, sy, c] = [0, 0, 0];
    for (let q = 0; q < n * n; q++) if (g.floor[q] && partOf[q] === i) [sx, sy, c] = [sx + (q % n), sy + Math.floor(q / n), c + 1];
    return { at: c ? [sx / c, sy / c] : [n / 2, n / 2], rgb: t.light };
  });
  const edge = (): EdgeInfo => ({ neighbours: [], border: "none", gaps: [] });
  return {
    id: sewerId(seed, level), name: `${SEWERS.name}, level ${level}`, interior: true, floor: outer, holes, size: n, origin: [0, 0], seed: mixSeed(seed, level) % 1e6,
    materials, areas, roads: [], rivers, lakes, swamps: [], decks: [], hills: [],
    edges: { ne: edge(), se: edge(), sw: edge(), nw: edge() },
    propAssets, props, named, doors, spots, spawns, ...(swarms.length ? { swarms } : {}), start: arrival, light, glows,
    sewer: {
      seed, level, themes: plan.themes, spaces: plan.spaces, passages: plan.passages, tries: attempt + 1, plain,
      down: [down.door.x, down.door.y], well: [well.door.x, well.door.y],
      toDown: walk.ways.at(walk.dist, [down.door.x, down.door.y], 1.9), toWell: walk.ways.at(walk.dist, [well.door.x, well.door.y], 1.9),
      ...(plan.boss ? { boss: "0.0" } : {}),
    },
  };
}

/** Tries at a floor before the plain layout. */
const TRIES = 12;

/** A level of a run: always the same floor for the same seed and level. */
export function generate(seed: number, level: number, kit: SewerKit): CompiledMap {
  for (let i = 0; i < TRIES; i++) {
    try {
      return attemptFloor(seed, level, i, false, kit);
    } catch (err) {
      if (!(err instanceof Unfit)) throw err;
    }
  }
  return attemptFloor(seed, level, TRIES, true, kit);
}

// ------------------------------------------------------------------- pieces

/** The variants a prop is first placed in (its default state). */
function baseOf(a: SewerKit[string]): number[] {
  return a.variants.flatMap((v, k) => (!v.state || !a.default_state || v.state === a.default_state ? [k] : []));
}

function variantAt(a: SewerKit[string], yaw: number): number {
  const of = baseOf(a).filter((k) => Math.round(a.variants[k].yaw) === yaw);
  return of[0] ?? baseOf(a)[0];
}

/** What a prop blocks, where it stands. */
function solidOf(a: SewerKit[string], i: { variant: number; x: number; y: number }): Solid | null {
  if (a.collision_box) {
    const o = yawOffset(a.collision_box[0] / 2, a.collision_box[1] / 2, a.variants[i.variant].yaw);
    return { x0: i.x - Math.abs(o.x), y0: i.y - Math.abs(o.y), x1: i.x + Math.abs(o.x), y1: i.y + Math.abs(o.y) };
  }
  const r = a.collision_radius;
  return r ? { x0: i.x - r, y0: i.y - r, x1: i.x + r, y1: i.y + r } : null;
}

/** Stands a prop against the far wall of a site `width` metres long, in the middle of it. */
function placeAtWall(asset: string, a: SewerKit[string], s: Site, width = 4, back: [number, number] = [0, 270]): { item: Item; door: { x: number; y: number; inX: number; inY: number } } {
  const variant = variantAt(a, s.side === "nw" ? back[0] : back[1]);
  const yaw = a.variants[variant].yaw;
  const size = a.collision_box ? yawOffset(a.collision_box[0], a.collision_box[1], yaw) : { x: (a.collision_radius ?? 0.5) * 2, y: (a.collision_radius ?? 0.5) * 2 };
  const deepIn = Math.abs(s.side === "nw" ? size.x : size.y) / 2 + 0.05;
  const item: Item = { asset, variant, x: s.side === "nw" ? s.x + deepIn : s.x + width / 2, y: s.side === "nw" ? s.y + width / 2 : s.y + deepIn };
  item.solid = solidOf(a, item);
  const d = a.doors?.[0];
  const at = d ? yawOffset(d.x, d.y, yaw) : { x: 0, y: 0 };
  const way = d ? yawOffset(d.in[0], d.in[1], yaw) : { x: 0, y: 0 };
  return { item, door: { x: item.x + at.x, y: item.y + at.y, inX: way.x, inY: way.y } };
}

/** Is the floor plain either side of a site, all along it (floor or rock, not a pocket of either)? What leads off a
 *  level stands only there, so nobody walking to it is drawn into the pocket. */
function plainSides(g: Grid, s: Site, size: number, depth: number): boolean {
  return [-1, size].every((side) => {
    const cells = Array.from({ length: depth }, (_, i) => (s.side === "nw" ? g.at(s.x + i, s.y + side) : g.at(s.x + side, s.y + i)));
    return cells.every((c) => c === cells[0]);
  });
}

/** Every place on a floor (or in a room) with `size` metres clear along a far wall and `depth` out from it. */
function wallSites(g: Grid, size: number, depth: number, room?: Room): Site[] {
  const out: Site[] = [];
  const [x0, y0, x1, y1] = room ? [room.x, room.y, room.x + room.w, room.y + room.h] : [MARGIN, MARGIN, g.n - MARGIN, g.n - MARGIN];
  const ok = (k: number) => !!g.floor[k] && !g.deep[k] && !g.taken[k];
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (!g.at(x, y)) continue;
      if (!g.at(x - 1, y) && g.all({ x, y, w: depth, h: size }, ok) && g.all({ x: x - 1, y, w: 1, h: size }, (k) => !g.floor[k])) out.push({ x, y, side: "nw" });
      if (!g.at(x, y - 1) && g.all({ x, y, w: size, h: depth }, ok) && g.all({ x, y: y - 1, w: size, h: 1 }, (k) => !g.floor[k])) out.push({ x, y, side: "ne" });
    }
  }
  return out;
}

/** A room's doorways two metres wide, where a door fits: its middle, and the way it lies. */
function mouths(g: Grid, r: Room): { x: number; y: number; along: "x" | "y" }[] {
  const out: { x: number; y: number; along: "x" | "y" }[] = [];
  const line = (rock: (i: number, out: number) => boolean, len: number, add: (i: number) => void) => {
    for (let i = 0; i <= len - 2; i++) {
      const fits = [1, 2, 3].every((q) => rock(i - 1, q) && !rock(i, q) && !rock(i + 1, q) && rock(i + 2, q));
      if (fits) add(i);
    }
  };
  line((i, q) => !g.at(r.x - q, r.y + i), r.h, (i) => out.push({ x: r.x - 0.5, y: r.y + i + 1, along: "y" }));
  line((i, q) => !g.at(r.x + r.w - 1 + q, r.y + i), r.h, (i) => out.push({ x: r.x + r.w + 0.5, y: r.y + i + 1, along: "y" }));
  line((i, q) => !g.at(r.x + i, r.y - q), r.w, (i) => out.push({ x: r.x + i + 1, y: r.y - 0.5, along: "x" }));
  line((i, q) => !g.at(r.x + i, r.y + r.h - 1 + q), r.w, (i) => out.push({ x: r.x + i + 1, y: r.y + r.h + 0.5, along: "x" }));
  return out;
}

/** Straight stretches of passage three to six metres wide and eight or more long, down their middles. */
function channels(g: Grid): { a: Pt; b: Pt; wide: number }[] {
  const n = g.n;
  const out: { a: Pt; b: Pt; wide: number }[] = [];
  const used = new Uint8Array(n * n);
  for (const across of [false, true]) {
    const at = (u: number, v: number) => (across ? g.at(v, u) : g.at(u, v));
    const index = (u: number, v: number) => (across ? u * n + v : v * n + u);
    // u along the way, v across it.
    for (let v = 1; v < n - 1; v++) {
      for (let u = 1; u < n - 1; u++) {
        if (!at(u, v) || at(u, v - 1) || used[index(u, v)]) continue;
        let wide = 0;
        while (at(u, v + wide)) wide++;
        if (wide < 3 || wide > 6) continue;
        let len = 0;
        const same = (q: number) => {
          if (at(q, v - 1) || at(q, v + wide)) return false;
          for (let w = 0; w < wide; w++) if (!at(q, v + w) || used[index(q, v + w)] || g.deep[index(q, v + w)] || g.taken[index(q, v + w)]) return false;
          return true;
        };
        while (u + len < n && same(u + len)) len++;
        if (len < 8) continue;
        for (let q = 0; q < len; q++) for (let w = 0; w < wide; w++) used[index(u + q, v + w)] = 1;
        const mid = v + wide / 2;
        out.push(across ? { a: [mid, u - 0.5], b: [mid, u + len + 0.5], wide } : { a: [u - 0.5, mid], b: [u + len + 0.5, mid], wide });
      }
    }
  }
  return out;
}

/** A pool's edge: a rough oval. */
function round(cx: number, cy: number, rx: number, ry: number, rng: Rng): Pt[] {
  return Array.from({ length: 14 }, (_, i): Pt => {
    const a = (i / 14) * Math.PI * 2;
    const k = 0.86 + rng() * 0.28;
    return [Math.round((cx + Math.cos(a) * rx * k) * 10) / 10, Math.round((cy + Math.sin(a) * ry * k) * 10) / 10];
  });
}

function inWater(lakes: Lake[], [x, y]: Pt): boolean {
  return lakes.some((l) => {
    let inside = false;
    const o = l.outline;
    for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
      if (o[i][1] > y !== o[j][1] > y && x < ((o[j][0] - o[i][0]) * (y - o[i][1])) / (o[j][1] - o[i][1]) + o[i][0]) inside = !inside;
    }
    return inside;
  });
}

/** Cells cut into rows of blocks, for a patch with holes in it: each run of a row, joined to the run under it
 *  where they are the same. */
function strips(n: number, has: (x: number, y: number) => boolean): Pt[][] {
  const out: Pt[][] = [];
  let open = new Map<string, { x0: number; x1: number; y: number }>();
  const close = (r: { x0: number; x1: number; y: number }, y1: number) => out.push([[r.x0, r.y], [r.x1, r.y], [r.x1, y1], [r.x0, y1]]);
  for (let y = 0; y <= n; y++) {
    const next = new Map<string, { x0: number; x1: number; y: number }>();
    for (let x = 0; y < n && x < n; x++) {
      if (!has(x, y)) continue;
      let x1 = x;
      while (x1 < n && has(x1, y)) x1++;
      const key = `${x},${x1}`;
      next.set(key, open.get(key) ?? { x0: x, x1, y });
      x = x1;
    }
    for (const [key, r] of open) if (!next.has(key)) close(r, y);
    open = next;
  }
  return out;
}
