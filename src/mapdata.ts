// Map data shared by the game and the map compiler (tools/compile.ts): the compiled map
// format, geometry helpers, and the fields built from a map's shapes at load time.
//
// A map is written by hand (maps/<id>.toml) as large pieces: ground areas, roads, rivers,
// lakes, swamps, bridges and docks, hills, placed props, spawns, and its four edges. The
// compiler checks it, bakes its scatter into a prop list, and writes
// public/assets/maps/<id>.json (CompiledMap). The game turns the shapes into fields sampled
// RES times per metre:
//   water    signed distance to the nearest water, metres (negative in the water). Water
//            features are joined with a smooth minimum, so a creek meets a river or a lake
//            without a seam
//   depth    water depth, metres (0 on land): deepest along a river's centre line and in the
//            middle of a lake; shallow everywhere in a swamp's pools
//   flowX/Y  the current, metres per second (rivers only; still water is 0)
//   waterId  which water feature is nearest (rivers, then lakes, then swamps), or NO_WATER
//   ground   ground material per sample from the areas (0 = the map's default ground)
//   road     road material per sample, or NO_ROAD
//   rut      distance to the nearest wheel rut's line, centimetres (255 = none near): a
//            smooth field, so it blends cleanly between samples however thin the rut
//   relief   height for hill shading only (the world is flat), metres
//   blocked  the border band: 1 + the border's index in BORDER_KINDS (forest, rocks,
//            mountains), so it can be painted as thicket or scree; 1 outside an interior's
//            floor. Its inner edge wanders (bandLine), so the band is not a straight strip.
//            What stops a body at a border is the wall of solid props the compiler lays
//            along that line; the band lies just behind the wall, out of reach, and only
//            backs it up. MASSIF deep inside an impassable area (a mountain range): its
//            foot is open scree for RANGE_REACH or so (rangeLine), where the compiler lays a
//            wall of boulders and mountain shrubs, and only behind that wall is the range
//            blocked; and never along its roads (its passes). MASSIF too in a rockfall's
//            core (rockfallDepth), behind the chain of boulders round it

import type { Waters } from "./rpg";
import { fbm } from "./noise";

export type Pt = [number, number];

/** Map edges, named by where they appear on screen. x = 0 is nw, x = size is se, y = 0 is ne,
 *  y = size is sw. */
export type Edge = "ne" | "se" | "sw" | "nw";
export const EDGES: readonly Edge[] = ["ne", "se", "sw", "nw"];

/** Ground material names usable in map files, and their swatch ids (sprite_generator gnd_). */
export const GROUND_SWATCHES: Record<string, string> = {
  grass: "gnd_001",
  forest_floor: "gnd_002",
  dirt: "gnd_003",
  sand: "gnd_004",
  cobbles: "gnd_005",
  mud: "gnd_006",
  floorboards: "gnd_007",
  flagstones: "gnd_008",
  /** The same boards and slabs in other woods and stones (GROUND_RAMPS). */
  floorboards_pale: "gnd_007",
  floorboards_grey: "gnd_007",
  floorboards_walnut: "gnd_007",
  floorboards_red: "gnd_007",
  flagstones_sand: "gnd_008",
  flagstones_slate: "gnd_008",
  flagstones_brick: "gnd_008",
  flagstones_mossy: "gnd_008",
  flagstones_dyed: "gnd_008",
  flagstones_dwarf: "gnd_008",
  cave_floor: "gnd_009",
  /** Ground nobody walks on: a forest border's undergrowth, a rock border's scree. */
  thicket: "gnd_010",
  scree: "gnd_011",
  /** Nothing: the dark outside an interior's floor. Painted black, never walked on. */
  void: "",
};

/** The palette ramps a ground name paints its swatch in, where they are not the swatch's own:
 *  slot material to ramp. */
export const GROUND_RAMPS: Record<string, Record<string, string>> = {
  floorboards_pale: { floorboard: "floorboard_pale", floorboard_dark: "floorboard_pale_dark" },
  floorboards_grey: { floorboard: "floorboard_grey", floorboard_dark: "floorboard_grey_dark" },
  floorboards_walnut: { floorboard: "floorboard_walnut", floorboard_dark: "floorboard_walnut_dark" },
  floorboards_red: { floorboard: "floorboard_red", floorboard_dark: "floorboard_red_dark" },
  flagstones_sand: { flagstone: "flagstone_sand" },
  flagstones_slate: { flagstone: "flagstone_slate" },
  flagstones_brick: { flagstone: "flagstone_brick" },
  flagstones_mossy: { flagstone: "cloth_moss", mortar: "forest_moss" },
  flagstones_dyed: { flagstone: "cloth_plum" },
  flagstones_dwarf: { flagstone: "dwarf_stone", mortar: "slate" },
};

export const RES = 4;
export const NO_ROAD = 255;
export const NO_WATER = 255;
/** How far apart two water features start to merge (the smooth minimum's reach), metres. */
const JOIN = 2.5;
/** A lake deepens this many metres per metre in from its shore, down to its depth. */
const LAKE_SLOPE = 0.35;
/** Depth of a swamp's pools at most, metres: always shallow enough to wade. */
const SWAMP_DEPTH = 0.35;
/** Distances are only measured this far from water, in metres. */
export const WATER_REACH = 12;
/** Depth of the border along closed parts of an edge, metres: where its wall of solid props
 *  stands (bandLine), wandering BAND_WANDER either way. */
export const BAND = 16;
export const BAND_WANDER = 3.5;
/** How far behind the wall's line (toward the edge) the band itself starts, metres, so the
 *  wall's props are what a body meets, never bare ground. Gaps are widened by as much. */
export const BAND_BEHIND = 1.1;

/** The one seed of every noise that paints the ground or shapes its fields (relief, swamp
 *  pools, shores, the border band, ground patches, ripples). Read at world metres, so each map
 *  is a window onto one landscape and neighbours agree at their shared edge. */
export const WORLD_SEED = 7331;

/** Where a map's (0, 0) stands in the world, metres: its origin outdoors; an interior, a place
 *  of its own, at (0, 0). */
export function placedAt(m: { interior?: boolean; origin?: Pt }): Pt {
  return m.interior ? [0, 0] : (m.origin ?? [0, 0]);
}

/** A position along an edge (edgeCoords' `along`) in world metres, for a map at `origin`. */
export function worldAlong(edge: Edge, along: number, origin: Pt): number {
  return along + (edge === "ne" || edge === "sw" ? origin[0] : origin[1]);
}

/** Where a closed edge's wall stands: metres in from the edge, at a point along it, for a map
 *  at `origin` (so maps side by side along one rim agree where they meet). */
export function bandLine(edge: Edge, along: number, origin: Pt): number {
  return BAND + (fbm(worldAlong(edge, along, origin) / 11, EDGES.indexOf(edge) * 13.7, WORLD_SEED + 71, 2) - 0.5) * 2 * BAND_WANDER;
}
/** Border kinds that block, in the order the blocked field numbers them, and the ground
 *  each is painted with. */
export const BORDER_KINDS = ["forest", "rocks", "mountains"] as const;
export const BORDER_GROUND: Record<(typeof BORDER_KINDS)[number], string> = {
  forest: "thicket",
  rocks: "scree",
  mountains: "scree",
};
/** The blocked value inside an impassable area (a mountain range): bodies cannot go there,
 *  but it is no border band, so its own ground and scatter show. */
export const MASSIF = BORDER_KINDS.length + 1;
/** How far either side of a road an impassable area is left open, metres: a road through a
 *  range is its pass. */
export const PASS_CLEAR = 2.5;
/** How deep into a mountain range its foot is open scree, metres from the open ground
 *  around it, wandering RANGE_WANDER either way: there the range's wall of boulders stands
 *  (rangeDepth), and the range is blocked BAND_BEHIND behind it. */
export const RANGE_REACH = 12;
export const RANGE_WANDER = 2.5;
/** How far past a map's edges a range's depth is measured, metres (more than the reach, so
 *  maps either side of an edge agree where the wall stands): the neighbouring maps' ranges
 *  within it come with the map (CompiledMap.ranges). */
export const RANGE_MARGIN = 18;

/**
 * How far each point is behind a range's wall line (rangeLine), metres: negative on its open
 * foot and outside, positive behind the wall, where the range is blocked. Depth is measured
 * from the open ground nearest (not in this map's impassable areas nor its neighbours'
 * (CompiledMap.ranges)), past the map's edges too, so two maps sharing a range agree and
 * no strip along their edge opens. Null for a map with no range.
 */
export function rangeDepth(m: CompiledMap): ((x: number, y: number) => number) | null {
  const ranges = m.areas.filter((a) => a.impassable).map((a) => a.outline);
  if (!ranges.length) return null;
  ranges.push(...(m.ranges ?? []));
  const n = (m.size + 2 * RANGE_MARGIN) * RES + 1;
  const far = 1e6;
  const d = new Float32Array(n * n);
  const scans = ranges.map((o) => new PolygonScan(o));
  for (let j = 0; j < n; j++) {
    const y = j / RES - RANGE_MARGIN;
    for (let i = 0; i < n; i++) {
      const x = i / RES - RANGE_MARGIN;
      d[j * n + i] = scans.some((s) => s.inside(x, y)) ? far : 0;
    }
  }
  // Distance to open ground (chamfer, two passes), in samples.
  const D = Math.SQRT2;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      let v = d[k];
      if (!v) continue;
      if (i > 0) v = Math.min(v, d[k - 1] + 1);
      if (j > 0) {
        v = Math.min(v, d[k - n] + 1);
        if (i > 0) v = Math.min(v, d[k - n - 1] + D);
        if (i < n - 1) v = Math.min(v, d[k - n + 1] + D);
      }
      d[k] = v;
    }
  }
  for (let j = n - 1; j >= 0; j--) {
    for (let i = n - 1; i >= 0; i--) {
      const k = j * n + i;
      let v = d[k];
      if (!v) continue;
      if (i < n - 1) v = Math.min(v, d[k + 1] + 1);
      if (j < n - 1) {
        v = Math.min(v, d[k + n] + 1);
        if (i < n - 1) v = Math.min(v, d[k + n + 1] + D);
        if (i > 0) v = Math.min(v, d[k + n - 1] + D);
      }
      d[k] = v;
    }
  }
  return (x: number, y: number) => {
    const fx = (x + RANGE_MARGIN) * RES;
    const fy = (y + RANGE_MARGIN) * RES;
    const i = Math.min(n - 2, Math.max(0, Math.floor(fx)));
    const j = Math.min(n - 2, Math.max(0, Math.floor(fy)));
    const tx = Math.min(1, Math.max(0, fx - i));
    const ty = Math.min(1, Math.max(0, fy - j));
    const k = j * n + i;
    const depth = ((d[k] * (1 - tx) + d[k + 1] * tx) * (1 - ty) + (d[k + n] * (1 - tx) + d[k + n + 1] * tx) * ty) / RES;
    return depth - rangeLine(x + placedAt(m)[0], y + placedAt(m)[1]);
  };
}

/** A rockfall ([[rockfall]] in world.toml): a wandering heap of fallen rock along a line, too
 *  thick to find a way through. Its core (about `width` across, each side wandering on its
 *  own) is walled by a chain of boulders and blocked behind it; rock thins out for about
 *  ROCKFALL_REACH beyond it (the `rockfall` scatter rule), so it reads as a heap, not a line. */
export interface Rockfall {
  /** Centre line, map metres. */
  points: Pt[];
  /** The core's mean width, metres. */
  width: number;
  /** Ground under it (scree). */
  ground: number;
}

/** How far a rockfall's core keeps back from a road's clear strip (PASS_CLEAR) where the road
 *  runs through it, metres: more than its chain's boulders reach, so they line the cut. */
const ROCKFALL_ROAD_CUT = 1.4;
/** How far past a rockfall's core its rocks thin out to nothing, metres (wandering). */
export const ROCKFALL_REACH = 18;
/** How far past its core a rockfall's scree ground reaches, metres. */
const ROCKFALL_GROUND = 3;
/** How high a rockfall heaps the ground over its core, metres (relief only). */
const ROCKFALL_RISE = 2.6;

/**
 * How far each point is inside a rockfall's core, metres: positive in the core (blocked past
 * BAND_BEHIND, its wall at 0), negative outside (minus the distance to the core). Each side of
 * the line wanders on its own, read at world metres so maps either side of an edge agree.
 * Null when the map has none.
 */
export function rockfallDepth(m: CompiledMap, only?: Rockfall): ((x: number, y: number) => number) | null {
  const falls = only ? [only] : (m.rockfalls ?? []);
  if (!falls.length) return null;
  const [ox, oy] = placedAt(m);
  const n = m.size * RES + 1;
  const far = -1e3;
  const d = new Float32Array(n * n).fill(far);
  for (const f of falls) {
    const near = new Float32Array(n * n).fill(1e6);
    const side = new Int8Array(n * n);
    const reach = f.width + ROCKFALL_REACH + 4;
    for (let s = 0; s + 1 < f.points.length; s++) {
      const a = f.points[s];
      const b = f.points[s + 1];
      eachSample(n, bounds([a, b], reach), (k, x, y) => {
        const { d: dist } = segmentDistance(x, y, a, b);
        if (dist >= near[k]) return;
        near[k] = dist;
        side[k] = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0 ? 1 : -1;
      });
    }
    for (let k = 0; k < n * n; k++) {
      if (near[k] >= 1e6) continue;
      const wx = (k % n) / RES + ox;
      const wy = Math.floor(k / n) / RES + oy;
      // Each side's own slow wander (from a third of the width to three halves of it), and a
      // jostle at a few metres and at one, so the chain's stones zigzag in and out as a heap's
      // foot does rather than lying on a smooth curve.
      const half = (f.width / 2) * (0.35 + 1.3 * fbm(wx / 13, wy / 13, WORLD_SEED + (side[k] > 0 ? 421 : 587), 2)) +
        (fbm(wx / 4.5, wy / 4.5, WORLD_SEED + 641, 1) - 0.5) * 2.4 + (fbm(wx / 1.6, wy / 1.6, WORLD_SEED + 613, 1) - 0.5) * 1.6;
      d[k] = Math.max(d[k], Math.max(0.8, half) - near[k]);
    }
  }
  // A road through a rockfall cuts its core back ROCKFALL_ROAD_CUT past the road's clear strip
  // (PASS_CLEAR), so the chain turns along both faces of the cut and the way through is the
  // road and its verges, walled on each side with rock that can be seen.
  for (const r of m.roads) {
    const cut = r.width / 2 + PASS_CLEAR + ROCKFALL_ROAD_CUT;
    for (let s = 0; s + 1 < r.points.length; s++) {
      const a = r.points[s];
      const b = r.points[s + 1];
      eachSample(n, bounds([a, b], cut + 2), (k, x, y) => {
        if (d[k] <= far) return;
        d[k] = Math.min(d[k], segmentDistance(x, y, a, b).d - cut);
      });
    }
  }
  return (x: number, y: number) => {
    const fx = Math.min(n - 1.001, Math.max(0, x * RES));
    const fy = Math.min(n - 1.001, Math.max(0, y * RES));
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const tx = fx - i;
    const ty = fy - j;
    const k = j * n + i;
    return (d[k] * (1 - tx) + d[k + 1] * tx) * (1 - ty) + (d[k + n] * (1 - tx) + d[k + n + 1] * tx) * ty;
  };
}

/** How thick a rockfall's rocks lie at a point, 0 to 1: 1 at its core's edge, thinning to
 *  nothing about ROCKFALL_REACH out (the reach wandering by world noise). 0 in the core. */
export function rockfallThickness(depth: number, wx: number, wy: number): number {
  if (depth > 0) return 0;
  const reach = ROCKFALL_REACH * (0.6 + 0.8 * fbm(wx / 11, wy / 11, WORLD_SEED + 677, 2));
  const t = 1 + depth / reach;
  return t <= 0 ? 0 : t ** 1.7;
}

/** How deep into a range its wall stands at a world point (world metres, so maps either side
 *  of an edge agree). */
export function rangeLine(x: number, y: number): number {
  // A slow wander, and a jostle at a few metres and at one, so the wall's stones zigzag in
  // and out as a heap's foot does (as a rockfall's chain) rather than lying on a smooth curve.
  return RANGE_REACH + (fbm(x / 9, y / 9, 313, 2) - 0.5) * 2 * RANGE_WANDER +
    (fbm(x / 4.5, y / 4.5, 547, 1) - 0.5) * 2.4 + (fbm(x / 1.6, y / 1.6, 911, 1) - 0.5) * 1.6;
}

/** How thick fallen rock lies on a range's open foot, 0 to 1, as round a rockfall
 *  (rockfallThickness): 1 at the wall, thinning to nothing before the open ground in front
 *  (where depth is minus rangeLine), so the wall is buried in a heap, not a line on bare
 *  scree. `depth` is rangeDepth's; 0 behind the wall. */
export function rangeFootThickness(depth: number, wx: number, wy: number): number {
  if (depth > 0) return 0;
  const reach = rangeLine(wx, wy) * (0.65 + 0.35 * fbm(wx / 11, wy / 11, WORLD_SEED + 677, 2));
  const t = 1 + depth / reach;
  return t <= 0 ? 0 : t ** 1.7;
}

export interface EdgeInfo {
  /** The maps across this edge, each over its stretch of it (metres along the edge): one in a
   *  square grid, two where the maps are laid like bricks (each side then meets two maps, so
   *  no more than three maps ever meet at a point). Empty at the rim of the world. */
  neighbours: Neighbour[];
  /** What fills the border band: "forest", "rocks", "sea", or "none". */
  border: string;
  /** Open stretches along the edge, metres from its start (x or y = 0). */
  gaps: [number, number][];
}

/** A map across an edge, and the stretch of the edge it lies along (metres from its start). */
export interface Neighbour {
  to: string;
  from: number;
  until: number;
}

export interface Door {
  /** Where a body stands to go through, metres, and the direction that walks in. */
  x: number;
  y: number;
  inX: number;
  inY: number;
  /** The map it leads to, and where in that map the body arrives. */
  to: string;
  arrive: Pt;
  /** A world flag (talk.ts) it stays shut without, and what the player is told then. */
  needs?: string;
  shut?: string;
  /** It stays shut while this spawn ("<group>.<index>") lives: a sewer's way down past a boss. */
  slain?: string;
  /** The way into the sewers (sewerrun.ts), or a floor's ways off it: on down, or up the well and out. */
  sewer?: "grate" | "down" | "well";
}

export interface CompiledMap {
  id: string;
  name: string;
  /** An interior: no edges or neighbours; the dark outside its floor blocks movement. */
  interior?: boolean;
  /** An interior's floor outline (the whole square if left out). */
  floor?: Pt[];
  /** Pillars of rock in it (outlines): dark and blocked, as outside the floor. */
  holes?: Pt[][];
  size: number;
  /** World position of the map's (0, 0), metres. */
  origin: Pt;
  seed: number;
  /** Ground material names; a ground or road value is an index into this list. */
  materials: string[];
  /** Ground areas; an impassable one (a mountain range) blocks movement except along roads. */
  areas: { outline: Pt[]; ground: number; impassable?: boolean }[];
  /** The neighbouring maps' impassable outlines that come within RANGE_MARGIN of this map,
   *  in this map's metres: read by rangeDepth only, so a range across an edge is one range. */
  ranges?: Pt[][];
  /** fade: metres over which the road peters out at its start and its end (roadFade). */
  roads: { points: Pt[]; width: number; ground: number; ruts?: boolean; fade?: [number, number] }[];
  /** Rockfalls reaching this map (Rockfall): blocked heaps of rock along a line. */
  rockfalls?: Rockfall[];
  rivers: River[];
  lakes: Lake[];
  swamps: Swamp[];
  /** Walkable deck rectangles (docks and bridges), metres; they cover the water under them. */
  decks: Deck[];
  hills: { center: Pt; radius: Pt; height: number }[];
  edges: Record<Edge, EdgeInfo>;
  /** Asset ids that props refer to by index, a repainted prop's with its paint (landscape.ts,
   *  paintedId). */
  propAssets: string[];
  /** Props, four numbers each: asset index, variant index, x, y (metres). */
  props: number[];
  /** Props with an id (they can change state, or doors refer to them): their index in the
   *  prop list, the id, and a starting state. */
  /** Props with an id: their state, for a signpost what it says, for a chest its tier of treasure. */
  named: { prop: number; id: string; state?: string; sign?: string; loot?: string }[];
  /** Doors that lead somewhere: building doors, cave mouths, and an interior's way out. */
  doors: Door[];
  /** Named spots ([[spot]], and every placed prop with an id): where people's days put them
   *  (schedule.ts). */
  spots: Record<string, Pt>;
  /** The way someone seated on a spot faces (a facing: "sw"), where a spot gives one. */
  faces?: Record<string, string>;
  /** variant: a colour variant of the kind's sheet for the whole group (random per body
   *  when absent). */
  /** person: who this one is, for talking (src/people/). */
  spawns: {
    kind: string; count: number; at: Pt; spread: number; variant?: string; person?: string;
    /** How far each wanders from where it was put (metres; the kind's own if left out). */
    wander?: number;
    /** What each does when it stops (animation events); the kind's own if left out. */
    acts?: string[];
    /** A spot (a burrow placed with an id) they go to ground in out of their hours. */
    den?: string;
    /** Hours this group keeps instead of its kind's (defs.ts, Activity), and whether out of
     *  them it is simply gone (as a wisp is) rather than resting. Monsters only. */
    active?: "day" | "night" | "twilight" | "always";
    vanishes?: boolean;
    /** Monsters: spawns naming the same pack run as one band, such as a chief and its
     *  warriors of other kinds (ai.ts, Pack). */
    pack?: string;
    /** Something settled (talk.ts, People.settled): a quest finished ("open_pass"), or past a step
     *  ("open_pass.troll"), or a world flag. `after`: the group is not there until it is. `until`: once it
     *  is, the group comes no more, so that a road said to be clear stays clear. */
    after?: string;
    until?: string;
  }[];
  /** Ambushes ([[ambush]]): a `sentry` posted at the spot `at`; once it has seen the player
   *  (or been struck), the `foes` come out of the cave mouths `from` (placed structures with a
   *  door point, by id) and fight as one band (living.ts, springAmbush). */
  ambushes?: Ambush[];
  /** Swarms ([[swarm]], and the sewers' own): creatures that come only once the player sets them off. */
  swarms?: Swarm[];
  start: Pt;
  /** The light underground, in place of the hour's: the colour the world is multiplied by near
   *  each point, blended between them by how near the player is. */
  light?: { at: Pt; rgb: [number, number, number] }[];
  /** Things that shine there (glowing caps, a torch, daylight down a well): where, how high up,
   *  how far their light reaches (metres), its colour, and whether it flickers. */
  glows?: Glow[];
  /** A sewer floor made as the game runs (sewers.ts): which, and what was drawn for it. */
  sewer?: SewerFloor;
}

/** A light on a map (CompiledMap.glows). */
export interface Glow {
  at: Pt;
  up: number;
  reach: number;
  rgb: [number, number, number];
  flicker?: boolean;
}

/** What the generator drew for a sewer floor, and its ways (metres). */
export interface SewerFloor {
  seed: number;
  level: number;
  /** Its themes (data/sewers.ts), the main one first, and its shape. */
  themes: string[];
  spaces: string;
  passages: string;
  /** Tries it took; the last resort is the plain layout. */
  tries: number;
  plain: boolean;
  down: Pt;
  well: Pt;
  /** Walking distance from the arrival. */
  toDown: number;
  toWell: number;
  /** The boss's spawn, on every tenth level. */
  boss?: string;
}

/** How far out in front of a cave's door point an ambush's foes come out, metres. */
export const AMBUSH_MOUTH = 1.2;

/** An ambush (CompiledMap.ambushes). */
export interface Ambush {
  id: string;
  sentry: string;
  at: string;
  from: string[];
  foes: { kind: string; count: number }[];
  /** A world flag (talk.ts, People.world): once it is set, the ambush is laid no more. */
  until?: string;
}

/** A swarm (CompiledMap.swarms; swarms.ts): a set number of creatures that come out of the dark, once, when
 *  the player sets them off. */
export interface Swarm {
  id: string;
  /** What sets it off, within `r` metres of `at`: coming "near", going through a "door" there, stepping into the
   *  "water" there, or coming "back" there after going well away. */
  when: "near" | "door" | "water" | "back";
  at: Pt;
  r: number;
  /** Where they come out, in turn. */
  from: Pt[];
  foes: { kind: string; count: number }[];
  /** Seconds between one and the next; all at once if left out. */
  every?: number;
  /** What the player is told as they come. */
  say: string;
  /** Something settled (talk.ts, People.settled): once it is, they come no more. */
  until?: string;
}

/** What every water feature shares: the ground painted along its bank. */
export interface Banked {
  /** Material of the bank (index into materials), or -1 to keep the ground as it is. */
  bank: number;
  /** How far the bank material reaches from the water, metres. */
  bankWidth: number;
  /** What kind of water it is to fish, and so which fish bite (FISH in rpg.ts). */
  fish?: Waters;
  /** Its name, shown when the player starts fishing it ("Millbrook Lake"). */
  name?: string;
  /** Foul or stagnant: painted as a swamp's pools are. */
  foul?: boolean;
  /** Coloured by what is poured in it: the palette ramp it is painted with (ground.json). */
  dye?: string;
}

export interface River extends Banked {
  /** Centre line, smoothed, about a metre apart, in flow order. */
  points: Pt[];
  widths: number[];
  /** Depth on the centre line, metres. */
  depth: number;
  /** Current, metres per second. */
  flow: number;
}

export interface Lake extends Banked {
  outline: Pt[];
  /** Depth in the middle, metres. */
  depth: number;
}

export interface Swamp extends Banked {
  outline: Pt[];
  /** Share of the swamp under standing water, 0 to 1. */
  share: number;
  /** Dry, grassy clearings inside the swamp: no pools, no mud. */
  islands?: Pt[][];
}

/** A walkable deck: its bounding box, and for a bridge at an angle its centre line from
 *  (ax, ay) to (bx, by) and half its walkable width (a dock is just its box). */
export interface Deck {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  ax?: number;
  ay?: number;
  bx?: number;
  by?: number;
  half?: number;
}

/** How far a point is outside a deck, metres (0 or less: on it). */
export function deckDistance(d: Deck, x: number, y: number): number {
  if (d.half === undefined) return Math.max(d.x0 - x, x - d.x1, d.y0 - y, y - d.y1);
  const dx = d.bx! - d.ax!, dy = d.by! - d.ay!;
  const len = Math.hypot(dx, dy) || 1;
  const t = ((x - d.ax!) * dx + (y - d.ay!) * dy) / len;
  const s = Math.abs(((x - d.ax!) * dy - (y - d.ay!) * dx) / len);
  return Math.max(-t, t - len, s - d.half);
}

export interface Fields {
  n: number;
  water: Float32Array;
  depth: Float32Array;
  flowX: Float32Array;
  flowY: Float32Array;
  waterId: Uint8Array;
  ground: Uint8Array;
  road: Uint8Array;
  rut: Uint8Array;
  relief: Float32Array;
  blocked: Uint8Array;
}

// ------------------------------------------------------------------ geometry

/** Catmull-Rom smoothing: a polyline through the points, about `step` metres apart. Extra
 *  values per point (widths) are interpolated along with it. */
export function smooth(points: Pt[], step = 1, values?: number[]): { points: Pt[]; values: number[] } {
  if (points.length < 3) return { points: points.slice(), values: values ? values.slice() : [] };
  const outP: Pt[] = [];
  const outV: number[] = [];
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const steps = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a: number, b: number, d: number, e: number) =>
        0.5 * (2 * b + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (-a + 3 * b - 3 * d + e) * t3);
      outP.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
      if (values) outV.push(values[i] + (values[i + 1] - values[i]) * t);
    }
  }
  outP.push(points[points.length - 1]);
  if (values) outV.push(values[values.length - 1]);
  return { points: outP, values: outV };
}

/** A closed outline smoothed the same way, about `step` metres apart, then pushed in and out
 *  along its normals by up to `jitter` metres of smooth noise, so a shore is not a polygon.
 *  The noise is read at world metres (the map at `origin`), so a shore drawn the same in two
 *  maps either side of an edge is pushed the same in both. */
export function smoothClosed(points: Pt[], step: number, jitter: number, origin: Pt): Pt[] {
  const n = points.length;
  if (n < 3) return points.slice();
  const ring = [points[n - 1], ...points, points[0], points[1]];
  const out: Pt[] = [];
  for (let i = 1; i <= n; i++) {
    const part = smooth([ring[i - 1], ring[i], ring[i + 1], ring[i + 2]], step).points;
    // The middle stretch, ring[i] to ring[i + 1], without its last point (the next starts there).
    const start = part.findIndex((p) => p[0] === ring[i][0] && p[1] === ring[i][1]);
    const end = part.findIndex((p, k) => k > start && p[0] === ring[i + 1][0] && p[1] === ring[i + 1][1]);
    out.push(...part.slice(Math.max(0, start), end < 0 ? undefined : end));
  }
  if (jitter <= 0) return out;
  // The same push outward whichever way the outline runs, so a shore drawn either way round
  // in two maps is pushed alike.
  let area = 0;
  for (let i = 0; i < out.length; i++) {
    const a = out[i];
    const b = out[(i + 1) % out.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const turn = area < 0 ? -1 : 1;
  return out.map((p, i) => {
    const a = out[(i + out.length - 1) % out.length];
    const b = out[(i + 1) % out.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const push = turn * (fbm((p[0] + origin[0]) / 6, (p[1] + origin[1]) / 6, WORLD_SEED + 40, 2) - 0.5) * 2 * jitter;
    return [p[0] + ((b[1] - a[1]) / len) * push, p[1] - ((b[0] - a[0]) / len) * push] as Pt;
  });
}

/** Distance from p to segment ab, and how far along it (0..1) the nearest point lies. */
export function segmentDistance(px: number, py: number, a: Pt, b: Pt): { d: number; t: number } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - a[0]) * dx + (py - a[1]) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t)), t };
}

export function insidePolygon(x: number, y: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * insidePolygon for many points, row by row: the polygon's crossings of a row (constant y) are
 * found and sorted once, and each point along it is then a step through them. Gives exactly
 * insidePolygon's answer (the same crossing arithmetic), at rows x edges instead of points x
 * edges. Fastest when points come along a row with x increasing, as eachSample visits them;
 * any order still answers correctly.
 */
export class PolygonScan {
  private readonly xs: number[] = [];
  private y = NaN;
  private lastX = -Infinity;
  /** Crossings at or left of lastX. */
  private passed = 0;

  constructor(private readonly poly: Pt[]) {}

  inside(x: number, y: number): boolean {
    if (y !== this.y) this.row(y);
    if (x < this.lastX) this.passed = 0;
    this.lastX = x;
    const xs = this.xs;
    while (this.passed < xs.length && xs[this.passed] <= x) this.passed++;
    // insidePolygon flips once for every crossing right of x (x < crossing).
    return ((xs.length - this.passed) & 1) === 1;
  }

  private row(y: number): void {
    const poly = this.poly;
    const xs = this.xs;
    xs.length = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > y !== yj > y) xs.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
    }
    xs.sort((a, b) => a - b);
    this.y = y;
    this.lastX = -Infinity;
    this.passed = 0;
  }
}

function bounds(points: Pt[], pad: number) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

/** Visit the field samples inside a box (metres), clipped to the field. */
function eachSample(n: number, box: ReturnType<typeof bounds>, visit: (k: number, x: number, y: number) => void) {
  const i0 = Math.max(0, Math.floor(box.x0 * RES));
  const j0 = Math.max(0, Math.floor(box.y0 * RES));
  const i1 = Math.min(n - 1, Math.ceil(box.x1 * RES));
  const j1 = Math.min(n - 1, Math.ceil(box.y1 * RES));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) visit(j * n + i, i / RES, j / RES);
  }
}

// -------------------------------------------------------------------- fields

/** A path that peters out (a road's `fade`): how worn it still is at a point `along` metres down its
 *  `length`, 1 where it is whole and 0 at a faded end. */
function roadFade(fade: [number, number], along: number, length: number): number {
  const [a, b] = fade;
  return Math.max(0, Math.min(1, a > 0 ? along / a : 1, b > 0 ? (length - along) / b : 1));
}

export function buildFields(m: CompiledMap): Fields {
  const n = m.size * RES + 1;
  const count = n * n;
  const ground = new Uint8Array(count);
  const road = new Uint8Array(count).fill(NO_ROAD);
  const rut = new Uint8Array(count).fill(255);
  const relief = new Float32Array(count);
  const blocked = new Uint8Array(count);

  const w = buildWater(m, n);
  const water = w.water;
  // Ground areas, later ones on top; then roads on top of everything.
  for (const area of m.areas) {
    const scan = new PolygonScan(area.outline);
    eachSample(n, bounds(area.outline, 0), (k, x, y) => {
      if (scan.inside(x, y)) ground[k] = area.ground;
    });
  }
  // A rockfall's scree, over its core and a little past it (the edge broken up by noise).
  const falls = (m.rockfalls ?? []).map((f) => ({ f, depth: rockfallDepth(m, f)! }));
  for (const { f, depth } of falls) {
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = i / RES;
        const y = j / RES;
        const dep = depth(x, y);
        if (dep < -ROCKFALL_GROUND * 1.6) continue;
        const [fx, fy] = placedAt(m);
        const pad = ROCKFALL_GROUND * (0.4 + 1.2 * fbm((x + fx) / 4, (y + fy) / 4, WORLD_SEED + 701, 2));
        if (dep > -pad) ground[j * n + i] = f.ground;
      }
    }
  }
  // Ruts follow a smooth union of every rutted road's centre line, so where two roads meet
  // the tracks curve round the corner as carts turn, instead of crossing.
  const rutDist = new Map<number, { d: number; track: number }>();
  const RUT_JOIN = 1.6;
  for (const r of m.roads) {
    // Distance to the road's whole centre line (the nearest of its segments), so the ruts
    // follow it smoothly: a single segment's distance rings round its ends.
    // Distances measured past the road's two ends are rounded caps: ruts stop there rather
    // than curling round the end.
    const centre = new Map<number, { d: number; cap: boolean }>();
    const last = r.points.length - 2;
    const lengths = r.points.slice(1).map((p, i) => Math.hypot(p[0] - r.points[i][0], p[1] - r.points[i][1]));
    const length = lengths.reduce((sum, l) => sum + l, 0);
    let before = 0;
    for (let s = 0; s <= last; s++) {
      const a = r.points[s];
      const b = r.points[s + 1];
      const from = before;
      before += lengths[s];
      eachSample(n, bounds([a, b], r.width / 2), (k, x, y) => {
        const { d, t } = segmentDistance(x, y, a, b);
        if (d >= r.width / 2) return;
        // Toward a faded end it narrows, and grass takes it back in patches (world noise).
        if (r.fade) {
          const worn = roadFade(r.fade, from + lengths[s] * t, length);
          if (worn < 1) {
            const [wx, wy] = placedAt(m);
            if (d >= (r.width / 2) * (0.5 + 0.5 * worn) || fbm((x + wx) / 2.2, (y + wy) / 2.2, WORLD_SEED + 811, 2) > 0.25 + 0.6 * worn) return;
          }
        }
        road[k] = r.ground;
        const cap = (s === 0 && t <= 0) || (s === last && t >= 1);
        if (d < (centre.get(k)?.d ?? Infinity)) centre.set(k, { d, cap });
      });
    }
    if (!r.ruts) continue;
    // Two wheel ruts, a cart's track apart, either side of the centre line.
    const track = Math.min(0.7, r.width * 0.23);
    for (const [k, { d, cap }] of centre) {
      if (cap) continue;
      const old = rutDist.get(k);
      if (!old) {
        rutDist.set(k, { d, track });
        continue;
      }
      const h = Math.max(RUT_JOIN - Math.abs(old.d - d), 0) / RUT_JOIN;
      rutDist.set(k, { d: Math.min(old.d, d) - (h * h * RUT_JOIN) / 4, track: d < old.d ? track : old.track });
    }
  }
  for (const [k, { d, track }] of rutDist) rut[k] = Math.round(Math.min(255, Math.abs(d - track) * 100));

  // Relief: gentle rolling ground everywhere (world noise, so it runs on over the edges),
  // plus the map's hills.
  const [ox, oy] = placedAt(m);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) relief[j * n + i] = fbm((i / RES + ox) / 18, (j / RES + oy) / 18, WORLD_SEED + 5) * 3;
  }
  for (const h of m.hills) {
    const reach: Pt[] = [
      [h.center[0] - h.radius[0], h.center[1] - h.radius[1]],
      [h.center[0] + h.radius[0], h.center[1] + h.radius[1]],
    ];
    eachSample(n, bounds(reach, 0), (k, x, y) => {
      const r = Math.hypot((x - h.center[0]) / h.radius[0], (y - h.center[1]) / h.radius[1]);
      if (r < 1) relief[k] += h.height * (0.5 + 0.5 * Math.cos(Math.PI * r));
    });
  }
  // A rockfall heaps the ground a little over its core.
  for (const { depth } of falls) {
    for (let k = 0; k < count; k++) {
      const dep = depth((k % n) / RES, Math.floor(k / n) / RES);
      if (dep <= -6) continue;
      const t = Math.min(1, (dep + 6) / 9);
      relief[k] += ROCKFALL_RISE * t * t * (3 - 2 * t);
    }
  }

  // An interior: everything outside its floor is blocked, and so are the pillars of rock in it.
  // Water stops there too (a sewer's channel runs into the wall): there is none in the dark.
  if (m.interior && m.floor) {
    const scan = new PolygonScan(m.floor);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) if (!scan.inside(i / RES, j / RES)) blocked[j * n + i] = 1;
    }
    for (const hole of m.holes ?? []) {
      const rock = new PolygonScan(hole);
      eachSample(n, bounds(hole, 0), (k, x, y) => {
        if (rock.inside(x, y)) blocked[k] = 1;
      });
    }
    for (let k = 0; k < count; k++) if (blocked[k]) w.depth[k] = 0;
  }

  // Impassable areas (mountain ranges): blocked behind the wall at their foot (rangeDepth),
  // but for a strip along every road through them, which is the pass.
  // Rockfalls the same way: blocked a little behind the wall round their core.
  const behind = rangeDepth(m);
  if (behind) {
    for (const area of m.areas) {
      if (!area.impassable) continue;
      const scan = new PolygonScan(area.outline);
      eachSample(n, bounds(area.outline, 0), (k, x, y) => {
        if (!blocked[k] && scan.inside(x, y) && behind(x, y) > BAND_BEHIND) blocked[k] = MASSIF;
      });
    }
  }
  for (const { depth } of falls) {
    for (let k = 0; k < count; k++) {
      if (!blocked[k] && depth((k % n) / RES, Math.floor(k / n) / RES) > BAND_BEHIND) blocked[k] = MASSIF;
    }
  }
  if (behind || falls.length) {
    for (const r of m.roads) {
      for (let s = 0; s < r.points.length - 1; s++) {
        const a = r.points[s];
        const b = r.points[s + 1];
        const reach = r.width / 2 + PASS_CLEAR;
        eachSample(n, bounds([a, b], reach), (k, x, y) => {
          if (blocked[k] === MASSIF && segmentDistance(x, y, a, b).d < reach) blocked[k] = 0;
        });
      }
    }
  }

  // The border band along closed parts of each edge, behind its wall's wandering line.
  for (const edge of EDGES) {
    const info = m.edges[edge];
    const kind = BORDER_KINDS.indexOf(info.border as (typeof BORDER_KINDS)[number]);
    if (kind < 0) continue;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const { inward, along } = edgeCoords(edge, i / RES, j / RES, m.size);
        if (inward >= BAND + BAND_WANDER) continue;
        if (inward >= bandLine(edge, along, placedAt(m)) - BAND_BEHIND) continue;
        if (info.gaps.some(([a, b]) => along >= a - BAND_BEHIND && along <= b + BAND_BEHIND)) continue;
        if (!blocked[j * n + i]) blocked[j * n + i] = 1 + kind;
      }
    }
  }
  return { n, water, depth: w.depth, flowX: w.flowX, flowY: w.flowY, waterId: w.waterId, ground, road, rut, relief, blocked };
}

/**
 * The water fields. Each feature is measured on its own first (its "own" distance), then
 * joined to everything before it with a smooth minimum. A stamp per sample marks which
 * feature its own distance belongs to, so only the samples near a feature are visited.
 */
function buildWater(m: CompiledMap, n: number) {
  const count = n * n;
  const [ox, oy] = placedAt(m);
  const water = new Float32Array(count).fill(WATER_REACH);
  const depth = new Float32Array(count);
  const flowX = new Float32Array(count);
  const flowY = new Float32Array(count);
  const waterId = new Uint8Array(count).fill(NO_WATER);
  const own = new Float32Array(count);
  const prior = new Float32Array(count);
  const stamp = new Uint8Array(count).fill(NO_WATER);
  const join = (a: number, b: number) => {
    const h = Math.max(JOIN - Math.abs(a - b), 0) / JOIN;
    return Math.min(a, b) - (h * h * JOIN) / 4;
  };
  /** Starts feature f's own distance at a sample, if it has not been visited for f yet. */
  const touch = (k: number, f: number) => {
    if (stamp[k] === f) return;
    stamp[k] = f;
    prior[k] = water[k];
    own[k] = WATER_REACH;
  };
  let f = 0;

  for (const river of m.rivers) {
    for (let s = 0; s < river.points.length - 1; s++) {
      const a = river.points[s];
      const b = river.points[s + 1];
      const wa = river.widths[s];
      const wb = river.widths[s + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const fx = ((b[0] - a[0]) / len) * river.flow;
      const fy = ((b[1] - a[1]) / len) * river.flow;
      eachSample(n, bounds([a, b], Math.max(wa, wb) / 2 + WATER_REACH), (k, x, y) => {
        const { d, t } = segmentDistance(x, y, a, b);
        const half = (wa + (wb - wa) * t) / 2;
        const signed = d - half;
        touch(k, f);
        if (signed >= own[k]) return;
        own[k] = signed;
        water[k] = join(prior[k], signed);
        if (signed < prior[k]) {
          waterId[k] = f;
          flowX[k] = fx;
          flowY[k] = fy;
        }
        if (signed < 0) depth[k] = Math.max(depth[k], river.depth * Math.pow(Math.min(1, -signed / half), 0.6));
      });
    }
    f++;
  }

  // Lakes: the distance to the shore from its edges, then the sign from an inside test.
  for (const lake of m.lakes) {
    const ring = [...lake.outline, lake.outline[0]];
    for (let s = 0; s < ring.length - 1; s++) {
      eachSample(n, bounds([ring[s], ring[s + 1]], WATER_REACH), (k, x, y) => {
        touch(k, f);
        own[k] = Math.min(own[k], segmentDistance(x, y, ring[s], ring[s + 1]).d);
      });
    }
    const scan = new PolygonScan(lake.outline);
    eachSample(n, bounds(lake.outline, WATER_REACH), (k, x, y) => {
      touch(k, f);
      const signed = scan.inside(x, y) ? -own[k] : own[k];
      water[k] = join(prior[k], signed);
      if (signed < prior[k]) {
        waterId[k] = f;
        flowX[k] = 0;
        flowY[k] = 0;
      }
      if (signed < 0) depth[k] = Math.max(depth[k], Math.min(lake.depth, -signed * LAKE_SLOPE));
    });
    f++;
  }

  // Swamps: pools where noise dips below a level set by the share of water, kept a little in
  // from the swamp's outline. Pools are always shallow.
  for (const swamp of m.swamps) {
    const islands = swamp.islands ?? [];
    // The swamp's edge is its outline and the shores of its islands: pools keep back from both.
    for (const outline of [swamp.outline, ...islands]) {
      const ring = [...outline, outline[0]];
      for (let s = 0; s < ring.length - 1; s++) {
        eachSample(n, bounds([ring[s], ring[s + 1]], WATER_REACH), (k, x, y) => {
          touch(k, f);
          own[k] = Math.min(own[k], segmentDistance(x, y, ring[s], ring[s + 1]).d);
        });
      }
    }
    const level = 0.5 + (swamp.share - 0.5) * 0.28;
    const scan = new PolygonScan(swamp.outline);
    const islandScans = islands.map((i) => new PolygonScan(i));
    eachSample(n, bounds(swamp.outline, 0), (k, x, y) => {
      if (!scan.inside(x, y)) return;
      if (islandScans.some((i) => i.inside(x, y))) return;
      touch(k, f);
      const edge = own[k];
      const signed = Math.max((fbm((x + ox) / 7, (y + oy) / 7, WORLD_SEED + 31, 3) - level) * 16, 2.5 - edge);
      if (signed >= prior[k]) return;
      water[k] = signed;
      waterId[k] = f;
      flowX[k] = 0;
      flowY[k] = 0;
      if (signed < 0) depth[k] = Math.max(depth[k], Math.min(SWAMP_DEPTH, -signed * 0.12));
    });
    f++;
  }
  for (let k = 0; k < count; k++) water[k] = Math.max(-WATER_REACH, Math.min(WATER_REACH, water[k]));
  return { water, depth, flowX, flowY, waterId };
}

/** The water features in waterId order (rivers, lakes, swamps). */
export function waterFeatures(m: CompiledMap): Banked[] {
  return [...m.rivers, ...m.lakes, ...m.swamps];
}

/** Distance in from an edge, and position along it (from its x or y = 0 end). */
export function edgeCoords(edge: Edge, x: number, y: number, size: number): { inward: number; along: number } {
  switch (edge) {
    case "nw":
      return { inward: x, along: y };
    case "se":
      return { inward: size - x, along: y };
    case "ne":
      return { inward: y, along: x };
    case "sw":
      return { inward: size - y, along: x };
  }
}

export /** A point given as distance in from an edge and position along it. */
function fromEdge(edge: Edge, inward: number, along: number, size: number): Pt {
  switch (edge) {
    case "nw":
      return [inward, along];
    case "se":
      return [size - inward, along];
    case "ne":
      return [along, inward];
    case "sw":
      return [along, size - inward];
  }
}

/** Bilinear sample of a field at a world position (metres). */
export function sample(values: Float32Array, n: number, x: number, y: number): number {
  const fx = Math.min(Math.max(x * RES, 0), n - 1.001);
  const fy = Math.min(Math.max(y * RES, 0), n - 1.001);
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const tx = fx - i;
  const ty = fy - j;
  const a = values[j * n + i];
  const b = values[j * n + i + 1];
  const c = values[(j + 1) * n + i];
  const d = values[(j + 1) * n + i + 1];
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/** Nearest sample of an integer field. */
export function nearest(values: Uint8Array, n: number, x: number, y: number): number {
  const i = Math.min(n - 1, Math.max(0, Math.round(x * RES)));
  const j = Math.min(n - 1, Math.max(0, Math.round(y * RES)));
  return values[j * n + i];
}
