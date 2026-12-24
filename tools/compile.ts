// The map compiler, run in a headless browser page by tools/maps.mjs (npm run maps). It uses
// the game's own code, so previews look exactly like the game.
//
// For each map in maps/: joins it to its neighbours in the world file (every stretch of edge
// shared with one is open; road crossings are recorded as people's ways between maps), fills
// sea borders with water, lays docks, bridges and fences,
// places structures, builds the fields, runs the scatter rules (with edge rules along the
// water) only for what it is asked to grow (what grew before is pinned: maps/plants/, tools/plants.ts),
// checks everything, and renders previews. Interiors (interior = true) are maps
// outside the world: a floor, walls along its far sides, and doors. When every map is
// compiled, doors are linked: a building's door arrives at its interior's start, and an
// interior's way out arrives just outside the building's door. Returns the files for
// maps.mjs to write.

import { DEFS } from "../src/data/creatures";
import { ITEMS, WATERS, type Waters } from "../src/rpg";
import { CHEST_CONTENTS, CHEST_LOOT } from "../src/data/chests";
import { chestHolds, tierItems } from "../src/treasure";
import { bossOf, foesAt, isBossLevel, sewerAssets, sewerLife, themeOf, tierOf } from "../src/sewers";
import { FIXED, THEMES } from "../src/data/sewers";
import { FISH } from "../src/data/fish";
import { WOOD } from "../src/data/plants";
import { PEOPLE, checkPeople } from "../src/people";
import { checkPlants } from "../src/forage";
import { PLANTS } from "../src/data/plants";
import { checkRecipes, isIngredient, teachRecipe } from "../src/recipes";
import { checkAttributes } from "../src/attributes";
import { DISHES } from "../src/data/dishes";
import { POTION_BASES } from "../src/data/potions";
import { WRITTEN_RECIPES } from "../src/potions";
import type { Effect } from "../src/talk";
import { QUESTS } from "../src/data/quests";
import { type WorldIndex, checkDays, checkInns, keepsDays } from "../src/schedule";
import { census, checkBuildings } from "./census";
import { checkRocks } from "./rocks";
import { checkSmelting } from "../src/smelt";
import { checkForms } from "../src/making";
import { FIXTURE_ITEMS } from "../src/data/fixtures";
import { checkQuestDeaths, checkQuestPlaces } from "../src/questmarks";
import { type Vec2, worldToScreen } from "../src/iso";
import { assetOf, baseVariants, type Paint, paintedId, loadLandscape, type Landscape, pictureOf } from "../src/landscape";
import { GameMap, fbm, mulberry32, valueNoise } from "../src/map";
import { SEWERS } from "../src/data/sewers";
import { layWalls } from "../src/walls";
import {
  BAND,
  BAND_BEHIND,
  BORDER_KINDS,
  MASSIF,
  PASS_CLEAR,
  type CompiledMap,
  type Deck,
  type Door,
  type Lake,
  type Neighbour,
  type River,
  type Rockfall,
  type Swamp,
  EDGES,
  type Edge,
  type EdgeInfo,
  AMBUSH_MOUTH,
  GROUND_SWATCHES,
  type Pt,
  bandLine,
  buildFields,
  edgeCoords,
  fromEdge,
  insidePolygon,
  nearest,
  PolygonScan,
  rangeDepth,
  rangeFootThickness,
  RANGE_MARGIN,
  rockfallDepth,
  rockfallThickness,
  ROCKFALL_REACH,
  segmentDistance,
  smooth,
  smoothClosed,
  WORLD_SEED,
  placedAt,
  worldAlong,
} from "../src/mapdata";
import { type Prop, type WorldBox, collisionShape, doorPoints, footprintBox, placeProps, propDepth, setState } from "../src/props";
import { EDGE_REACH, type Placed, type ScatterRules, inTheWay, resolveRules, scatter } from "../src/scatter";
import { Terrain } from "../src/terrain";
import { readPlants, writePlants } from "./plants";
import { type SeamMap, checkSeams, seamPreview, seamsOf } from "./seams";
import { type RouteMap, tradeRoutesFile } from "./routes";
import { checkWork, loadPaces, partAt, partsOf, workData, worksOn } from "./work";

interface RoadSrc {
  points: Pt[];
  width: number;
  ground?: string;
  /** Wheel ruts (default: on for dirt roads). */
  ruts?: boolean;
  /** Metres over which it peters out at its [start, end], in a path that goes nowhere now. */
  fade?: [number, number];
  /** A milestone at the roadside every this many metres along the road. */
  milestones?: number;
}
interface Banks {
  /** What kind of water it is to fish (rpg.ts WATERS); a default from what it is. */
  fish?: string;
  /** Its name, shown when the player fishes it. */
  name?: string;
  /** Ground along the bank, or "none". */
  bank?: string;
  bank_width?: number;
  /** Edge scatter rule for the banks, or "none". */
  scatter?: string;
  /** As an area's. */
  feature?: string;
}
interface RiverSrc extends Banks {
  points: Pt[];
  width: number | number[];
  /** How far, metres, the river wanders either side of its points (default from its width;
   *  0 for none). Natural water never runs straight. */
  meander?: number;
  depth?: number;
  fordable?: boolean;
  flow?: number;
  /** As a lake's. */
  foul?: boolean;
}
interface LakeSrc extends Banks {
  outline: Pt[];
  depth?: number;
  /** Foul or stagnant: painted as a swamp's pools are (a sewer, a flooded mine). */
  foul?: boolean;
  /** How far, metres, noise pushes the shore in and out of the outline (default 1.2). */
  edge_jitter?: number;
}
interface SwampSrc {
  outline: Pt[];
  /** Dry, grassy clearings inside the swamp (outlines): no pools, grass ground, clearing scatter. */
  islands?: Pt[][];
  fish?: string;
  name?: string;
  water?: number;
  ground?: string;
  scatter?: string;
  /** As an area's. */
  feature?: string;
}
/** A dock (from one point to another along x or y) or a bridge (at any angle, turned to the
 *  nearest BRIDGE_STEP degrees about its middle). */
interface DeckSrc {
  from: Pt;
  to: Pt;
  /** A bridge's make: "wood" (planks and railings, the default) or "stone" (flags and parapets). */
  kind?: string;
  /** The name of the river it spans, where others run close by: those keep their bends. */
  over?: string;
}
/** A bridge as laid: its ends after turning, and its make. */
interface BridgeLine {
  from: Pt;
  to: Pt;
  over?: string;
  kind: "wood" | "stone";
}
/** A rockfall (mapdata.ts, Rockfall): a heap of rock nobody finds a way through, along a
 *  wandering line; width is its blocked core's mean width (DEFAULT_ROCKFALL_WIDTH). */
interface RockfallSrc {
  points: Pt[];
  width?: number;
}
interface MapSrc {
  name: string;
  size: number;
  seed: number;
  default_ground?: string;
  scatter?: string;
  start?: Pt;
  /** border: what lies along the edge where no map is across it (the whole of every stretch
   *  that meets another map is open). */
  edges?: Partial<Record<Edge, { border?: string }>>;
  /** impassable: a mountain range; bodies cannot cross it except along roads (its passes). */
  /** feature: what sets this piece of ground apart (an aspen copse, a stony patch), for `--features` to grow;
   *  over: laid over the swamps too, whose pools keep off it (areas otherwise lie under them). */
  area?: { outline: Pt[]; ground?: string; scatter?: string; impassable?: boolean; feature?: string; over?: boolean }[];
  road?: RoadSrc[];
  rockfall?: RockfallSrc[];
  river?: RiverSrc[];
  lake?: LakeSrc[];
  swamp?: SwampSrc[];
  bridge?: DeckSrc[];
  dock?: DeckSrc[];
  hill?: { center: Pt; radius: Pt | number; height: number }[];
  /** An interior: a floor and walls, outside the world. */
  interior?: boolean;
  /** One of the player's rooms made larger: the map it takes the place of (src/company/works.ts). */
  larger?: string;
  /** An interior's floor material and outline (the whole square if left out). */
  floor?: string;
  outline?: Pt[];
  /** Pillars of rock in an interior's floor: the dark, as outside its outline. */
  hole?: { outline: Pt[] }[];
  /** The wall section asset laid along an interior's far sides. */
  walls?: string;
  /** Their colours, as a place's paint. */
  wall_paint?: Paint;
  /** An interior's ways out: a point on its edge, the map it leads to, and the place there
   *  (a building) whose door it comes out of. Between two interiors (a stair up to the
   *  chambers), leave out `place`: each side's door arrives at the other's. */
  /** needs: a world flag the door stays shut without; shut: what the player is told. */
  door?: { at: Pt; to: string; place?: string; needs?: string; shut?: string }[];
  fence?: { from: Pt; to: Pt }[];
  place?: PlaceSrc[];
  remove?: { at: Pt; radius: number }[];
  /** A ring of rocks round a patch of bare earth (withRings): its name (a spot, the middle), and the
   *  spot's label. One the waystones know is in data/waystones.ts. */
  ring?: { name: string; at: Pt; label?: string }[];
  /** person: who this is, for talking (src/people/); one body only. wander: how far each
   *  strays from where it was put (0: stays put, as behind a bar); acts: what each does
   *  when it stops (["talk"] for folk gathered over their ale). */
  spawn?: { kind: string; count?: number; at: Pt; spread?: number; variant?: string; person?: string; wander?: number; acts?: string[]; den?: string; pack?: string; active?: string; vanishes?: boolean; after?: string; until?: string }[];
  view?: { name: string; at: Pt }[];
  /** Named spots people's days refer to ("vale_03/forge", src/people/): where they work,
   *  sit or stand. A placed prop with an `id` is a spot too (a bed to sleep in). */
  spot?: { name: string; at: Pt; face?: string; label?: string }[];
  /** A swarm (mapdata.ts, Swarm), in an interior. */
  swarm?: { id: string; when: string; at: Pt; r?: number; from: Pt[]; foes: { kind: string; count?: number }[]; every?: number; say: string; until?: string }[];
  /** An ambush (mapdata.ts, Ambush): a sentry at a spot, and foes from cave mouths. */
  ambush?: { id: string; sentry: string; at: string; from: string[]; foes: { kind: string; count?: number }[]; until?: string }[];
}
/** A placed prop or structure. Structures: `at` is the footprint's north corner (smallest x
 *  and y; for one facing s, the north corner of the box around its turned footprint) and
 *  `facing` turns the front se, sw or straight s. Other props: `at` is the ground point and
 *  `yaw` picks the rendered turn. `id` names it for states and doors. */
interface PlaceSrc {
  asset: string;
  at: Pt;
  variant?: number;
  id?: string;
  facing?: "se" | "sw" | "s";
  yaw?: number;
  /** Colours of a piece of furniture (interior and furnishings atlases): role to palette
   *  material, as { wood = "wood_pine", cloth = "cloth_woad" }. */
  paint?: Paint;
  state?: string;
  /** For a structure with a door: the map its door leads to (an interior), and the world flag
   *  it stays locked without (needs), with what the player is told then (shut). */
  /** place: the placed door there it comes out of, by id (a ladder's foot, a grate in a street);
   *  left out, the one that leads back here, or a building's room's `start`. */
  door?: { to: string; place?: string; needs?: string; shut?: string };
  /** A chest's treasure by tier (CHEST_LOOT in data/chests.ts), after its CHEST_CONTENTS. */
  loot?: string;
  /** What a signpost says when clicked: the ways it points (needs an id). */
  sign?: string;
}
interface WorldSrc {
  start: { map: string };
  maps: Record<string, { origin: Pt }>;
  road?: RoadSrc[];
  rockfall?: RockfallSrc[];
  river?: RiverSrc[];
  bridge?: DeckSrc[];
  /** Names shown on the overworld map: towns and a few great features. */
  /** kind "water" names a river or lake (blue); `angle` (screen degrees) runs it along a river. */
  label?: { name: string; at: Pt; kind?: "town" | "feature" | "water"; angle?: number }[];
}
interface Input {
  world: WorldSrc;
  scatter: { rules: ScatterRules };
  maps: Record<string, MapSrc>;
  /** Each outdoor map's pinned plants (maps/plants/<id>.txt, as text). */
  plants: Record<string, string>;
  /** Grow these again (assets by id or name, or "all") and pin them anew, everything else staying;
   *  near: only inside this circle [x, y, radius]; seed: another draw; features: only in and about the
   *  areas, waters and swamps with these `feature` names ("all": every one). */
  grow?: { assets: string[]; near?: [number, number, number]; seed?: number; features?: string[] };
  /** Drop the pinned plants that now stand on a road, in a building or in water. */
  clear?: boolean;
}
interface OutFile {
  path: string;
  text?: string;
  png?: string;
}

/** Spawn kinds: every character in data/creatures.ts but the player. */
const KINDS = Object.keys(DEFS).filter((k) => k !== "explorer");
const BORDERS = ["forest", "rocks", "mountains", "sea", "none"];
const FENCE = "prp_026";
const MILESTONE = "prp_031";
const PREVIEW_STEP = 6;
/** The waterfront kit (sprite_generator landscape.toml): one metre each, 3 m wide decks. Docks
 *  use these two (at yaws 0 and 90); bridges have their own, every BRIDGE_STEP degrees. */
const DECK = "prp_011";
const PILING = "prp_013";
const BRIDGE_KIT = {
  wood: { deck: "prp_149", side: "prp_150", sideIn: 0.1, inset: 0.35 },
  stone: { deck: "prp_151", side: "prp_152", sideIn: 0.16, inset: 0.4, pier: "prp_153" },
} as const;
const BRIDGE_KINDS = Object.keys(BRIDGE_KIT);
const BRIDGE_STEP = 15;
/** Metres of straight road a bridge takes before and after it (the road is routed through it). */
const BRIDGE_APPROACH = 3;
const DECK_WIDTH = 3;
/** Water defaults: a river this narrow or narrower can be forded unless it says otherwise. */
const FORD_WIDTH = 2;
const RIVER_FLOW = 0.7;
const OVERWORLD_STEP = 12;

const shift = (points: Pt[], o: Pt): Pt[] => points.map(([x, y]) => [x - o[0], y - o[1]]);

/** A bridge turned about its middle to the nearest BRIDGE_STEP degrees, so its pieces (drawn at
 *  those yaws) line up along it. */
function bridgeLine(d: DeckSrc): BridgeLine {
  const cx = (d.from[0] + d.to[0]) / 2, cy = (d.from[1] + d.to[1]) / 2;
  const len = Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1]);
  const a = (Math.round(Math.atan2(d.to[1] - d.from[1], d.to[0] - d.from[0]) * 180 / Math.PI / BRIDGE_STEP) * BRIDGE_STEP * Math.PI) / 180;
  const ux = Math.cos(a) * len / 2, uy = Math.sin(a) * len / 2;
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { from: [r(cx - ux), r(cy - uy)], to: [r(cx + ux), r(cy + uy)], kind: d.kind === "stone" ? "stone" : "wood", ...(d.over ? { over: d.over } : {}) };
}

/**
 * Routes a road straight over each bridge it crosses (one whose middle it passes within 4 m
 * of): the stretch near the bridge is replaced by a straight run along it, BRIDGE_APPROACH
 * metres either side, so the road meets the deck square at both ends.
 */
function throughBridges(points: Pt[], bridges: BridgeLine[]): Pt[] {
  let pts = points;
  for (const b of bridges) {
    const along = [0];
    for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const place = (p: Pt) => {
      let best = { d: Infinity, s: 0 };
      for (let i = 1; i < pts.length; i++) {
        const { d, t } = segmentDistance(p[0], p[1], pts[i - 1], pts[i]);
        if (d < best.d) best = { d, s: along[i - 1] + t * (along[i] - along[i - 1]) };
      }
      return best;
    };
    const mid: Pt = [(b.from[0] + b.to[0]) / 2, (b.from[1] + b.to[1]) / 2];
    if (pts.length < 2 || place(mid).d > 4) continue;
    const len = Math.hypot(b.to[0] - b.from[0], b.to[1] - b.from[1]);
    const ux = (b.to[0] - b.from[0]) / len, uy = (b.to[1] - b.from[1]) / len;
    const m = BRIDGE_APPROACH;
    let run: Pt[] = [[b.from[0] - ux * m, b.from[1] - uy * m], b.from, b.to, [b.to[0] + ux * m, b.to[1] + uy * m]];
    const sa = place(b.from).s, sb = place(b.to).s;
    if (sa > sb) run = run.reverse();
    const lo = Math.min(sa, sb) - m - 2, hi = Math.max(sa, sb) + m + 2;
    pts = [...pts.filter((_, i) => along[i] < lo), ...run, ...pts.filter((_, i) => along[i] > hi)];
  }
  return pts;
}

/** Neighbouring maps share a stretch of edge: the map whose se edge meets another's nw edge,
 *  and so on. Laid like bricks, a map meets two maps along a side, each over part of it. */
function neighbours(world: WorldSrc, maps: Record<string, MapSrc>, errors: string[]) {
  const found: Record<string, Partial<Record<Edge, Neighbour[]>>> = {};
  const ids = Object.keys(world.maps).filter((id) => maps[id]);
  for (const a of ids) found[a] = {};
  const add = (id: string, edge: Edge, n: Neighbour) => (found[id][edge] ??= []).push(n);
  for (const a of ids) {
    for (const b of ids) {
      if (a === b) continue;
      const [ax, ay] = world.maps[a].origin;
      const [bx, by] = world.maps[b].origin;
      const as = maps[a].size;
      const bs = maps[b].size;
      const lowY = Math.max(ay, by);
      const highY = Math.min(ay + as, by + bs);
      const lowX = Math.max(ax, bx);
      const highX = Math.min(ax + as, bx + bs);
      if (highX - lowX > 1e-6 && highY - lowY > 1e-6) {
        if (a < b) errors.push(`world: ${a} and ${b} overlap`);
        continue;
      }
      if (Math.abs(ax + as - bx) < 1e-6 && highY - lowY > 1e-6) {
        add(a, "se", { to: b, from: lowY - ay, until: highY - ay });
        add(b, "nw", { to: a, from: lowY - by, until: highY - by });
      }
      if (Math.abs(ay + as - by) < 1e-6 && highX - lowX > 1e-6) {
        add(a, "sw", { to: b, from: lowX - ax, until: highX - ax });
        add(b, "ne", { to: a, from: lowX - bx, until: highX - bx });
      }
    }
  }
  for (const id of ids) for (const e of EDGES) found[id][e]?.sort((p, q) => p.from - q.from);
  return found;
}

/**
 * A river's smoothed centre line pushed side to side in S-bends whose phase and strength
 * wander, so it meanders rather than running straight between the points it was drawn
 * through. The noise follows the
 * distance along the river from its first point and is seeded by that point, so a river
 * crossing several maps meanders the same in each. It fades out over the first and last
 * 12 m (to keep joins with lakes and other rivers) and near bridges (so they still span it).
 */
function meander(points: Pt[], widths: number[], amount: number, key: Pt, bridges: { from: Pt; to: Pt }[]): Pt[] {
  const seed = Math.round(key[0] * 31 + key[1] * 17) + 911;
  const along: number[] = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = along[along.length - 1];
  const ease = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n: Pt = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const wave = 14 + (widths[i] ?? 2) * 3; // wider rivers swing in longer bends
    let taper = ease(Math.min(along[i], total - along[i]) / 12);
    for (const br of bridges) {
      const d = segmentDistance(p[0], p[1], br.from, br.to).d;
      taper *= ease((d - 3) / 10);
    }
    // S-bends: a wave along the river whose phase and strength wander, so no two bends match.
    const phase = (fbm(along[i] / (wave * 2.5), 0.5, seed, 2) - 0.5) * 9;
    const strength = 0.55 + 0.45 * valueNoise(along[i] / (wave * 1.7), 3.5, seed + 1);
    const push = Math.sin((2 * Math.PI * along[i]) / wave + phase) * amount * strength * taper;
    return [p[0] + n[0] * push, p[1] + n[1] * push] as Pt;
  });
}

/** Where a polyline crosses an edge line, as positions along the edge. */
function crossings(points: Pt[], edge: Edge, size: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = edgeCoords(edge, points[i][0], points[i][1], size);
    const b = edgeCoords(edge, points[i + 1][0], points[i + 1][1], size);
    if (a.inward >= 0 !== b.inward >= 0) {
      const t = a.inward / (a.inward - b.inward);
      out.push(a.along + (b.along - a.along) * t);
    }
  }
  return out;
}

/** A wavy strip of sea along an edge, BAND deep and reaching past the map. Its shore wanders
 *  with world noise along the edge, so two maps side by side on one coast agree. */
function seaStrip(edge: Edge, size: number, origin: Pt): Pt[] {
  const shore: Pt[] = [];
  for (let along = -20; along <= size + 20; along += 4) {
    const depth = BAND * 0.75 + (valueNoise(worldAlong(edge, along, origin) / 14, EDGES.indexOf(edge) * 7, WORLD_SEED + 90) - 0.5) * 8;
    shore.push(fromEdge(edge, depth, along, size));
  }
  return [...shore, fromEdge(edge, -30, size + 20, size), fromEdge(edge, -30, -20, size)];
}

function pngOf(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/png").split(",")[1];
}

/** Standing props drawn over a painted view, sorted by depth. */
function drawStanding(ctx: CanvasRenderingContext2D, props: Prop[], left: number, top: number) {
  for (const p of [...props].sort((a, b) => propDepth(a) - propDepth(b))) {
    const v = p.variant;
    const s = worldToScreen(p.pos.x, p.pos.y);
    const from = pictureOf(p.asset, v)!;
    ctx.drawImage(from.image, from.x, from.y, v.w, v.h, Math.round(s.x - v.anchor[0] - left), Math.round(s.y - v.anchor[1] - top), v.w, v.h);
  }
}

const RING_ROCK = "prp_157";
const RING_ROCKS = 9;
/** From a ring's middle to its rocks, metres: 2.4 m from one to the next, so there is a way in between any two. */
const RING_RADIUS = 3.5;

/** A map with its rock rings written out as what they are made of: the rocks (a little uneven, the same every
 *  time), the bare earth inside them, a spot in the middle, and no plants among them. */
function withRings(src: MapSrc): MapSrc {
  if (!src.ring?.length) return src;
  const round = (n: number) => Math.round(n * 100) / 100;
  const out: MapSrc = { ...src, place: [...(src.place ?? [])], area: [...(src.area ?? [])], spot: [...(src.spot ?? [])], remove: [...(src.remove ?? [])] };
  for (const { name, at: [x, y], label } of src.ring) {
    const uneven = (i: number, by: number) => by * Math.sin(i * 12.9898 + x * 0.7 + y * 1.3);
    const point = (turn: number, r: number): Pt => [round(x + r * Math.cos(turn)), round(y + r * Math.sin(turn))];
    for (let i = 0; i < RING_ROCKS; i++) {
      const turn = ((i + uneven(i, 0.08)) / RING_ROCKS) * 2 * Math.PI;
      out.place!.push({ asset: RING_ROCK, at: point(turn, RING_RADIUS + uneven(i + 20, 0.15)), variant: (i * 7 + Math.round(x)) % 18 });
    }
    out.area!.push({ outline: Array.from({ length: 12 }, (_, i) => point((i / 12) * 2 * Math.PI, 2.6 + uneven(i + 40, 0.3))), ground: "dirt", scatter: "bare_patch", feature: "rock ring" });
    out.spot!.push({ name, at: [x, y], ...(label ? { label } : {}) });
    out.remove!.push({ at: [x, y], radius: RING_RADIUS + 1.2 });
  }
  return out;
}

function compileMap(
  id: string,
  source: MapSrc,
  input: Input,
  landscape: Landscape,
  edgesTo: Partial<Record<Edge, Neighbour[]>>,
  errors: string[],
  warnings: string[],
): { data: CompiledMap; map: GameMap; props: Prop[]; placeDoors: PlaceDoor[]; exits: { door: Door; place?: string }[]; roadCrossings: Record<Edge, number[]>; grown: Placed[] } {
  const where = `map ${id}`;
  const src = withRings(source);
  const size = src.size;
  const interior = !!src.interior;
  const origin = input.world.maps[id]?.origin ?? [0, 0];
  // Where its noise is read: the map's place in the world (an interior at (0, 0)).
  const placed0 = placedAt({ interior, origin });
  // A plain room is all floor, straight to its edges; one with an outline (a cave) has the dark
  // round it, into which its floor breaks up.
  const materials = [interior ? (src.outline ? "void" : (src.floor ?? "floorboards")) : (src.default_ground ?? "grass")];
  const material = (name: string | undefined, fallback: string) => {
    const m = name ?? fallback;
    if (!GROUND_SWATCHES[m]) {
      errors.push(`${where}: unknown ground ${JSON.stringify(m)} (one of ${Object.keys(GROUND_SWATCHES).join(", ")})`);
      return 0;
    }
    if (m !== "void" && landscape.ground && !landscape.ground.swatches[GROUND_SWATCHES[m]]) {
      errors.push(`${where}: ground ${m} needs swatch ${GROUND_SWATCHES[m]}, which is not in ` +
        "public/assets/landscape/ (build it, then copy sprite_generator/output/landscape/final/*)");
    }
    if (!materials.includes(m)) materials.push(m);
    return materials.indexOf(m);
  };
  if (!interior) material(materials[0], "grass");

  // Bridges, turned to their pieces' angles: the world's in world metres (so a road crossing
  // two maps is routed the same in both), the map's own in its metres.
  for (const d of [...(src.bridge ?? []), ...(input.world.bridge ?? [])]) {
    if (d.kind !== undefined && !BRIDGE_KINDS.includes(d.kind)) errors.push(`${where}: bridge ${JSON.stringify(d.from)}: kind must be one of ${BRIDGE_KINDS.join(", ")}`);
  }
  const worldBridges = interior ? [] : (input.world.bridge ?? []).map(bridgeLine);
  const ownBridges = (src.bridge ?? []).map(bridgeLine);
  const worldRoads = interior ? [] : (input.world.road ?? []);
  const roads = [
    ...(src.road ?? []).map((r) => ({ ...r, points: throughBridges(r.points, ownBridges) })),
    ...worldRoads.map((r) => ({ ...r, points: shift(throughBridges(r.points, worldBridges), origin) })),
  ].map(
    (r) => ({
      points: smooth(r.points, 1).points,
      width: r.width,
      ground: material(r.ground, "dirt"),
      ruts: r.ruts ?? (r.ground ?? "dirt") === "dirt",
      milestones: r.milestones,
      ...(r.fade ? { fade: r.fade } : {}),
    }),
  );
  // Rockfalls: the world's (smoothed in world metres, so every map lays the same line) and the
  // map's own, kept where they come near enough to matter.
  const rockfalls: Rockfall[] = [];
  for (const [r, shiftBy] of [
    ...(interior ? [] : (input.world.rockfall ?? [])).map((r) => [r, origin] as const),
    ...(src.rockfall ?? []).map((r) => [r, [0, 0] as Pt] as const),
  ]) {
    const width = r.width ?? DEFAULT_ROCKFALL_WIDTH;
    if (r.points.length < 2 || !(width > 0)) {
      errors.push(`${where}: a rockfall needs two points or more and a width over 0`);
      continue;
    }
    const points = shift(smooth(r.points, 1).points, shiftBy);
    const reach = width * 1.5 + ROCKFALL_REACH + 4;
    if (points.some(([x, y]) => x > -reach && y > -reach && x < size + reach && y < size + reach)) {
      rockfalls.push({ points, width, ground: material("scree", "scree") });
    }
  }
  // Water features, and the edge scatter rule each names (by waterId order).
  const resolved = resolveRules(input.scatter.rules);
  const rules = resolved.rules;
  for (const e of resolved.errors) errors.push(`${where}: ${e}`);
  const bankRules: (string | null)[] = [];
  const banks = (b: Banks, ground: string, rule: string | null) => {
    const name = b.scatter ?? rule;
    if (name && name !== "none") {
      if (!rules[name]) errors.push(`${where}: unknown scatter rule ${JSON.stringify(name)}`);
      else if (!rules[name].edge) errors.push(`${where}: scatter rule ${name} on a river or lake must be an edge rule (edge = true)`);
    }
    bankRules.push(name && name !== "none" ? name : null);
    const bank = b.bank ?? ground;
    return { bank: bank === "none" ? -1 : material(bank, ground), bankWidth: b.bank_width ?? 0.8 };
  };
  /** What kind of water a river, lake or swamp is to fish, and its name. */
  const waters = (b: { fish?: string; name?: string }, kind: Waters) => {
    if (b.fish !== undefined && !WATERS.includes(b.fish as Waters)) errors.push(`${where}: fish must be one of ${WATERS.join(", ")}`);
    const fish = (b.fish as Waters | undefined) ?? kind;
    return { fish, name: b.name ?? `the ${fish}` };
  };
  const worldRivers = interior ? [] : (input.world.river ?? []);
  // Bridges, in this map's metres, so a river's meander can leave them spanning it.
  const bridgeAt: BridgeLine[] = [
    ...ownBridges,
    ...worldBridges.map((d) => ({ ...d, from: shift([d.from], origin)[0], to: shift([d.to], origin)[0] })),
  ];
  const rivers: River[] = [
    ...(src.river ?? []).map((r) => ({ ...r, key: r.points[0] })),
    ...worldRivers.map((r) => ({ ...r, key: r.points[0], points: shift(r.points, origin) })),
  ].map(
    (r) => {
      const widths = Array.isArray(r.width) ? r.width : r.points.map(() => r.width as number);
      if (widths.length !== r.points.length) errors.push(`${where}: a river needs one width per point, or one width`);
      const s = smooth(r.points, 1, widths);
      const amount = r.meander ?? Math.min(5, 1.6 + Math.max(...widths) * 0.8);
      if (amount > 0) s.points = meander(s.points, s.values, amount, r.key, bridgeAt.filter((b) => !b.over || b.over === r.name));
      const widest = Math.max(...widths);
      const fordable = r.fordable ?? widest <= FORD_WIDTH;
      const depth = r.depth ?? (fordable ? 0.4 : Math.min(3, Math.max(1.2, widest * 0.3)));
      if (fordable && depth >= 0.5) warnings.push(`${where}: a fordable river is ${depth} m deep; wading stops at 0.5 m`);
      return { points: s.points, widths: s.values, depth, flow: r.flow ?? RIVER_FLOW, ...banks(r, "mud", "river_bank"),
        ...waters(r, fordable ? "brook" : "river"), ...(r.foul ? { foul: true } : {}) };
    },
  );

  const edges = {} as Record<Edge, EdgeInfo>;
  const roadCrossings = {} as Record<Edge, number[]>;
  for (const edge of EDGES) {
    const given = src.edges?.[edge] ?? {};
    const border = interior ? "none" : (given.border ?? "forest");
    if (!BORDERS.includes(border)) errors.push(`${where}: edge ${edge} border must be one of ${BORDERS.join(", ")}`);
    if (border === "mountains" && (edge === "sw" || edge === "se")) {
      errors.push(`${where}: edge ${edge} is a near edge (toward the camera), where mountains would stand ` +
        "in front of the play area and hide it; use mountains on the far edges (nw, ne) and rocks here");
    }
    if ("open" in given) warnings.push(`${where}: edge ${edge}'s open is no longer used: every stretch that meets another map is open`);
    const across = edgesTo[edge] ?? [];
    // Every stretch that meets another map is open the whole way along; the border (and its
    // wall) only stands where no map is across, at the rim of the world.
    const gaps: [number, number][] = [];
    for (const nb of across) {
      const last = gaps[gaps.length - 1];
      if (last && nb.from <= last[1] + 1e-6) last[1] = Math.max(last[1], nb.until);
      else gaps.push([nb.from, nb.until]);
    }
    // Where roads cross, for people walking between maps (world.json links).
    const ways: number[] = [];
    for (const r of roads) {
      for (const along of crossings(r.points, edge, size)) {
        if (along >= 0 && along <= size && across.some((nb) => along >= nb.from && along <= nb.until)) ways.push(along);
      }
    }
    roadCrossings[edge] = ways;
    edges[edge] = { neighbours: across, border, gaps };
  }

  const lakes: Lake[] = (src.lake ?? []).map((l) => ({
    outline: smoothClosed(l.outline, 1, l.edge_jitter ?? 1.2, placed0),
    depth: l.depth ?? 2,
    ...banks(l, "sand", "lake_bank"),
    ...waters(l, "lake"),
    ...(l.foul ? { foul: true } : {}),
  }));
  for (const edge of EDGES) {
    if (edges[edge].border !== "sea") continue;
    lakes.push({ outline: seaStrip(edge, size, placed0), depth: 4, ...banks({ bank_width: 2.2 }, "sand", "shore"), fish: "sea", name: "the sea" });
  }
  /** Areas laid over the swamps: islands to them, with their own ground and scatter. */
  const over = (src.area ?? []).filter((a) => a.over);
  const swamps: Swamp[] = (src.swamp ?? []).map((w) => {
    if (w.water !== undefined && (w.water < 0 || w.water > 1)) errors.push(`${where}: a swamp's water is a share from 0 to 1`);
    const islands = [...(w.islands ?? []), ...over.filter((a) => a.outline.some(([x, y]) => insidePolygon(x, y, w.outline))).map((a) => a.outline)]
      .map((o) => smoothClosed(o, 1, 0.8, placed0));
    return { outline: smoothClosed(w.outline, 1, 1.5, placed0), share: w.water ?? 0.35, ...banks({ bank_width: 0.5 }, w.ground ?? "mud", null),
      ...waters(w, "marsh"), ...(islands.length ? { islands } : {}) };
  });
  if (rivers.length + lakes.length + swamps.length > 250) errors.push(`${where}: more than 250 rivers, lakes and swamps`);

  const floor: Pt[] = src.outline ?? [[0, 0], [size, 0], [size, size], [0, size]];
  const holes = (src.hole ?? []).map((h) => h.outline);
  if (holes.length && !(interior && src.outline)) errors.push(`${where}: a [[hole]] is for an interior with an outline`);
  for (const h of holes) if (h.length < 3 || h.some(([x, y]) => !insidePolygon(x, y, floor))) errors.push(`${where}: hole at ${JSON.stringify(h[0])} is not inside the floor's outline`);
  if (interior && !src.floor) errors.push(`${where}: an interior needs a floor material`);
  // The ranges of every map round this one that come within RANGE_MARGIN of it (rangeDepth):
  // without them a range running across an edge would open a strip of foot along it on each
  // side, a corridor through the range.
  const neighbourRanges: Pt[][] = [];
  for (const [oid, o] of interior ? [] : Object.entries(input.maps)) {
    const at = input.world.maps[oid]?.origin;
    if (oid === id || o.interior || !at) continue;
    const dx = at[0] - origin[0];
    const dy = at[1] - origin[1];
    if (dx > size + RANGE_MARGIN || dy > size + RANGE_MARGIN || dx + o.size < -RANGE_MARGIN || dy + o.size < -RANGE_MARGIN) continue;
    for (const a of o.area ?? []) if (a.impassable) neighbourRanges.push(a.outline.map(([x, y]) => [x + dx, y + dy] as Pt));
  }
  const areaGround = [
    ...(interior && src.outline ? [{ outline: floor, ground: material(src.floor, "floorboards") }] : []),
    ...holes.map((outline) => ({ outline, ground: 0 })),  // the dark (an outlined floor's first material)
    ...(src.area ?? []).filter((a) => a.ground || a.impassable).map((a) => ({
      outline: a.outline, ground: material(a.ground, materials[0]), ...(a.impassable ? { impassable: true } : {}),
    })),
  ];
  swamps.forEach((w, i) => {
    areaGround.push({ outline: src.swamp![i].outline, ground: material(src.swamp![i].ground, "mud") });
    for (const island of w.islands ?? []) areaGround.push({ outline: island, ground: material("grass", materials[0]) });
  });
  for (const a of over) if (a.ground) areaGround.push({ outline: smoothClosed(a.outline, 1, 0.8, placed0), ground: material(a.ground, materials[0]) });
  const hills = (src.hill ?? []).map((h) => ({
    center: h.center,
    radius: (typeof h.radius === "number" ? [h.radius, h.radius] : h.radius) as Pt,
    height: h.height,
  }));
  const start = src.start ?? [size / 2, size / 2];
  const data: CompiledMap = {
    id,
    name: src.name,
    ...(interior ? { interior: true, floor, ...(holes.length ? { holes } : {}) } : {}),
    size,
    origin,
    seed: src.seed,
    materials,
    areas: areaGround,
    ...(neighbourRanges.length ? { ranges: neighbourRanges } : {}),
    roads: roads.map(({ milestones: _, ...r }) => r),
    ...(rockfalls.length ? { rockfalls } : {}),
    rivers,
    lakes,
    swamps,
    decks: [],
    hills,
    edges,
    propAssets: [],
    props: [],
    named: [],
    doors: [],
    spots: {},
    spawns: (src.spawn ?? []).map((s) => ({
      kind: s.kind, count: s.count ?? 1, at: s.at, spread: s.spread ?? 2, ...(s.variant ? { variant: s.variant } : {}),
      ...(s.person ? { person: s.person } : {}),
      ...(s.wander !== undefined ? { wander: s.wander } : {}),
      ...(s.acts ? { acts: s.acts } : {}),
      ...(s.den ? { den: s.den } : {}),
      ...(s.pack ? { pack: s.pack } : {}),
      ...(s.active ? { active: s.active as "day" } : {}),
      ...(s.vanishes ? { vanishes: true } : {}),
      ...(s.after ? { after: s.after } : {}),
      ...(s.until ? { until: s.until } : {}),
    })),
    start,
  };
  for (const s of data.spawns) {
    if (!KINDS.includes(s.kind)) errors.push(`${where}: unknown spawn kind ${JSON.stringify(s.kind)} (one of ${KINDS.join(", ")})`);
    if (s.person && !PEOPLE[s.person]) errors.push(`${where}: unknown person ${JSON.stringify(s.person)} (one of ${Object.keys(PEOPLE).join(", ")})`);
    for (const q of [s.after, s.until]) {
      const [quest, step] = (q ?? "").split(".");
      if (q && !(QUESTS[quest] && (!step || QUESTS[quest].steps[step])) && !JSON.stringify(PEOPLE).includes(`"${q}"`)) errors.push(`${where}: spawn ${s.kind}: ${JSON.stringify(q)} is no quest, step of one or world flag`);
    }
    if (s.person && s.count !== 1) errors.push(`${where}: spawn of person ${s.person} must have count 1`);
    if (s.person && PEOPLE[s.person] && keepsDays(PEOPLE[s.person])) errors.push(`${where}: ${s.person} has a day (src/people/), which puts them in the maps; remove the spawn`);
    if (s.pack && DEFS[s.kind as keyof typeof DEFS]?.animal) errors.push(`${where}: spawn ${s.kind} has a pack, but only monsters run in packs`);
  }

  // Docks and bridges: deck rectangles (walkable) and the kit pieces that show them.
  const deckPieces: Placed[] = [];
  const deckSrc = [
    ...bridgeAt.filter((d) => [d.from, d.to].every(([x, y]) => x >= 0 && y >= 0 && x <= size && y <= size))
      .map((d) => ({ ...d, bridge: true })),
    ...(src.dock ?? []).map((d) => ({ ...d, kind: "dock" as const, bridge: false })),
  ];
  for (const d of deckSrc) {
    const laid = d.kind === "dock"
      ? layDock(d.from, d.to, landscape, `${where}: dock ${JSON.stringify(d.from)}`, errors)
      : layBridge(d, landscape, `${where}: bridge ${JSON.stringify(d.from)}`, errors);
    if (!laid) continue;
    data.decks.push(laid.deck);
    deckPieces.push(...laid.pieces);
  }

  // Fields without props first: the scatter needs to know where the water, roads and band are.
  const fields = buildFields(data);
  const bare = new GameMap(data, fields);
  for (const d of deckSrc) checkDeck(bare, d.from, d.to, d.bridge, `${where}: ${d.bridge ? "bridge" : "dock"} ${JSON.stringify(d.from)}`, errors);

  // Which scatter rule covers each half-metre: the band's border rule, else the last area
  // with a scatter rule, else the map's own.
  const fallback = src.scatter ?? null;
  const swampRules = (src.swamp ?? []).map((w, i) => ({ outline: w.outline, scatter: w.scatter ?? "swamp", islands: swamps[i].islands ?? [] }));
  for (const name of [fallback, ...(src.area ?? []).map((a) => a.scatter), ...swampRules.map((w) => w.scatter)]) {
    if (name && !rules[name]) errors.push(`${where}: unknown scatter rule ${JSON.stringify(name)}`);
    else if (name && rules[name].edge) errors.push(`${where}: edge rule ${name} can only be a river's or lake's scatter`);
    else if (name && rules[name].overlay) errors.push(`${where}: overlay rule ${name} only grows round a rockfall`);
  }
  // A rockfall: its core takes rockfall_massif (rockfall_edge next to open ground), and the
  // rockfall overlay thins out round it.
  const fallDepth = rockfallDepth(data);
  if (fallDepth) {
    for (const name of ["rockfall", "rockfall_massif", "rockfall_edge"]) {
      if (!rules[name]) errors.push(`${where}: a rockfall needs the scatter rule ${name}`);
    }
    if (rules.rockfall && !rules.rockfall.overlay) errors.push(`${where}: scatter rule rockfall must be an overlay rule (overlay = true)`);
  }
  // A range's open foot heaps up with the same fallen rock towards its wall.
  const footDepth = rangeDepth(data);
  if (footDepth && !fallDepth) {
    for (const name of ["rockfall"]) if (!rules[name]) errors.push(`${where}: a mountain range needs the scatter rule ${name}`);
  }
  // How thick it lies, on a half-metre grid (read for every candidate the overlay tries).
  const ores = 2;
  const on = size * ores + 1;
  const thick = new Float32Array(on * on);
  if (fallDepth || footDepth) {
    const ranged = data.areas.filter((a) => a.impassable).map((a) => new PolygonScan(a.outline));
    for (let j = 0; j < on; j++) {
      for (let i = 0; i < on; i++) {
        const x = i / ores;
        const y = j / ores;
        const wx = x + placed0[0];
        const wy = y + placed0[1];
        let k = fallDepth ? rockfallThickness(fallDepth(x, y), wx, wy) : 0;
        if (footDepth && ranged.some((sc) => sc.inside(x, y))) k = Math.max(k, rangeFootThickness(footDepth(x, y), wx, wy));
        thick[j * on + i] = k;
      }
    }
  }
  const overlayAt = (x: number, y: number) => {
    const i = Math.min(on - 1, Math.max(0, Math.round(x * ores)));
    const j = Math.min(on - 1, Math.max(0, Math.round(y * ores)));
    const k = thick[j * on + i];
    return k > 0 ? { rule: "rockfall", k } : null;
  };
  const ruleRes = 2;
  const rn = size * ruleRes;
  const ruleNames: (string | null)[] = [fallback];
  const ruleGrid = new Uint8Array(rn * rn);
  const ruleIndex = (name: string | null) => {
    if (!ruleNames.includes(name)) ruleNames.push(name);
    return ruleNames.indexOf(name);
  };
  for (let j = 0; j < rn; j++) {
    for (let i = 0; i < rn; i++) {
      const x = (i + 0.5) / ruleRes;
      const y = (j + 0.5) / ruleRes;
      let rule: string | null = fallback;
      for (const a of src.area ?? []) if (a.scatter && insidePolygon(x, y, a.outline)) rule = a.scatter;
      for (const w of swampRules) {
        if (!insidePolygon(x, y, w.outline)) continue;
        rule = w.islands.some((o) => insidePolygon(x, y, o)) ? "clearing" : w.scatter;
      }
      for (const a of over) if (a.scatter && insidePolygon(x, y, a.outline)) rule = a.scatter;
      const blockedHere = nearest(fields.blocked, fields.n, x, y);
      if (blockedHere) {
        let best = Infinity;
        for (const edge of EDGES) {
          const d = edgeCoords(edge, x, y, size).inward;
          if (blockedHere !== MASSIF && d < best && edges[edge].border !== "sea" && edges[edge].border !== "none") {
            best = d;
            rule = `border_${edges[edge].border}`;
          }
        }
        // The inner edge of the band, where open ground meets it, has its own rule (dense
        // bushes or boulders), so the boundary is lined with something solid; a range's a
        // little deeper, behind its wall. The rest of a range's blocked ground has its own
        // rule too (<rule>_massif: packed with peaks and boulders, so no bare scree shows).
        const massif = blockedHere === MASSIF;
        if (massif && fallDepth && fallDepth(x, y) > 0) rule = "rockfall";
        if (massif && rule && rules[`${rule}_massif`]) rule = `${rule}_massif`;
        const base = massif && rule?.endsWith("_massif") ? rule.slice(0, -"_massif".length) : rule;
        const open = (massif ? [1.25, 2.5, 4] : [1.25, 2.5]).some((r) =>
          [[r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]].some(
            ([dx, dy]) => {
              const qx = x + dx;
              const qy = y + dy;
              return qx > 0 && qy > 0 && qx < size && qy < size && !nearest(fields.blocked, fields.n, qx, qy);
            },
          ),
        );
        if (open && base && rules[`${base}_edge`]) rule = `${base}_edge`;
      }
      ruleGrid[j * rn + i] = ruleIndex(rule);
    }
  }
  const ruleAt = (x: number, y: number) => {
    const i = Math.min(rn - 1, Math.max(0, Math.floor(x * ruleRes)));
    const j = Math.min(rn - 1, Math.max(0, Math.floor(y * ruleRes)));
    return ruleNames[ruleGrid[j * rn + i]];
  };

  // Edge rules: the rule of the nearest water feature, near its water.
  const edgeRuleAt = (x: number, y: number) => {
    if (bare.waterAt(x, y) > EDGE_REACH) return null;
    const id = nearest(fields.waterId, fields.n, x, y);
    return bankRules[id] ?? null;
  };

  // Placed props and structures, fences, and an interior's walls.
  const keepOut: WorldBox[] = [];
  const named: { placed: Placed; id: string; state?: string; sign?: string; loot?: string }[] = [];
  const placeDoors: PlaceDoor[] = [];
  const placed: Placed[] = [...deckPieces];
  const ids = new Set<string>();
  for (const pl of src.place ?? []) {
    const p = placeOne(pl, landscape, size, `${where}: place ${pl.id ?? pl.asset} at ${JSON.stringify(pl.at)}`, errors);
    if (!p) continue;
    placed.push(p.placed);
    if (p.foot) {
      for (const other of keepOut) {
        if (p.foot.x0 < other.x1 && p.foot.x1 > other.x0 && p.foot.y0 < other.y1 && p.foot.y1 > other.y0) {
          errors.push(`${where}: place ${pl.id ?? pl.asset} at ${JSON.stringify(pl.at)} overlaps another structure`);
        }
      }
      keepOut.push(p.foot);
      if (bare.waterAt((p.foot.x0 + p.foot.x1) / 2, (p.foot.y0 + p.foot.y1) / 2) < 1) {
        warnings.push(`${where}: place ${pl.id ?? pl.asset} stands in water`);
      }
    }
    if (pl.id) {
      if (ids.has(pl.id)) errors.push(`${where}: two places have the id ${pl.id}`);
      ids.add(pl.id);
      named.push({ placed: p.placed, id: pl.id, state: pl.state, sign: pl.sign, loot: pl.loot });
      data.spots[pl.id] = [Math.round(p.placed.x * 100) / 100, Math.round(p.placed.y * 100) / 100];
    }
    if (pl.state && !landscape.assets[pl.asset]?.meta.states?.[pl.state]) {
      errors.push(`${where}: place ${pl.id ?? pl.asset} has no state ${JSON.stringify(pl.state)}`);
    }
    if (pl.loot !== undefined) {
      if (!CHEST_LOOT[pl.loot]) errors.push(`${where}: place ${pl.id ?? pl.asset}: unknown loot ${JSON.stringify(pl.loot)} (one of ${Object.keys(CHEST_LOOT).join(", ")})`);
      if (!pl.id || landscape.assets[pl.asset]?.meta.furniture !== "chest") errors.push(`${where}: place ${pl.id ?? pl.asset}: loot is for a chest with an id`);
    }
    if (pl.sign && !pl.id) errors.push(`${where}: place ${pl.asset} has a sign but no id`);
    if (pl.state && !pl.id) warnings.push(`${where}: place ${pl.asset} sets a state but has no id, so changes to it are not saved`);
    if (pl.door || pl.id) {
      const asset = landscape.assets[pl.asset];
      const v = asset.meta.variants[p.placed.variant];
      const pts = doorPoints(asset, v, { x: p.placed.x, y: p.placed.y });
      if (pl.door && !pts.length) errors.push(`${where}: place ${pl.id ?? pl.asset} has a door link but ${pl.asset} has no door`);
      if (pts.length) placeDoors.push({ id: pl.id ?? null, to: pl.door?.to ?? null, place: pl.door?.place, lock: lockOf(pl.door, "The door is locked"), ...pts[0] });
    }
  }
  if (!interior) placed.push(...layBorderWalls(edges, size, src.seed, placed0, landscape, bare, keepOut, where, errors));
  if (!interior) placed.push(...layRangeWalls(data, src.seed, landscape, bare, keepOut, where, errors));
  if (!interior) placed.push(...layRockfallWalls(data, src.seed, landscape, bare, keepOut, where, errors));
  for (const r of roads) if (r.milestones) placed.push(...layMilestones(r, size, landscape, bare, `${where}: road`, errors));
  for (const f of src.fence ?? []) placed.push(...layFence(f.from, f.to, landscape, `${where}: fence ${JSON.stringify(f.from)}`, errors));
  if (interior && src.walls) {
    if (!landscape.assets[src.walls]) errors.push(`${where}: unknown wall asset ${JSON.stringify(src.walls)}`);
    else {
      const wall = painted(src.walls, src.wall_paint, landscape, `${where}: walls`, errors);
      placed.push(...layWalls(floor, holes, () => wall, (id) => landscape.assets[id]?.meta.variants, where, errors));
    }
  };
  for (const sp of src.spot ?? []) {
    if (data.spots[sp.name]) errors.push(`${where}: two spots (or a spot and a place) are named ${sp.name}`);
    data.spots[sp.name] = sp.at;
    if (sp.face) {
      if (!["s", "sw", "w", "nw", "n", "ne", "e", "se"].includes(sp.face)) errors.push(`${where}: spot ${sp.name} faces ${JSON.stringify(sp.face)}, not a facing`);
      (data.faces ??= {})[sp.name] = sp.face;
    }
  }
  for (const s of data.spawns) {
    if (s.active && !["day", "night", "twilight", "always"].includes(s.active)) errors.push(`${where}: spawn ${s.kind} has active ${JSON.stringify(s.active)}, not day, night, twilight or always`);
    if ((s.active || s.vanishes) && DEFS[s.kind as keyof typeof DEFS]?.animal) errors.push(`${where}: spawn ${s.kind} sets its own hours, which only monsters do`);
    if (!s.den) continue;
    if (!data.spots[s.den]) errors.push(`${where}: spawn ${s.kind} has den ${JSON.stringify(s.den)}, which is no spot or place id`);
    if (!DEFS[s.kind as keyof typeof DEFS]?.animal) errors.push(`${where}: spawn ${s.kind} has a den, but only animals use dens`);
    else if ((DEFS[s.kind as keyof typeof DEFS].active ?? "always") === "always") warnings.push(`${where}: spawn ${s.kind} has a den but keeps no hours (active), so never uses it`);
    const [x, y] = data.spots[s.den] ?? s.at;
    if (Math.hypot(x - s.at[0], y - s.at[1]) > 30) warnings.push(`${where}: spawn ${s.kind}'s den ${s.den} is over 30 m from it`);
  }
  const keepClear = [
    { x: start[0], y: start[1] },
    ...data.spawns.map((s) => ({ x: s.at[0], y: s.at[1] })),
    ...(src.spot ?? []).map((s) => ({ x: s.at[0], y: s.at[1] })),
    ...EDGES.flatMap((e) => roadCrossings[e].map((along) => {
      const [x, y] = fromEdge(e, 2, along, size);
      return { x, y };
    })),
  ];
  let scattered: Placed[] = [];
  if (!interior) {
    const { grow } = input;
    const all = !!grow?.assets.includes("all");
    const file = input.plants[id];
    // Growing everything needs no pins to start from.
    if (file === undefined && !(all && !grow?.near)) errors.push(`${where}: no maps/plants/${id}.txt; for a new map, npm run maps -- --grow all --only ${id}`);
    let pins = readPlants(file ?? "", `maps/plants/${id}.txt`, errors).filter((p) => {
      const ok = landscape.assets[p.asset]?.meta.variants[p.variant] && p.x >= 0 && p.y >= 0 && p.x <= size && p.y <= size; // the edge itself: written to 0.01 m
      if (!ok) errors.push(`maps/plants/${id}.txt: ${p.asset} ${p.x} ${p.y} ${p.variant}: no such asset or variant, or off the map`);
      return ok;
    });
    if (grow) pins = regrow(pins, grow);
    const why = inTheWay(bare, landscape, rules, keepOut);
    const bad = pins.flatMap((p) => { const w = why(p); return w ? [{ p, w }] : []; });
    if (input.clear) pins = pins.filter((p) => !bad.some((b) => b.p === p));
    else if (bad.length) {
      warnings.push(`${where}: ${bad.length} pinned plants stand in the way (npm run maps -- --clear --only ${id} drops them): ` +
        bad.slice(0, 5).map(({ p, w }) => `${p.asset} at [${p.x}, ${p.y}] ${w}`).join(", ") + (bad.length > 5 ? ", ..." : ""));
    }
    scattered = pins;

    /** The ground of the features named (or all): areas and swamps to their outlines, rivers and lakes with
     *  their banks as far as an edge rule grows. */
    function featureGround(names: string[]): (x: number, y: number) => boolean {
      const named = (f: { feature?: string }) => !!f.feature && (names.includes("all") || names.includes(f.feature));
      const outlines = [...(src.area ?? []).filter(named).map((a) => a.outline), ...swamps.filter((_, i) => named(src.swamp![i])).map((w) => w.outline)];
      const ownRivers = (src.river ?? []).flatMap((r, i) => (named(r) ? [rivers[i]] : []));
      const shores = (src.lake ?? []).flatMap((l, i) => (named(l) ? [lakes[i].outline] : []));
      return (x, y) => outlines.some((o) => insidePolygon(x, y, o)) ||
        ownRivers.some((r) => r.points.some((p, i) => Math.hypot(x - p[0], y - p[1]) <= r.widths[i] / 2 + EDGE_REACH)) ||
        shores.some((o) => insidePolygon(x, y, o) || o.some((p) => Math.hypot(x - p[0], y - p[1]) <= EDGE_REACH));
    }

    /** The pins with the assets asked for grown again by their rules, round everything that stays. */
    function regrow(old: Placed[], g: NonNullable<Input["grow"]>): Placed[] {
      const about = g.features ? featureGround(g.features) : null;
      const inside = (x: number, y: number) => (!g.near || Math.hypot(x - g.near[0], y - g.near[1]) <= g.near[2]) && (!about || about(x, y));
      const again = (p: Placed) => (all || g.assets.includes(p.asset)) && inside(p.x, p.y);
      const kept = old.filter((p) => !again(p));
      const only = Object.fromEntries(Object.entries(rules).map(([name, r]) => [name, { ...r, items: r.items.filter((i) => all || g.assets.includes(i.asset)) }]));
      const feet = kept.flatMap((p) => footprintBox(landscape.assets[p.asset], landscape.assets[p.asset].meta.variants[p.variant], p) ?? []);
      const fresh = scatter(bare, landscape, only, (x, y) => (inside(x, y) ? ruleAt(x, y) : null), placed0, keepClear, [...placed, ...kept],
        (x, y) => (inside(x, y) ? edgeRuleAt(x, y) : null), [...keepOut, ...feet], (x, y) => (inside(x, y) ? overlayAt(x, y) : null), g.seed ?? 0)
        .filter((p) => !(src.remove ?? []).some((r) => Math.hypot(p.x - r.at[0], p.y - r.at[1]) <= r.radius));
      if (!kept.length) return fresh;
      // Each kind goes back in the list where it was, so the file changes only for it.
      const out: Placed[] = [];
      const done = new Set<string>();
      const put = (asset: string) => {
        if (done.has(asset)) return;
        done.add(asset);
        for (const p of fresh) if (p.asset === asset) out.push(p);
      };
      for (const p of old) if (again(p)) put(p.asset); else out.push(p);
      for (const p of fresh) put(p.asset);
      return out;
    }
  }
  for (const p of [...placed, ...scattered]) {
    let a = data.propAssets.indexOf(p.asset);
    if (a < 0) a = data.propAssets.push(p.asset) - 1;
    const n = named.find((m) => m.placed === p);
    if (n) data.named.push({ prop: data.props.length / 4, id: n.id, ...(n.state ? { state: n.state } : {}), ...(n.sign ? { sign: n.sign } : {}), ...(n.loot ? { loot: n.loot } : {}) });
    data.props.push(a, p.variant, Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100);
  }
  // An interior's ways out; their arrivals are filled in once every map is compiled.
  const exits: { door: Door; place?: string }[] = [];
  for (const d of src.door ?? []) {
    const [x, y] = d.at;
    const out = y >= size - 0.01 ? [0, 1] : x >= size - 0.01 ? [1, 0] : y <= 0.01 ? [0, -1] : x <= 0.01 ? [-1, 0] : null;
    if (!out) errors.push(`${where}: door ${JSON.stringify(d.at)} must lie on the map's edge`);
    const door: Door = { x, y, inX: (out ?? [0, 1])[0], inY: (out ?? [0, 1])[1], to: d.to, arrive: [0, 0],
      ...lockOf(d, "The way is shut") };
    data.doors.push(door);
    exits.push({ door, place: d.place });
  }
  for (const d of placeDoors) {
    if (!d.to) continue;
    const door: Door = { x: d.x, y: d.y, inX: d.in.x, inY: d.in.y, to: d.to, arrive: [0, 0], ...d.lock };
    data.doors.push(door);
    d.door = door;
  }

  const map = new GameMap(data, fields);
  const props = placeProps({ map, origin: { x: 0, y: 0 } }, landscape, data);
  // Every building's door can be walked up to: open ground straight out in front of it.
  for (const d of placeDoors) {
    if (!d.to) continue;
    const blocked = [0.7, 1.4, 2.2].find((k) => !map.isClear(d.x - d.in.x * k, d.y - d.in.y * k, 0.3));
    if (blocked !== undefined) {
      const at = [Math.round((d.x - d.in.x * blocked) * 10) / 10, Math.round((d.y - d.in.y * blocked) * 10) / 10];
      warnings.push(`${where}: the door of ${d.id ?? d.to} is blocked ${blocked} m out in front, at ${JSON.stringify(at)}`);
    }
  }
  if (input.world.start.map === id && !map.isClear(start[0], start[1], 0.4)) {
    errors.push(`${where}: the start ${JSON.stringify(start)} is not clear ground`);
  }
  if (!interior) {
    const leak = wallLeak(map, start);
    if (leak) errors.push(`${where}: the border wall has an opening near ${JSON.stringify(leak)}: a body can get behind it`);
    const range = rangeLeak(map, data);
    if (range) warnings.push(`${where}: a mountain range's wall or a rockfall's chain has an opening near ${JSON.stringify(range)}: a body can get behind it`);
  }
  for (const s of data.spawns) {
    // One of the deep must lie in water it can swim in (defs.ts, deep).
    const deep = DEFS[s.kind as keyof typeof DEFS]?.deep;
    if (deep) {
      if (map.depthAt(s.at[0], s.at[1]) < deep.depth) errors.push(`${where}: spawn ${s.kind} at ${JSON.stringify(s.at)} is not in water ${deep.depth} m deep`);
      continue;
    }
    const near = map.nearestClear({ x: s.at[0], y: s.at[1] }, 0.5);
    if (Math.hypot(near.x - s.at[0], near.y - s.at[1]) > 4) warnings.push(`${where}: spawn ${s.kind} at ${JSON.stringify(s.at)} is not near clear ground`);
  }
  for (const sp of src.spot ?? []) {
    const near = map.nearestClear({ x: sp.at[0], y: sp.at[1] }, 0.35);
    if (Math.hypot(near.x - sp.at[0], near.y - sp.at[1]) > 1.5) warnings.push(`${where}: spot ${sp.name} at ${JSON.stringify(sp.at)} is not near clear ground`);
  }
  if (interior) {
    // Doors inside open: they stand open while the ways are checked.
    const ground = { map, origin: { x: 0, y: 0 } };
    const shut = props.filter((p) => p.state === "shut" && p.asset.meta.states?.open);
    for (const p of shut) setState(ground, p, "open");
    checkRoom(where, map, props, data, start, errors, warnings);
    for (const p of shut) setState(ground, p, "shut");
  }
  checkAmbushes(where, src.ambush ?? [], data, map, placeDoors, errors);
  checkSwarms(where, src.swarm ?? [], data, map, errors);
  return { data, map, props, placeDoors, exits, roadCrossings, grown: scattered };
}

/** Furniture that stands against a wall with its back to it, and the yaw-0 side its back is on
 *  (a bed's head, a hearth's chimney breast): at yaw 0 the back is toward -x, at 270 toward -y. */
const BACK_TO_WALL = new Set(["bed", "hearth"]);
/** Furniture with a front that must face into the room (a chest's lock, a hearth's fire, a bed's
 *  open side): the yaw-90 variants turn it to the far wall. */
const FACES_ROOM = new Set(["bed", "chest", "hearth"]);
/** Which way someone sits on a chair at each yaw: away from its back. */
const CHAIR_FACES: Record<number, string> = { 0: "se", 90: "ne", 180: "nw", 270: "sw" };

/**
 * A room that works: furniture does not stand in a wall or in other furniture, a bed's head and a
 * hearth's back are to a wall with its front to the room, every chest opens (it has an id), and a
 * body can walk from the way in to every spot, bed and door.
 */
function checkRoom(where: string, map: GameMap, props: Prop[], data: CompiledMap, start: Pt, errors: string[], warnings: string[]) {
  const name = (p: Prop) => p.asset.meta.name;
  const is = (p: Prop) => p.asset.meta.furniture ?? "";
  const label = (p: Prop) => `${p.id ?? name(p).toLowerCase()} at [${Math.round(p.pos.x * 100) / 100}, ${Math.round(p.pos.y * 100) / 100}]`;
  const boxOf = (p: Prop) => {
    const s = collisionShape(p.asset, p.variant, p.pos);
    return s?.kind === "box" ? s.box : null;
  };
  const walls = props.filter((p) => p.asset.meta.furniture === "wall").map(boxOf).filter((b): b is WorldBox => !!b);
  const things = props.filter((p) => p.asset.meta.furniture !== "wall" && boxOf(p));
  const overlap = (a: WorldBox, b: WorldBox, by = 0.05) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > by && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > by;
  for (let i = 0; i < things.length; i++) {
    const a = boxOf(things[i])!;
    if (walls.some((w) => overlap(a, w)) || a.x0 < -0.05 || a.y0 < -0.05 || a.x1 > data.size + 0.05 || a.y1 > data.size + 0.05) {
      errors.push(`${where}: ${label(things[i])} stands in a wall`);
    }
    for (let j = i + 1; j < things.length; j++) {
      if (overlap(a, boxOf(things[j])!)) errors.push(`${where}: ${label(things[i])} and ${label(things[j])} stand in each other`);
    }
  }
  for (const p of things) {
    const yaw = Math.round(p.variant.yaw);
    if (FACES_ROOM.has(is(p)) && yaw === 90) errors.push(`${where}: ${label(p)} faces the wall: turn it to yaw 270`);
    if (is(p) === "chest" && !p.id) errors.push(`${where}: ${label(p)} has no id, so it cannot be opened`);
    if (BACK_TO_WALL.has(is(p)) && (yaw === 0 || yaw === 270)) {
      const b = boxOf(p)!;
      const back = yaw === 0 ? b.x0 : b.y0;
      const face = Math.max(0, ...walls.filter((w) => (yaw === 0 ? w.x1 <= b.x0 + 0.05 && w.y0 < b.y1 && w.y1 > b.y0 : w.y1 <= b.y0 + 0.05 && w.x0 < b.x1 && w.x1 > b.x0)).map((w) => (yaw === 0 ? w.x1 : w.y1)));
      if (back - face > 0.3) warnings.push(`${where}: ${label(p)} stands ${Math.round((back - face) * 10) / 10} m out from the wall behind it`);
    }
  }
  for (const p of props) {
    const yaw = Math.round(p.variant.yaw);
    if (is(p) === "hanging" && (yaw === 0 ? p.pos.x : p.pos.y) > 0.1) errors.push(`${where}: ${label(p)} hangs in the air: its wall is at ${yaw === 0 ? "x" : "y"} = 0`);
    if (is(p) !== "chair") continue;
    for (const [n, face] of Object.entries(data.faces ?? {})) {
      const at = data.spots[n];
      const reach = name(p) === "Settle" ? 0.7 : 0.3;
      if (Math.hypot(at[0] - p.pos.x, at[1] - p.pos.y) < reach && face !== CHAIR_FACES[yaw]) errors.push(`${where}: spot ${n} faces ${face} on ${label(p)}, which faces ${CHAIR_FACES[yaw]}`);
    }
  }
  // Walking: from the way in to every spot, every named thing (a bed, a chest) and every door.
  const from = map.nearestClear({ x: start[0], y: start[1] }, 0.3);
  const goals: [string, Vec2][] = [
    ...Object.entries(data.spots).map(([n, at]) => [`spot ${n}`, { x: at[0], y: at[1] }] as [string, Vec2]),
    ...data.doors.map((d) => [`the door to ${d.to}`, { x: d.x - d.inX * 0.6, y: d.y - d.inY * 0.6 }] as [string, Vec2]),
  ];
  for (const [what, at] of goals) {
    const to = map.nearestClear(at, 0.3);
    if (Math.hypot(to.x - at.x, to.y - at.y) > 1.6 || !map.findPath(from, to, 0.3)) warnings.push(`${where}: no way from the door to ${what} at [${Math.round(at.x * 10) / 10}, ${Math.round(at.y * 10) / 10}]`);
  }
}

/** How much of two rooms' furniture may be the same kind of thing in the same place (within
 *  TWIN_REACH metres), as a share of the fuller room's. */
const TWIN_SHARE = 0.6;
const TWIN_REACH = 0.35;

/** No two interiors alike: an error for each pair that share too much of their layout, however
 *  they are coloured. The stairs do not count (they stand by the doors). */
function checkTwins(rooms: { id: string; props: Prop[] }[], errors: string[]) {
  const pieces = rooms.map(({ id, props }) => ({
    id,
    things: props.filter((p) => p.asset.meta.furniture !== "wall" && !/^Stair/.test(p.asset.meta.name)).map((p) => ({ is: p.asset.meta.furniture ?? p.asset.meta.name, x: p.pos.x, y: p.pos.y })),
  }));
  pieces.forEach((a, i) => {
    for (const b of pieces.slice(i + 1)) {
      const left = [...b.things];
      let same = 0;
      for (const t of a.things) {
        const k = left.findIndex((o) => o.is === t.is && Math.hypot(o.x - t.x, o.y - t.y) < TWIN_REACH);
        if (k < 0) continue;
        left.splice(k, 1);
        same++;
      }
      const share = same / Math.max(a.things.length, b.things.length, 1);
      if (share > TWIN_SHARE) errors.push(`map ${a.id}: laid out like ${b.id} (${Math.round(share * 100)}% of the furniture is the same thing in the same place)`);
    }
  });
}

interface PlaceDoor {
  id: string | null;
  to: string | null;
  /** The placed door it comes out of there, if it names one. */
  place?: string;
  lock: Pick<Door, "needs" | "shut">;
  x: number;
  y: number;
  in: { x: number; y: number };
  /** The door made of it, when it leads somewhere. */
  door?: Door;
}

/** What keeps a door shut, if it needs a world flag: the flag, and what the player is told. */
function lockOf(d: { needs?: string; shut?: string } | undefined, shut: string): Pick<Door, "needs" | "shut"> {
  return d?.needs ? { needs: d.needs, shut: d.shut ?? shut } : {};
}

/** The asset id of a prop in a map's colours (landscape.ts, paintedId), made ready; an error for
 *  a role it has not or a material that is none. */
function painted(id: string, paint: Paint | undefined, landscape: Landscape, where: string, errors: string[]): string {
  if (!paint) return id;
  const roles = landscape.assets[id]?.meta.materials ?? {};
  for (const [role, to] of Object.entries(paint)) {
    if (!roles[role]) errors.push(`${where}: ${id} has no ${JSON.stringify(role)} to paint (it has ${Object.keys(roles).join(", ") || "none"})`);
    if (!landscape.ground?.ramps[to]) errors.push(`${where}: no palette material ${JSON.stringify(to)}`);
  }
  const full = paintedId(id, paint);
  assetOf(landscape, full);
  return full;
}

/** One [[place]]: a structure by its north corner and facing, or a prop by its ground point
 *  and yaw. Returns where it goes and, for a structure, its footprint. */
function placeOne(pl: PlaceSrc, landscape: Landscape, size: number, where: string, errors: string[]): { placed: Placed; foot: WorldBox | null } | null {
  const asset = landscape.assets[pl.asset];
  if (!asset) {
    errors.push(`${where}: unknown asset ${JSON.stringify(pl.asset)}`);
    return null;
  }
  const variants = asset.meta.variants.map((v, k) => ({ v, k }));
  const yaw = asset.meta.structure ? ({ se: 0, sw: 270, s: 315 } as const)[pl.facing ?? "se"] : pl.yaw;
  if (pl.facing && !["se", "sw", "s"].includes(pl.facing)) errors.push(`${where}: facing must be se, sw or s`);
  if (pl.facing && !asset.meta.structure) errors.push(`${where}: facing is for structures; use yaw for a prop`);
  const turned = yaw === undefined ? variants : variants.filter(({ v }) => Math.round(v.yaw) === yaw);
  const stated = turned.filter(({ v }) => !v.state || v.state === (asset.meta.default_state ?? v.state));
  if (!stated.length) {
    errors.push(`${where}: ${pl.asset} has no variant at yaw ${yaw}` +
      ` (it has ${[...new Set(variants.map(({ v }) => Math.round(v.yaw)))].join(", ")})`);
    return null;
  }
  const pick = stated[(pl.variant ?? 0) % stated.length];
  let x = pl.at[0];
  let y = pl.at[1];
  let foot: WorldBox | null = null;
  if (asset.meta.structure) {
    const box = footprintBox(asset, pick.v, { x: 0, y: 0 })!;
    x -= box.x0;
    y -= box.y0;
    foot = footprintBox(asset, pick.v, { x, y });
    if (foot && (foot.x0 < 0 || foot.y0 < 0 || foot.x1 > size || foot.y1 > size)) errors.push(`${where}: its footprint leaves the map`);
  }
  return { placed: { asset: painted(pl.asset, pl.paint, landscape, where, errors), variant: pick.k, x, y }, foot };
}

/** A milestone every `milestones` metres along a road (measured from its first point, so a
 *  road crossing several maps keeps its spacing), on its right-hand side, its carved face
 *  turned toward the road. */
function layMilestones(r: { points: Pt[]; width: number; milestones?: number }, size: number, landscape: Landscape, map: GameMap, where: string, errors: string[]): Placed[] {
  const asset = landscape.assets[MILESTONE];
  if (!asset) {
    errors.push(`${where}: milestones need the asset ${MILESTONE}`);
    return [];
  }
  const every = r.milestones!;
  const out: Placed[] = [];
  let walked = 0;
  let next = every / 2;
  for (let i = 0; i < r.points.length - 1; i++) {
    const a = r.points[i];
    const b = r.points[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (len > 0 && next <= walked + len) {
      const t = (next - walked) / len;
      const dir: Pt = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const side: Pt = [-dir[1], dir[0]];
      const x = a[0] + (b[0] - a[0]) * t + side[0] * (r.width / 2 + 0.55);
      const y = a[1] + (b[1] - a[1]) * t + side[1] * (r.width / 2 + 0.55);
      next += every;
      if (x < 1 || y < 1 || x > size - 1 || y > size - 1 || map.waterAt(x, y) < 1) continue;
      // The carved face is +x at yaw 0 and -y at yaw 90: whichever looks more toward the road.
      const yaw = -side[0] >= side[1] ? 0 : 90;
      const options = asset.meta.variants.map((v, k) => ({ v, k })).filter(({ v }) => Math.round(v.yaw) === yaw);
      out.push({ asset: MILESTONE, variant: options[out.length % options.length].k, x, y });
    }
    walked += len;
  }
  return out;
}

/** A fence from one point to another along x or y, in two-metre sections. */
function layFence(from: Pt, to: Pt, landscape: Landscape, where: string, errors: string[]): Placed[] {
  const asset = landscape.assets[FENCE];
  if (!asset) {
    errors.push(`${where}: needs the fence asset ${FENCE}`);
    return [];
  }
  const alongX = from[1] === to[1];
  if (!alongX && from[0] !== to[0]) {
    errors.push(`${where}: must run along x or y (from and to share a y or an x)`);
    return [];
  }
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const count = Math.max(1, Math.round(len / 2));
  const yaw = alongX ? 0 : 90;
  const options = asset.meta.variants.map((v, k) => ({ v, k })).filter(({ v }) => Math.round(v.yaw) === yaw);
  const out: Placed[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    out.push({
      asset: FENCE,
      variant: options[(i * 5 + Math.round(from[0] + from[1])) % options.length].k,
      x: from[0] + (to[0] - from[0]) * t,
      y: from[1] + (to[1] - from[1]) * t,
    });
  }
  return out;
}

/** Where a body walking from the start can reach the border band with the band itself not
 *  blocking (so only the wall's props stop it), or null if the walls hold. A flood fill at a
 *  quarter metre, for a body a little narrower than the slimmest character. */
function wallLeak(map: GameMap, start: Pt): Pt | null {
  const step = 0.25;
  const r = 0.27;
  const n = Math.round(map.size / step);
  const seen = new Uint8Array(n * n);
  const si = Math.floor(start[0] / step);
  const sj = Math.floor(start[1] / step);
  const queue = [sj * n + si];
  seen[queue[0]] = 1;
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q];
    const i = k % n;
    const j = (k - i) / n;
    const x = (i + 0.5) * step;
    const y = (j + 0.5) * step;
    if (map.inBand(x, y)) return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= n || nj >= n || seen[nj * n + ni]) continue;
      seen[nj * n + ni] = 1;
      if (map.isClear((ni + 0.5) * step, (nj + 0.5) * step, r, false)) queue.push(nj * n + ni);
    }
  }
  return null;
}

/** Where a body on a range's open foot can get behind its wall (more than a metre past its
 *  line, off the passes), or null if the walls hold. A flood fill over all the open ground in
 *  front of every wall, as wallLeak. */
function rangeLeak(map: GameMap, data: CompiledMap): Pt | null {
  // A range's depth behind its wall, or a rockfall's inside its chain, whichever is more.
  const range = rangeDepth(data);
  const fall = rockfallDepth(data);
  if (!range && !fall) return null;
  const depth = (x: number, y: number) => Math.max(range ? range(x, y) : -1e3, fall ? fall(x, y) : -1e3);
  const step = 0.25;
  const r = 0.27;
  const n = Math.round(map.size / step);
  const seen = new Uint8Array(n * n);
  const queue: number[] = [];
  const pass = (x: number, y: number) =>
    data.roads.some((rd) => rd.points.some((p, k) => k > 0 && segmentDistance(x, y, rd.points[k - 1], p).d < rd.width / 2 + PASS_CLEAR + 1));
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * step;
      const y = (j + 0.5) * step;
      const d = depth(x, y);
      // Seeds: open ground on a range's foot, a little in front of the wall.
      if (d > -3 && d < -1.5 && !map.inBand(x, y) && map.isClear(x, y, r, false)) {
        seen[j * n + i] = 1;
        queue.push(j * n + i);
      }
    }
  }
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q];
    const i = k % n;
    const j = (k - i) / n;
    const x = (i + 0.5) * step;
    const y = (j + 0.5) * step;
    if (depth(x, y) > 1 && !pass(x, y)) return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= n || nj >= n || seen[nj * n + ni]) continue;
      seen[nj * n + ni] = 1;
      // Only props and deep water stop it: the blocked field behind the wall is ignored.
      // Nor does it go into a border band: that is behind the rim's own wall (wallLeak).
      const qx = (ni + 0.5) * step;
      const qy = (nj + 0.5) * step;
      if (!map.inBand(qx, qy) && map.isClear(qx, qy, r, false)) queue.push(nj * n + ni);
    }
  }
  return null;
}

/** What each kind of border's wall is made of: solid props and how often each comes up.
 *  Every one blocks with a circle, so the chain's spacing can be worked out from the radii. */
const WALL_ITEMS: Record<(typeof BORDER_KINDS)[number], [string, number][]> = {
  forest: [
    ["prp_032", 4], ["prp_075", 2], ["prp_072", 2], ["prp_064", 1.5], ["prp_065", 1.5],
    ["prp_063", 1], ["prp_074", 1], ["prp_005", 1.2], ["prp_052", 0.8], ["prp_004", 0.6],
  ],
  rocks: [["prp_003", 5], ["prp_076", 2], ["prp_073", 2], ["prp_030", 0.6]],
  mountains: [["prp_003", 6], ["prp_076", 1], ["prp_073", 0.6]],
};
/** The widest opening between two neighbouring wall props, metres: well under a body's width
 *  (0.6 m), so nothing slips through. Some neighbours overlap instead. */
const WALL_GAP: [number, number] = [-0.3, 0.2];
/** What a wall is made of where it crosses shallow water. */
const WALL_STONE = "prp_003";
/** How far a wall's props stand behind the gap's edge, metres, at the ends beside a gap. */
const WALL_GAP_SET = 0.3;

/**
 * The wall along each closed (forest, rocks, mountains) edge: a continuous chain of solid
 * props (bushes, brambles, young trees, boulders) on the edge's wall line, whose blocking
 * circles leave no opening a body could pass. At a gap it turns out to the map's edge on
 * both sides, so the way through is walled in. It stops where another edge's wall takes over
 * at a corner, and in water too deep to wade (which blocks anyway).
 */
function layBorderWalls(
  edges: Record<Edge, EdgeInfo>,
  size: number,
  seed: number,
  origin: Pt,
  landscape: Landscape,
  map: GameMap,
  keepOut: WorldBox[],
  where: string,
  errors: string[],
): Placed[] {
  const out: Placed[] = [];
  const closed = EDGES.filter((e) => BORDER_KINDS.includes(edges[e].border as (typeof BORDER_KINDS)[number]));
  closed.forEach((edge, e) => {
    const kind = edges[edge].border as (typeof BORDER_KINDS)[number];
    const items = WALL_ITEMS[kind].filter(([id]) => {
      const ok = !!landscape.assets[id]?.meta.collision_radius;
      if (!ok) errors.push(`${where}: border wall needs the solid asset ${id}`);
      return ok;
    });
    if (!items.length) return;
    const total = items.reduce((t, [, w]) => t + w, 0);
    const rng = mulberry32(seed * 31 + 977 + e * 7919);
    const pick = () => {
      let r = rng() * total;
      for (const [id, w] of items) if ((r -= w) <= 0) return id;
      return items[items.length - 1][0];
    };
    // The line in (inward, along): each closed stretch between gaps, with a spur out to the
    // map's edge at every end that meets a gap.
    const gaps = [...edges[edge].gaps].sort((a, b) => a[0] - b[0]);
    const stretches: [number, number, boolean, boolean][] = [];
    let from = 0;
    let fromGap = false;
    for (const [a, b] of gaps) {
      if (a - WALL_GAP_SET > from) stretches.push([from, a - WALL_GAP_SET, fromGap, true]);
      from = Math.max(from, b + WALL_GAP_SET);
      fromGap = true;
    }
    if (from < size) stretches.push([from, size, fromGap, false]);
    // A stretch that runs into a corner where the other edge is open (another map is across
    // it there) turns out to the edge too, or a body could walk round its end.
    const openCorner = (along: number) => {
      const [x, y] = fromEdge(edge, 0, along, size);
      return EDGES.some((other) => {
        if (other === edge) return false;
        const c = edgeCoords(other, x, y, size);
        return Math.abs(c.inward) < 1e-6 && edges[other].gaps.some(([a, b]) => c.along >= a - 1 && c.along <= b + 1);
      });
    };
    for (const st of stretches) {
      if (st[0] <= 0 && openCorner(0)) st[2] = true;
      if (st[1] >= size && openCorner(size)) st[3] = true;
    }
    const line = (along: number) => bandLine(edge, along, origin) + (valueNoise(worldAlong(edge, along, origin) / 2.4, EDGES.indexOf(edge) * 5.3, WORLD_SEED + 79) - 0.5) * 1.1;
    for (const [s0, s1, spurStart, spurEnd] of stretches) {
      const path: Pt[] = [];
      const spur = (along: number, outward: boolean) => {
        const top = line(along);
        for (let d = 0; d <= top; d += 0.1) path.push(fromEdge(edge, outward ? top - d : d, along, size));
      };
      if (spurStart) spur(s0, false);
      for (let a = s0; a <= s1; a += 0.1) path.push(fromEdge(edge, line(a), a, size));
      if (spurEnd) spur(s1, true);
      // Walk the path, setting each prop down where it just meets the one before.
      let prev: { x: number; y: number; r: number } | null = null;
      let next = pick();
      let gap = WALL_GAP[0] + rng() * (WALL_GAP[1] - WALL_GAP[0]);
      for (const [x, y] of path) {
        // In a stream or the shallows the wall is stones, not bushes.
        if (map.waterAt(x, y) < 0.6 && landscape.assets[WALL_STONE]) next = WALL_STONE;
        const r = landscape.assets[next].meta.collision_radius!;
        if (prev && Math.hypot(x - prev.x, y - prev.y) < prev.r + r + gap) continue;
        // Where another closed edge's wall stands nearer its own edge, that wall covers it.
        const covered = closed.some((other) => {
          if (other === edge) return false;
          const c = edgeCoords(other, x, y, size);
          if (edges[other].gaps.some(([a, b]) => c.along >= a - BAND_BEHIND && c.along <= b + BAND_BEHIND)) return false;
          return c.inward < bandLine(other, c.along, origin) - BAND_BEHIND;
        });
        const deep = map.depthAt(x, y) >= 0.5 && !map.onDeck(x, y);
        const built = keepOut.some((b) => x > b.x0 - r && x < b.x1 + r && y > b.y0 - r && y < b.y1 + r);
        if (covered || deep || built) {
          prev = null;
          continue;
        }
        const base = baseVariants(landscape.assets[next].meta);
        out.push({ asset: next, variant: base[Math.floor(rng() * base.length)], x, y });
        prev = { x, y, r };
        next = pick();
        gap = WALL_GAP[0] + rng() * (WALL_GAP[1] - WALL_GAP[0]);
      }
      // A spur ends on the map's edge; when the last prop fell short of it, one more closes
      // the way round its outer end.
      const end = path[path.length - 1];
      if (spurEnd && prev && Math.hypot(end[0] - prev.x, end[1] - prev.y) > prev.r * 0.5) {
        const id = map.waterAt(end[0], end[1]) < 0.6 && landscape.assets[WALL_STONE] ? WALL_STONE : pick();
        const deep = map.depthAt(end[0], end[1]) >= 0.5 && !map.onDeck(end[0], end[1]);
        if (!deep) {
          const base = baseVariants(landscape.assets[id].meta);
          out.push({ asset: id, variant: base[Math.floor(rng() * base.length)], x: end[0], y: end[1] });
        }
      }
    }
  });
  return out;
}

/** What a mountain range's wall is made of (see layRangeWalls): boulders only, as a
 *  rockfall's chain (a bush among them shows the chain's line); the rockfall overlay and
 *  mountains_edge heap rock on both sides of it. Every one blocks with a circle. */
const RANGE_WALL_ITEMS: [string, number][] = [["prp_003", 1]];

/**
 * The wall at a mountain range's foot: a chain of solid props (boulders, mountain shrubs)
 * along its wall line (rangeDepth: about RANGE_REACH in from the open ground), whose circles
 * leave no opening a body could pass. In front of it the range's scree is open ground, among
 * the first fells; behind it the range is blocked. It breaks for the passes (the roads through
 * the range), for water too deep to wade, and for buildings.
 */
function layRangeWalls(
  data: CompiledMap,
  seed: number,
  landscape: Landscape,
  map: GameMap,
  keepOut: WorldBox[],
  where: string,
  errors: string[],
): Placed[] {
  const depth = rangeDepth(data);
  if (!depth) return [];
  return layChain(depth, RANGE_WALL_ITEMS, seed * 37 + 4241, data, landscape, map, keepOut, `${where}: range wall`, errors);
}

/** A rockfall's core's mean width, metres, when its source gives none. */
const DEFAULT_ROCKFALL_WIDTH = 6;
/** What the chain round a rockfall's core is made of: boulders only (a bush among them shows
 *  the chain's line). The rockfall rules heap rock on both sides of it. */
const ROCKFALL_WALL_ITEMS: [string, number][] = [["prp_003", 1]];

/** The chain round each rockfall's core (rockfallDepth's 0 line), as a range's wall: no
 *  opening a body could pass, broken only for roads, deep water and buildings. */
function layRockfallWalls(
  data: CompiledMap,
  seed: number,
  landscape: Landscape,
  map: GameMap,
  keepOut: WorldBox[],
  where: string,
  errors: string[],
): Placed[] {
  const depth = rockfallDepth(data);
  if (!depth) return [];
  return layChain(depth, ROCKFALL_WALL_ITEMS, seed * 41 + 7193, data, landscape, map, keepOut, `${where}: rockfall`, errors);
}

/** Solid props set down along the line where depth() crosses 0, each just meeting the one
 *  before, so no body can pass between them (a range's wall, a rockfall's chain). */
function layChain(
  depth: (x: number, y: number) => number,
  wallItems: [string, number][],
  seed: number,
  data: CompiledMap,
  landscape: Landscape,
  map: GameMap,
  keepOut: WorldBox[],
  where: string,
  errors: string[],
): Placed[] {
  const items = wallItems.filter(([id]) => {
    const ok = !!landscape.assets[id]?.meta.collision_radius;
    if (!ok) errors.push(`${where} needs the solid asset ${id}`);
    return ok;
  });
  if (!items.length) return [];
  const total = items.reduce((t, [, w]) => t + w, 0);
  const rng = mulberry32(seed);
  const pick = () => {
    let r = rng() * total;
    for (const [id, w] of items) if ((r -= w) <= 0) return id;
    return items[items.length - 1][0];
  };
  // The wall line: where depth() crosses 0, by marching squares at a quarter metre, the
  // segments then joined end to end into lines.
  const size = data.size;
  const h = 0.25;
  const n = Math.round(size / h) + 1;
  const v = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = depth(i * h, j * h);
  const key = (p: Pt) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;
  const ends = new Map<string, number[]>();
  const segs: [Pt, Pt][] = [];
  const cross = (i0: number, j0: number, i1: number, j1: number): Pt => {
    const a = v[j0 * n + i0];
    const b = v[j1 * n + i1];
    const t = a === b ? 0.5 : a / (a - b);
    return [(i0 + (i1 - i0) * t) * h, (j0 + (j1 - j0) * t) * h];
  };
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      // Corners: 0 (i, j), 1 (i+1, j), 2 (i+1, j+1), 3 (i, j+1); edges between them.
      const c = [v[j * n + i], v[j * n + i + 1], v[(j + 1) * n + i + 1], v[(j + 1) * n + i]];
      const pts: Pt[] = [];
      const corner = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      for (let e = 0; e < 4; e++) {
        const a = c[e];
        const b = c[(e + 1) % 4];
        if ((a > 0) !== (b > 0)) pts.push(cross(corner[e][0], corner[e][1], corner[(e + 1) % 4][0], corner[(e + 1) % 4][1]));
      }
      // Two crossings: one segment; four (a saddle): pair them as they come.
      for (let q = 0; q + 1 < pts.length; q += 2) {
        const s = segs.push([pts[q], pts[q + 1]]) - 1;
        for (const p of [pts[q], pts[q + 1]]) {
          const k = key(p);
          if (!ends.has(k)) ends.set(k, []);
          ends.get(k)!.push(s);
        }
      }
    }
  }
  const used = new Uint8Array(segs.length);
  const lines: Pt[][] = [];
  for (let s0 = 0; s0 < segs.length; s0++) {
    if (used[s0]) continue;
    used[s0] = 1;
    const line: Pt[] = [segs[s0][0], segs[s0][1]];
    // Grow from both ends.
    for (const back of [false, true]) {
      for (;;) {
        const tip = back ? line[0] : line[line.length - 1];
        const next = (ends.get(key(tip)) ?? []).find((s) => !used[s]);
        if (next === undefined) break;
        used[next] = 1;
        const [a, b] = segs[next];
        const far = key(a) === key(tip) ? b : a;
        if (back) line.unshift(far);
        else line.push(far);
      }
    }
    lines.push(line);
  }
  // Where the wall gives way: a pass (a road through the range), deep water, a building.
  const roads = data.roads;
  const open = (x: number, y: number, r: number) =>
    roads.some((rd) => rd.points.some((p, k) => k > 0 && segmentDistance(x, y, rd.points[k - 1], p).d < rd.width / 2 + PASS_CLEAR + r)) ||
    (map.depthAt(x, y) >= 0.5 && !map.onDeck(x, y)) ||
    keepOut.some((b) => x > b.x0 - r && x < b.x1 + r && y > b.y0 - r && y < b.y1 + r);
  const out: Placed[] = [];
  for (const line of lines) {
    // Resampled every 10 cm, then props set down where each just meets the one before.
    const path: Pt[] = [];
    for (let k = 1; k < line.length; k++) {
      const [ax, ay] = line[k - 1];
      const [bx, by] = line[k];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.1));
      for (let t = 0; t < steps; t++) path.push([ax + ((bx - ax) * t) / steps, ay + ((by - ay) * t) / steps]);
    }
    path.push(line[line.length - 1]);
    let prev: { x: number; y: number; r: number } | null = null;
    let next = pick();
    let gap = WALL_GAP[0] + rng() * (WALL_GAP[1] - WALL_GAP[0]);
    for (const [x, y] of path) {
      if (map.waterAt(x, y) < 0.6 && landscape.assets[WALL_STONE]) next = WALL_STONE;
      const r = landscape.assets[next].meta.collision_radius!;
      if (prev && Math.hypot(x - prev.x, y - prev.y) < prev.r + r + gap) continue;
      if (open(x, y, r)) {
        prev = null;
        continue;
      }
      const base = baseVariants(landscape.assets[next].meta);
      out.push({ asset: next, variant: base[Math.floor(rng() * base.length)], x, y });
      prev = { x, y, r };
      next = pick();
      gap = WALL_GAP[0] + rng() * (WALL_GAP[1] - WALL_GAP[0]);
    }
    // A wall that runs into the map's edge (the range goes on into the map across) ends with a
    // stone on the edge itself, so nobody slips round its end.
    const end = line[line.length - 1];
    const onEdge = Math.min(end[0], end[1], size - end[0], size - end[1]) < h;
    if (onEdge && prev && Math.hypot(end[0] - prev.x, end[1] - prev.y) > prev.r * 0.5 && !open(end[0], end[1], 0)) {
      const base = baseVariants(landscape.assets[WALL_STONE].meta);
      out.push({ asset: WALL_STONE, variant: base[Math.floor(rng() * base.length)], x: end[0], y: end[1] });
    }
  }
  return out;
}

/**
 * A dock from `from` to `to`, which must share an x or a y: a deck piece every metre and
 * pilings along its sides. Returns the walkable rectangle and the pieces, or null after an
 * error. (Bridges are layBridge's.)
 */
function layDock(from: Pt, to: Pt, landscape: Landscape, where: string, errors: string[]): { deck: Deck; pieces: Placed[] } | null {
  const alongX = from[1] === to[1];
  if (!alongX && from[0] !== to[0]) {
    errors.push(`${where}: must run straight along x or y (from and to share a y or an x)`);
    return null;
  }
  for (const id of [DECK, PILING]) {
    if (!landscape.assets[id]) {
      errors.push(`${where}: needs the waterfront kit asset ${id}; build it in sprite_generator`);
      return null;
    }
  }
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (len < 2) {
    errors.push(`${where}: is shorter than 2 m`);
    return null;
  }
  const yaw = alongX ? 0 : 90;
  const dir: Pt = [(to[0] - from[0]) / len, (to[1] - from[1]) / len];
  const across: Pt = [-dir[1], dir[0]];
  /** A variant of an asset at this yaw, chosen by position so builds repeat exactly. */
  const variant = (id: string, i: number) => {
    const all = landscape.assets[id].meta.variants.map((v, k) => ({ v, k }));
    const match = all.filter(({ v }) => Math.round(v.yaw) === yaw || id === PILING);
    return match[(i * 7 + Math.round(from[0] * 3 + from[1] * 5)) % match.length].k;
  };
  const count = Math.max(2, Math.round(len));
  const step = len / count;
  const half = DECK_WIDTH / 2;
  const at = (along: number, side: number): Pt => [from[0] + dir[0] * along + across[0] * side, from[1] + dir[1] * along + across[1] * side];
  const pieces: Placed[] = [];
  for (let i = 0; i < count; i++) {
    const [x, y] = at((i + 0.5) * step, 0);
    pieces.push({ asset: DECK, variant: variant(DECK, i), x, y });
  }
  // Pilings at the far corners and every few metres along both sides, out over the water.
  for (let along = len; along > 1.5; along -= 3) {
    for (const side of [-1, 1]) {
      const [px, py] = at(along - 0.15, side * (half + 0.05));
      pieces.push({ asset: PILING, variant: variant(PILING, Math.round(along) + side), x: px, y: py });
    }
  }
  const inset = 0.1;
  const ends = [at(0, 0), at(len, 0)];
  const x0 = Math.min(ends[0][0], ends[1][0]);
  const x1 = Math.max(ends[0][0], ends[1][0]);
  const y0 = Math.min(ends[0][1], ends[1][1]);
  const y1 = Math.max(ends[0][1], ends[1][1]);
  const deck = alongX
    ? { x0, x1, y0: y0 - half + inset, y1: y1 + half - inset }
    : { x0: x0 - half + inset, x1: x1 + half - inset, y0, y1 };
  return { deck, pieces };
}

/**
 * A bridge at any angle (a multiple of BRIDGE_STEP): a deck piece every metre, railings (wood)
 * or parapets (stone) along both sides, and a stone bridge's piers at its four corners. Returns
 * the walkable deck (stopping short of the sides) and the pieces, or null after an error.
 */
function layBridge(b: BridgeLine, landscape: Landscape, where: string, errors: string[]): { deck: Deck; pieces: Placed[] } | null {
  const kit = BRIDGE_KIT[b.kind];
  const ids = [kit.deck, kit.side, ...("pier" in kit ? [kit.pier] : [])];
  for (const id of ids) {
    if (!landscape.assets[id]) {
      errors.push(`${where}: needs the bridge kit asset ${id}; build it in sprite_generator`);
      return null;
    }
  }
  const len = Math.hypot(b.to[0] - b.from[0], b.to[1] - b.from[1]);
  if (len < 2) {
    errors.push(`${where}: is shorter than 2 m`);
    return null;
  }
  const angle = Math.round((Math.atan2(b.to[1] - b.from[1], b.to[0] - b.from[0]) * 180) / Math.PI);
  const dir: Pt = [(b.to[0] - b.from[0]) / len, (b.to[1] - b.from[1]) / len];
  const across: Pt = [-dir[1], dir[0]];
  /** A variant of an asset drawn at this angle (pieces repeat every `period` degrees), chosen
   *  by position so builds repeat exactly. */
  const variant = (id: string, i: number, period: number) => {
    // The sheet's yaws turn the other way from the game's angles (its y runs the other way).
    const yaw = (((-angle) % period) + period) % period;
    const all = landscape.assets[id].meta.variants.map((v, k) => ({ v, k }));
    const match = all.filter(({ v }) => Math.round(v.yaw) === yaw);
    if (!match.length) {
      errors.push(`${where}: ${id} has no variant at yaw ${yaw}`);
      return 0;
    }
    return match[(i * 7 + Math.round(b.from[0] * 3 + b.from[1] * 5)) % match.length].k;
  };
  const count = Math.max(2, Math.round(len));
  const step = len / count;
  const half = DECK_WIDTH / 2;
  const at = (along: number, side: number): Pt => [b.from[0] + dir[0] * along + across[0] * side, b.from[1] + dir[1] * along + across[1] * side];
  const pieces: Placed[] = [];
  for (let i = 0; i < count; i++) {
    const [x, y] = at((i + 0.5) * step, 0);
    pieces.push({ asset: kit.deck, variant: variant(kit.deck, i, 180), x, y });
    for (const side of [-1, 1]) {
      const [rx, ry] = at((i + 0.5) * step, side * (half - kit.sideIn));
      pieces.push({ asset: kit.side, variant: variant(kit.side, i * 2 + side, 180), x: rx, y: ry });
    }
  }
  if ("pier" in kit) {
    for (const along of [0.25, len - 0.25]) {
      for (const side of [-1, 1]) {
        const [px, py] = at(along, side * (half - kit.sideIn));
        pieces.push({ asset: kit.pier, variant: variant(kit.pier, Math.round(along) + side, 90), x: px, y: py });
      }
    }
  }
  const w = half - kit.inset;
  const corners = [at(0, -w), at(0, w), at(len, -w), at(len, w)];
  const deck: Deck = {
    x0: Math.min(...corners.map((c) => c[0])), x1: Math.max(...corners.map((c) => c[0])),
    y0: Math.min(...corners.map((c) => c[1])), y1: Math.max(...corners.map((c) => c[1])),
    ax: b.from[0], ay: b.from[1], bx: b.to[0], by: b.to[1], half: w,
  };
  return { deck, pieces };
}

/** A bridge must start and end on land and cross water; a dock runs from the shore out. */
function checkDeck(map: GameMap, from: Pt, to: Pt, bridge: boolean, where: string, errors: string[]) {
  let wettest = Infinity;
  for (let t = 0; t <= 1; t += 0.05) wettest = Math.min(wettest, map.waterAt(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t));
  const a = map.waterAt(from[0], from[1]);
  const b = map.waterAt(to[0], to[1]);
  if (wettest > -0.5) errors.push(`${where}: does not cross any water`);
  if (bridge && (a < 0 || b < 0)) errors.push(`${where}: both ends must be on land (from is ${a.toFixed(1)} m and to ${b.toFixed(1)} m from the water)`);
  if (!bridge && a < -0.5) errors.push(`${where}: from must be on the shore (it is ${(-a).toFixed(1)} m out in the water)`);
  if (!bridge && b > -0.5) errors.push(`${where}: to must be out in the water`);
}

/** Each ambush's sentry and foes are monsters, its spot is a spot, and every cave mouth it
 *  names is a placed structure with a door point from which the biggest of its foes can walk
 *  to the spot. Adds them to the compiled map. */
function checkAmbushes(where: string, src: NonNullable<MapSrc["ambush"]>, data: CompiledMap, map: GameMap, placeDoors: PlaceDoor[], errors: string[]) {
  const ids = new Set<string>();
  for (const a of src) {
    const at = `${where}: ambush ${a.id}`;
    if (ids.has(a.id)) errors.push(`${at}: two ambushes have this id`);
    ids.add(a.id);
    const foes = (a.foes ?? []).map((f) => ({ kind: f.kind, count: f.count ?? 1 }));
    let radius = 0.3;
    for (const kind of [a.sentry, ...foes.map((f) => f.kind)]) {
      const def = DEFS[kind as keyof typeof DEFS];
      if (!def || kind === "explorer") errors.push(`${at}: unknown kind ${JSON.stringify(kind)}`);
      else if (def.animal) errors.push(`${at}: ${kind} is an animal; an ambush is of monsters`);
      else radius = Math.max(radius, def.radius);
    }
    if (!foes.length) errors.push(`${at}: no foes`);
    const spot = data.spots[a.at];
    if (!spot) {
      errors.push(`${at}: no spot ${JSON.stringify(a.at)}`);
      continue;
    }
    if (!a.from?.length) errors.push(`${at}: no cave mouths (from)`);
    for (const cave of a.from ?? []) {
      const d = placeDoors.find((p) => p.id === cave);
      if (!d) {
        errors.push(`${at}: ${JSON.stringify(cave)} is no placed structure with a door point`);
        continue;
      }
      const mouth = map.nearestClear({ x: d.x - d.in.x * AMBUSH_MOUTH, y: d.y - d.in.y * AMBUSH_MOUTH }, radius);
      if (!map.findPath(mouth, { x: spot[0], y: spot[1] }, radius)) errors.push(`${at}: a ${radius} m body cannot walk from ${cave}'s mouth to ${a.at}`);
    }
    (data.ambushes ??= []).push({ id: a.id, sentry: a.sentry, at: a.at, from: a.from ?? [], foes, ...(a.until ? { until: a.until } : {}) });
  }
}

/** Each swarm is of monsters, in an interior, set off by something the game knows at a place one can walk to
 *  (with water there, if that is what does it), and its foes can walk there from where they come out, not
 *  far off. Adds them to the compiled map. */
function checkSwarms(where: string, src: NonNullable<MapSrc["swarm"]>, data: CompiledMap, map: GameMap, errors: string[]) {
  const ids = new Set<string>();
  for (const s of src) {
    const at = `${where}: swarm ${s.id}`;
    if (ids.has(s.id)) errors.push(`${at}: two swarms have this id`);
    ids.add(s.id);
    if (!data.interior) errors.push(`${at}: swarms are for caves and other interiors`);
    if (!["near", "door", "water", "back"].includes(s.when)) errors.push(`${at}: when is "near", "door", "water" or "back"`);
    const r = s.r ?? 3.5;
    const goal = map.nearestClear({ x: s.at[0], y: s.at[1] }, 0.4);
    if (Math.hypot(goal.x - s.at[0], goal.y - s.at[1]) > r) errors.push(`${at}: nobody can stand at ${s.at}`);
    if (!map.findPath({ x: data.start[0], y: data.start[1] }, goal, 0.3)) errors.push(`${at}: cannot be walked to`);
    if (s.when === "water" && map.depthAt(s.at[0], s.at[1]) < 0.1) errors.push(`${at}: no water at ${s.at}`);
    if (!s.say) errors.push(`${at}: say nothing of it (say)`);
    const foes = (s.foes ?? []).map((f) => ({ kind: f.kind, count: f.count ?? 1 }));
    if (!foes.length || !s.from?.length) errors.push(`${at}: needs foes, and where they come from`);
    for (const { kind } of foes) {
      const def = DEFS[kind as keyof typeof DEFS];
      if (!def || def.animal) {
        errors.push(`${at}: ${JSON.stringify(kind)} is no monster`);
        continue;
      }
      for (const [x, y] of s.from ?? []) {
        const way = map.findPath(map.nearestClear({ x, y }, def.radius), map.nearestClear(goal, def.radius), def.radius);
        if (!way) errors.push(`${at}: the ${kind} cannot walk from ${x}, ${y}`);
      }
    }
    (data.swarms ??= []).push({ id: s.id, when: s.when as "near", at: s.at, r, from: s.from ?? [], foes, ...(s.every ? { every: s.every } : {}), say: s.say, ...(s.until ? { until: s.until } : {}) });
  }
}

/** The map painted small, with its exits, start, spawns and views marked. */
function preview(terrain: Terrain, map: GameMap, data: CompiledMap, src: MapSrc, standing: Prop[]): HTMLCanvasElement {
  const { canvas, originX, originY } = terrain.overview(PREVIEW_STEP, standing);
  const ctx = canvas.getContext("2d")!;
  const at = (x: number, y: number) => {
    const s = worldToScreen(x, y);
    return [s.x / PREVIEW_STEP + originX, s.y / PREVIEW_STEP + originY] as const;
  };
  // The map's outline, then its exits in green.
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [x, y] of [[0, 0], [map.size, 0], [map.size, map.size], [0, map.size], [0, 0]] as Pt[]) ctx.lineTo(...at(x, y));
  ctx.stroke();
  ctx.strokeStyle = "#5cff7a";
  ctx.lineWidth = 4;
  for (const edge of EDGES) {
    for (const [a, b] of data.edges[edge].gaps) {
      ctx.beginPath();
      ctx.moveTo(...at(...fromEdge(edge, 0, a, map.size)));
      ctx.lineTo(...at(...fromEdge(edge, 0, b, map.size)));
      ctx.stroke();
    }
  }
  const dot = (x: number, y: number, colour: string, label: string) => {
    const [px, py] = at(x, y);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "bold 12px monospace";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    ctx.strokeText(label, px + 8, py + 4);
    ctx.fillText(label, px + 8, py + 4);
  };
  dot(data.start[0], data.start[1], "#ffd75e", "start");
  for (const s of data.spawns) dot(s.at[0], s.at[1], "#ff5a4a", `${s.kind} x${s.count}`);
  for (const v of src.view ?? []) dot(v.at[0], v.at[1], "#ffffff", v.name);
  for (const sp of src.spot ?? []) dot(sp.at[0], sp.at[1], "#7ad0ff", sp.name);
  ctx.font = "bold 18px monospace";
  ctx.fillStyle = "#f3ead0";
  ctx.strokeText(`${data.name} (${data.id})`, 12, 24);
  ctx.fillText(`${data.name} (${data.id})`, 12, 24);
  return canvas;
}

/** A close-up at game scale (zoom 1) around a point. */
async function closeUp(terrain: Terrain, standing: Prop[], at: Pt): Promise<HTMLCanvasElement> {
  const w = 960;
  const h = 600;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  const s = worldToScreen(at[0], at[1]);
  const left = s.x - w / 2;
  const top = s.y - h / 2;
  await terrain.ready(left, top, w, h);
  terrain.draw(ctx, left, top, w, h, 1);
  drawStanding(ctx, standing, left, top);
  return canvas;
}

/**
 * Links doors across maps: a building's door arrives at its interior's start, an interior's
 * way out a step outside the door of the place it names, and a placed way between levels (a
 * stair, a ladder) a step in front of the one at its other end.
 */
function linkDoors(compiled: { id: string; data: CompiledMap; map: GameMap; placeDoors: PlaceDoor[]; exits: { door: Door; place?: string }[] }[], errors: string[]) {
  const byId = new Map(compiled.map((c) => [c.id, c]));
  for (const c of compiled) {
    for (const door of c.data.doors) {
      // The grate over the sewers: its floors are made as the game runs (src/sewers.ts), so nothing to link.
      if (door.to === SEWERS.place) {
        door.sewer = "grate";
        continue;
      }
      const there = byId.get(door.to);
      if (!there) {
        errors.push(`map ${c.id}: a door leads to ${door.to}, which does not exist`);
        continue;
      }
      const exit = c.exits.find((e) => e.door === door);
      if (exit && exit.place === undefined) {
        // Interior to interior: arrive a step inside the other side's door back here.
        const back = there.exits.find((e) => e.door.to === c.id && e.place === undefined);
        if (!there.data.interior || !back) {
          errors.push(`map ${c.id}: a door with no place leads to ${door.to}, which needs a door (with no place) back`);
          continue;
        }
        const d = back.door;
        door.arrive = [Math.round((d.x - d.inX * 0.9) * 100) / 100, Math.round((d.y - d.inY * 0.9) * 100) / 100];
      } else if (exit) {
        const pd = there.placeDoors.find((d) => d.id === exit.place);
        if (!pd) {
          errors.push(`map ${c.id}: its way out names place ${exit.place}, which has no door in ${door.to}`);
          continue;
        }
        door.arrive = [Math.round((pd.x - pd.in.x * 0.7) * 100) / 100, Math.round((pd.y - pd.in.y * 0.7) * 100) / 100];
        // Out of the room the same way as out of the building: a door facing se (walked into
        // toward -x) is left by the room's se side (x = size), one facing sw by its sw side. A
        // building turned to face s may be left by either.
        const fx = -pd.in.x;
        const fy = -pd.in.y;
        const turned = Math.abs(fx) > 0.3 && Math.abs(fy) > 0.3;
        const agrees = turned ? (door.inX > 0 && fx > 0) || (door.inY > 0 && fy > 0) : Math.round(fx) === door.inX && Math.round(fy) === door.inY;
        if (!agrees) {
          const side = (x: number, y: number) => (x > 0.3 ? (y > 0.3 ? "s" : "se") : y > 0.3 ? "sw" : x < -0.3 ? "nw" : "ne");
          errors.push(`map ${c.id}: its way out leaves by its ${side(door.inX, door.inY)} side, but ${exit.place}'s door in ${door.to} faces ${side(fx, fy)}: move the room's door to that side (or mirror the room)`);
        }
      } else {
        // A placed door: a building's into its room, or a stair, ladder or grate, which comes out
        // of the placed door it names or, failing that, the one there that leads back here.
        const own = c.placeDoors.find((d) => d.door === door);
        const backs = there.placeDoors.filter((d) => d.to === c.id);
        const out = own?.place !== undefined ? there.placeDoors.find((d) => d.id === own.place) : backs[0];
        const from = `map ${c.id}: the door of ${own?.id ?? door.to}`;
        if (own?.place !== undefined && !out) errors.push(`${from} names place ${own.place}, which has no door in ${door.to}`);
        if (own?.place === undefined && backs.length > 1) errors.push(`${from} may come out of ${backs.map((d) => d.id ?? "one with no id").join(" or ")} in ${door.to}: name the one it does (place)`);
        if (!there.data.interior && !(c.data.interior && out)) errors.push(`${from} leads to ${door.to}, which is not an interior${c.data.interior ? ": name the place it comes out of" : ""}`);
        if (!backs.length && !there.exits.some((e) => e.door.to === c.id)) errors.push(`map ${c.id}: interior ${door.to} has no way out back to ${c.id}`);
        if (out) {
          const at: Pt = [Math.round((out.x - out.in.x * 0.7) * 100) / 100, Math.round((out.y - out.in.y * 0.7) * 100) / 100];
          if (!there.map.isClear(at[0], at[1], 0.3)) errors.push(`${from} comes out at ${JSON.stringify(at)} in ${door.to}, in front of ${out.id ?? "its door"}, which is blocked`);
          door.arrive = at;
        } else door.arrive = there.data.start;
      }
    }
  }
}

/**
 * Everything a pot or a quest wants can be had in the world: every ingredient, every thing a
 * recipe someone teaches puts in the pot, and every thing a quest asks to be brought comes from
 * a plant placed on some map, a tree to cut, a fish, or a creature spawned somewhere (butchered,
 * skinned or dropped), or lies in a chest. A quest may also want what a shop sells, and a pot
 * may take bought bread, cheese and smoked eel, but no recipe taught leans on them unless no
 * other mix will do (`teachRecipe`).
 */
function checkGathered(maps: { props: Prop[]; spawns: { kind: string }[]; loot: string[] }[], errors: string[]) {
  const from = new Map<string, string>();
  const has = (id: string, how: string) => from.has(id) || from.set(id, how);
  const placed = new Set(maps.flatMap((m) => m.props.map((p) => p.asset.meta.name)));
  for (const [name, p] of Object.entries(PLANTS)) if (placed.has(name)) for (const q of p.parts) has(q.item, `foraged from ${name}`);
  for (const [name, w] of Object.entries(WOOD)) {
    if (!placed.has(name)) continue;
    has("firewood", `cut from ${name}`);
    if (w.timber) has("sound_timber", `cut from ${name}`);
    if (w.yew) has("yew_stave", `cut from ${name}`);
  }
  for (const f of FISH) for (const id of [f.id, `prime_${f.id}`]) has(id, "fished");
  for (const kind of new Set(maps.flatMap((m) => m.spawns.map((s) => s.kind)))) {
    const d = DEFS[kind as keyof typeof DEFS];
    if (!d) continue;
    if (d.carcass?.meat) for (const id of [d.carcass.meat[0], `prime_${d.carcass.meat[0]}`]) has(id, `butchered from ${kind}`);
    if (d.carcass?.hide) for (const id of [d.carcass.hide, `prime_${d.carcass.hide}`]) has(id, `skinned from ${kind}`);
    for (const [id] of d.loot?.items ?? []) has(id, `dropped by ${kind}`);
  }
  // What any creature gives is a real item, one that lives on no map yet included.
  for (const [kind, d] of Object.entries(DEFS)) {
    for (const id of [...(d.loot?.items ?? []).map(([i]) => i), ...(d.carcass?.meat ? [d.carcass.meat[0]] : []), ...(d.carcass?.hide ? [d.carcass.hide] : [])]) {
      if (!ITEMS[id]) errors.push(`creatures: ${kind} gives unknown item ${id}`);
    }
  }
  for (const id of chestHolds(maps.flatMap((m) => m.loot))) has(id, "in a chest");
  for (const f of FIXED) has(f.item, `on level ${f.level} of the sewers`);
  const sold = new Set(Object.values(PEOPLE).flatMap((p) => p.shop?.sells.map((w) => w.item) ?? []));
  const bought = new Set(["loaf_of_bread", "wedge_of_cheese", "smoked_eel"]);
  for (const id of Object.keys(ITEMS)) {
    if (isIngredient(id) && !from.has(id) && !(bought.has(id) && sold.has(id))) errors.push(`gathering: ${id} goes in a pot but cannot be gathered, fished, butchered, skinned or dropped anywhere`);
  }
  for (const [q, def] of Object.entries(QUESTS)) {
    for (const [step, st] of Object.entries(def.steps)) {
      if (st.bring && !from.has(st.bring[0]) && !sold.has(st.bring[0])) errors.push(`gathering: quest ${q}/${step} wants ${st.bring[0]}, which is found nowhere and sold by no one`);
    }
  }
  for (const what of [...Object.keys(POTION_BASES).map((b) => `potion_${b}`), ...Object.keys(WRITTEN_RECIPES), ...Object.keys(DISHES)]) {
    for (const id of teachRecipe(what)?.items ?? []) {
      if (!from.has(id) && !bought.has(id)) errors.push(`gathering: the ${what} recipe taught wants ${id}, which cannot be gathered`);
    }
  }
}

/**
 * Every regular and strong potion recipe (WRITTEN_RECIPES) can be had: someone teaches it in
 * conversation (`recipe`), or its written recipe (`recipe_<id>`) is sold, given, dropped by a
 * creature that spawns somewhere, or lies in a chest.
 */
function checkWritten(maps: { spawns: { kind: string }[]; loot: string[] }[], errors: string[]) {
  const had = new Set<string>();
  const effect = (e: Effect | undefined) => {
    if (e?.recipe) had.add(e.recipe);
    const g = e?.give && (typeof e.give === "string" ? e.give : e.give[0]);
    if (g?.startsWith("recipe_")) had.add(g.slice(7));
  };
  for (const p of Object.values(PEOPLE)) {
    for (const w of p.shop?.sells ?? []) if (w.item.startsWith("recipe_")) had.add(w.item.slice(7));
    for (const n of Object.values(p.talk.nodes)) {
      effect(n.do);
      for (const o of n.options ?? []) effect(o.do);
    }
  }
  for (const kind of new Set(maps.flatMap((m) => m.spawns.map((s) => s.kind)))) {
    for (const [id] of DEFS[kind as keyof typeof DEFS]?.loot?.items ?? []) if (id.startsWith("recipe_")) had.add(id.slice(7));
  }
  for (const id of chestHolds(maps.flatMap((m) => m.loot))) if (id.startsWith("recipe_")) had.add(id.slice(7));
  for (const id of Object.keys(WRITTEN_RECIPES)) {
    if (!had.has(id)) errors.push(`recipes: the ${id} recipe is taught, sold, given, dropped and kept in a chest nowhere`);
  }
}

/** The sewers' data (data/sewers.ts): every creature, prop, plant and tier it names is real, every level has a
 *  theme with foes to draw from, and what quests want kept there is theirs, on the level their text says. */
function checkSewers(assets: Landscape["assets"], errors: string[]) {
  const say = (e: string) => errors.push(`sewers: ${e}`);
  for (const id of sewerAssets()) if (!assets[id]) say(`no prop ${id}`);
  const life = sewerLife();
  for (const k of life.kinds) if (!DEFS[k as keyof typeof DEFS]) say(`no creature ${k}`);
  for (const id of life.plants) if (assets[id] && !PLANTS[assets[id].meta.name]) say(`${id} (${assets[id].meta.name}) is foraged there, but is no plant`);
  for (const t of life.tiers) if (!CHEST_LOOT[t]) say(`no tier of treasure ${t}`);
  for (const level of [...Array.from({ length: 60 }, (_, i) => i + 1), 75, 100, 150, 200, 500]) {
    for (const [name, t] of Object.entries(THEMES)) {
      // A theme is drawn on any level near its own; one that common must have somebody at home.
      if (level < t.levels.peak - t.levels.spread * 1.5 || (level > t.levels.peak + t.levels.spread * 1.5 && level <= 60)) continue;
      if (!foesAt(name, level).some(([f, w]) => w > 0 && !f.wet)) say(`nothing lives in ${name} at level ${level}`);
    }
    for (let seed = 0; seed < 8; seed++) {
      if (!THEMES[themeOf(seed, level)]) say(`level ${level} has no theme`);
      if (isBossLevel(level) && !DEFS[bossOf(seed, level).kind as keyof typeof DEFS]) say(`level ${level} has no boss`);
    }
    for (const best of [false, true]) if (!CHEST_LOOT[tierOf(level, best)]) say(`level ${level} has chests of no tier (${tierOf(level, best)})`);
  }
  for (const f of FIXED) {
    const step = QUESTS[f.quest]?.steps[f.step];
    if (!ITEMS[f.item]) say(`level ${f.level} keeps ${f.item}, which is no item`);
    if (!step) say(`level ${f.level} keeps ${f.item} for ${f.quest}/${f.step}, which is no step of a quest`);
    else if (step.bring?.[0] !== f.item) say(`quest ${f.quest}/${f.step} does not ask for the ${f.item} kept for it`);
    else if (!new RegExp(`\\blevel ${f.level}\\b`).test(step.text)) say(`quest ${f.quest}/${f.step} does not say that its ${f.item} is on level ${f.level}`);
  }
}

/** The chests' lists and tiers name real items, with sensible numbers. */
function checkChests(errors: string[]) {
  for (const [chest, items] of Object.entries(CHEST_CONTENTS)) for (const [id] of items) if (!ITEMS[id]) errors.push(`chests: ${chest} holds ${id}, which is no item`);
  for (const [tier, t] of Object.entries(CHEST_LOOT)) {
    if (!(t.coins[0] >= 0 && t.coins[1] >= t.coins[0])) errors.push(`chests: tier ${tier}: coins must be [least, most]`);
    if (!(t.draws >= 0) || (t.draws > 0 && !t.items.length)) errors.push(`chests: tier ${tier}: draws nothing`);
    for (const [id, weight, qty] of tierItems(t)) {
      if (!ITEMS[id]) errors.push(`chests: tier ${tier} holds ${id}, which is no item`);
      if (!(weight > 0) || (qty !== undefined && !(qty >= 1))) errors.push(`chests: tier ${tier}: ${id} needs a weight above 0 and a number of 1 or more`);
    }
  }
}

/** src/data/plant_counts.ts: how many of each plant the maps place (attributes.ts reads it for
 *  an ingredient's scarcity). */
function plantCountsFile(props: Prop[]): string {
  const n = new Map(Object.keys(PLANTS).map((name) => [name, 0]));
  for (const p of props) if (n.has(p.asset.meta.name)) n.set(p.asset.meta.name, n.get(p.asset.meta.name)! + 1);
  const body = [...n].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([name, k]) => `  ${JSON.stringify(name)}: ${k},\n`).join("");
  return `// Written by the map compiler (npm run maps, tools/compile.ts): how many of each plant (PLANTS in
// plants.ts, by prop name) the maps place, for an ingredient's scarcity (attributes.ts).
// Don't edit by hand.

export const PLANT_COUNTS: Record<string, number> = {
${body}};
`;
}

/**
 * How much of the work one page does (tools/maps.mjs runs several at once). Every page compiles
 * and checks the maps, since they need each other; `part` of `of` draws its share of the pictures,
 * and part 0 alone gives the data files and the overworld (all it draws, if there are others). `only`: a draft of a few maps, compiled and drawn by
 * themselves with none of the checks between maps, people and quests.
 */
interface Share {
  part: number;
  of: number;
  only?: string[];
}

async function compileAll(input: Input, share: Share = { part: 0, of: 1 }) {
  const { part, of, only } = share;
  const began = performance.now();
  const lap = (what: string) => log.push(`time: ${what} by ${((performance.now() - began) / 1000).toFixed(1)} s`);
  const errors: string[] = [];
  const warnings: string[] = [];
  const files: OutFile[] = [];
  const log: string[] = [];
  const landscape = await loadLandscape();
  await landscape.need();
  await loadPaces();
  if (!landscape.ground) errors.push("landscape: no ground swatches; build them in sprite_generator first");
  // Conversations: broken links between nodes and unknown items (src/people/).
  for (const e of checkPeople()) errors.push(`people: ${e}`);
  // Foraging: every plant a real prop, every part a real item (src/forage.ts).
  for (const e of checkPlants(new Set(Object.values(landscape.assets).map((a) => a.meta.name)), new Set(Object.keys(ITEMS)))) errors.push(`forage: ${e}`);
  errors.push(...checkRocks(landscape, Object.keys(input.maps)));
  errors.push(...checkSmelting(), ...checkForms());
  for (const [id, d] of Object.entries(FIXTURE_ITEMS)) if (!landscape.assets[d.fixture!.asset]) errors.push(`fixtures: ${id} stands as ${d.fixture!.asset}, which is not built`);
  for (const e of checkRecipes()) errors.push(e);
  for (const e of checkAttributes()) errors.push(e);
  for (const [id, src] of Object.entries(input.maps)) {
    if (src.interior && input.world.maps[id]) errors.push(`map ${id}: an interior cannot be placed in world.toml`);
    if (!src.interior && !input.world.maps[id]) errors.push(`map ${id}: not placed in world.toml`);
  }
  for (const id of Object.keys(input.world.maps)) if (!input.maps[id]) errors.push(`world: map ${id} has no maps/${id}.toml`);
  if (!input.maps[input.world.start.map]) errors.push(`world: start map ${input.world.start.map} does not exist`);
  const near = neighbours(input.world, input.maps, errors);

  const { grow } = input;
  if (grow && !grow.assets.includes("all")) {
    // Named by id or by what it is called; only what some rule grows can be grown.
    const grows = new Set(Object.values(resolveRules(input.scatter.rules).rules).flatMap((r) => r.items.map((i) => i.asset)));
    grow.assets = grow.assets.flatMap((want) => {
      const ids = [...grows].filter((a) => a === want || landscape.assets[a]?.meta.name.toLowerCase() === want.toLowerCase());
      if (!ids.length) errors.push(`--grow: no rule in maps/scatter.toml grows ${JSON.stringify(want)}`);
      return ids;
    });
  }

  const pieces: {
    id: string;
    canvas: HTMLCanvasElement;
    left: number;
    top: number;
    data: CompiledMap;
    standing: Prop[];
  }[] = [];
  const compiled: (ReturnType<typeof compileMap> & { id: string; src: MapSrc; ms: number })[] = [];
  for (const [id, src] of Object.entries(input.maps)) {
    if (!input.world.maps[id] && !src.interior) continue;
    if (only && !only.includes(id)) continue;
    const t0 = performance.now();
    compiled.push({ id, src, ...compileMap(id, src, input, landscape, near[id] ?? {}, errors, warnings), ms: performance.now() - t0 });
  }
  if (only) {
    const repin = grow || input.clear;
    for (const { id, src, map, data, props, grown } of compiled) {
      if (repin && !src.interior) {
        const text = writePlants(id, grown, (a) => landscape.assets[a].meta.name);
        if (text === input.plants[id]) continue;
        files.push({ path: `maps/plants/${id}.txt`, text });
        const count = (list: Placed[]) => (grow && !grow.assets.includes("all") ? list.filter((p) => grow.assets.includes(p.asset)) : list).length;
        log.push(`${id}: ${count(readPlants(input.plants[id] ?? "", id, []))} before, ${count(grown)} now`);
      }
      if (!repin || compiled.length <= 4) await drawMap(id, src, map, data, props, landscape, files);
    }
    return { errors, warnings, files, log: [...log, ...compiled.map((c) => `${c.id}: ${c.data.props.length / 4} props, ${c.data.doors.length} doors, ${Math.round(c.ms)} ms`)] };
  }
  lap("maps compiled");
  // The player's buildings made larger go by the names of the rooms they take the place of. Their doors are linked
  // among the larger ones first, and then all the others among themselves.
  for (const c of compiled) if (c.src.larger) c.data.id = c.src.larger;
  const asBought = compiled.filter((c) => !c.src.larger);
  const grown = new Map(compiled.filter((c) => c.src.larger).map((c) => [c.src.larger!, c]));
  for (const id of grown.keys()) if (!input.maps[id]) errors.push(`map ${grown.get(id)!.id}: larger = ${JSON.stringify(id)}, which is no map`);
  const linked: string[] = [];
  linkDoors(asBought.map((c) => (grown.has(c.id) ? { ...grown.get(c.id)!, id: c.id } : c)), linked);
  linkDoors(asBought, linked);
  errors.push(...new Set(linked));
  checkTwins(asBought.filter((c) => c.src.interior), errors);
  files.push({ path: "src/data/plant_counts.ts", text: plantCountsFile(compiled.flatMap((c) => c.props)) });
  checkChests(errors);
  checkSewers(landscape.assets, errors);
  const lootOf = (c: { data: CompiledMap }) => c.data.named.flatMap((n) => n.loot ?? []);
  // The sewers have no map of their own, but what lives and lies there is there for the taking.
  const life = sewerLife();
  const below = { props: life.plants.map((id) => ({ asset: landscape.assets[id] }) as Prop), spawns: life.kinds.map((kind) => ({ kind })), loot: life.tiers };
  checkGathered([...compiled.map((c) => ({ props: c.props, spawns: c.data.spawns, loot: lootOf(c) })), below], errors);
  checkWritten([...compiled.map((c) => ({ spawns: c.data.spawns, loot: lootOf(c) })), below], errors);
  files.push({ path: "src/data/trade_routes.ts", text: tradeRoutesFile(compiled.filter((c) => !c.src.interior).map((c): RouteMap => {
    const props = new Map<string, number>();
    for (const p of c.props) props.set(p.asset.meta.name, (props.get(p.asset.meta.name) ?? 0) + 1);
    const d = c.data as unknown as RouteMap;
    return { ...d, id: c.id, props, walk: (x, y) => c.map.isWalkable(x, y) };
  }), input.world.label ?? [], warnings) });

  lap("maps checked");
  for (const [i, { id, src, data, map, props, ms }] of compiled.entries()) {
    const t0 = performance.now() - ms;
    files.push({ path: `public/assets/maps/${id}.json`, text: JSON.stringify(data) });
    const mine = of === 1 || (part > 0 && i % (of - 1) === part - 1);
    const terrain = mine ? await drawMap(id, src, map, data, props, landscape, files) : null;
    // The overworld is one picture: part 0 paints every map's piece of it.
    if (!src.interior && part === 0) {
      pieces.push({ id, data, standing: standingOf(props), ...(terrain ?? new Terrain(map, landscape.ground, props, landscape.shadowOpacity)).overworldPiece(OVERWORLD_STEP) });
    }
    const solid = props.filter((p) => p.blockers?.length).length;
    log.push(`${id}: ${data.props.length / 4} props (${solid} solid), ${data.roads.length} roads, ${data.rivers.length} rivers, ` +
      `${data.doors.length} doors, ` +
      `exits ${EDGES.flatMap((e) => data.edges[e].neighbours.map((n) => `${e}->${n.to}`)).join(" ") || "none"}, ` +
      `${Math.round(performance.now() - t0)} ms`);
  }
  lap("maps drawn");

  // Seams: where neighbours disagree along a shared edge, and a close-up of each along it.
  const seams = seamsOf(compiled.map((c) => ({ id: c.id, data: c.data, map: c.map, props: c.props })));
  warnings.push(...checkSeams(seams));
  const terrains = new Map<string, Terrain>();
  const terrainOf = (m: SeamMap) => {
    let t = terrains.get(m.id);
    if (t) terrains.delete(m.id);
    else t = new Terrain(m.map, landscape.ground, m.props, landscape.shadowOpacity);
    terrains.set(m.id, t);
    // A few kept, the least recently used let go (each holds its painted chunks).
    for (const id of terrains.keys()) if (terrains.size > 4) terrains.delete(id);
    return t;
  };
  // Each part draws a run of them side by side in the list, which share their maps.
  const run = (k: number) => (of === 1 ? k * seams.length : Math.floor((seams.length * Math.max(0, k - 1)) / (of - 1)));
  for (const s of seams.slice(run(part), run(part + 1))) {
    files.push({ path: `output/maps/seams/${s.a.id}_${s.edge}_${s.b.id}.png`, png: pngOf(await seamPreview(s, terrainOf)) });
  }
  terrains.clear();
  lap("seams drawn");
  if (part > 0) return { errors, warnings, files: files.filter((f) => f.png), log };
  log.push(`seams: ${seams.length} shared stretches, previews in output/maps/seams/`);

  // The overworld: every map's ground placed at its world position (Terrain.overworldPiece:
  // transparent outside its own diamond, so it never covers a neighbour); then every
  // map's standing props in one depth order, so trees at a shared edge overlap correctly.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pieces) {
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]] as Pt[]) {
      const s = worldToScreen(p.data.origin[0] + x * p.data.size, p.data.origin[1] + y * p.data.size);
      minX = Math.min(minX, s.x / OVERWORLD_STEP);
      minY = Math.min(minY, s.y / OVERWORLD_STEP);
      maxX = Math.max(maxX, s.x / OVERWORLD_STEP);
      maxY = Math.max(maxY, s.y / OVERWORLD_STEP);
    }
  }
  const margin = 40;
  const ow = document.createElement("canvas");
  ow.width = Math.ceil(maxX - minX + margin * 2);
  ow.height = Math.ceil(maxY - minY + margin * 2);
  const octx = ow.getContext("2d")!;
  octx.fillStyle = "#16323f";
  octx.fillRect(0, 0, ow.width, ow.height);
  // A whole number of pixels, so each map's piece (painted on this same pixel grid) lands on
  // whole pixels: every pixel comes from the one map its centre is in, with no seam.
  const originX = Math.round(margin - minX);
  const originY = Math.round(margin - minY);
  for (const p of pieces) octx.drawImage(p.canvas, p.left + originX, p.top + originY);
  const everyProp = pieces.flatMap((p) =>
    p.standing.map((prop) => ({ prop, x: prop.pos.x + p.data.origin[0], y: prop.pos.y + p.data.origin[1] })),
  );
  everyProp.sort((a, b) => a.x + a.y - (b.x + b.y));
  octx.imageSmoothingEnabled = true;
  // From copies of the atlases on canvases: how Chrome shrinks an image depends on how it was
  // drawn before, and the picture must come out the same however the work is shared.
  const copies = new Map<CanvasImageSource, HTMLCanvasElement>();
  const copyOf = (image: ImageBitmap | HTMLCanvasElement) => {
    let c = copies.get(image);
    if (!c) {
      copies.set(image, (c = document.createElement("canvas")));
      c.width = image.width;
      c.height = image.height;
      c.getContext("2d")!.drawImage(image, 0, 0);
    }
    return c;
  };
  for (const { prop, x, y } of everyProp) {
    const v = prop.variant;
    const s = worldToScreen(x, y);
    const from = pictureOf(prop.asset, v)!;
    octx.drawImage(
      copyOf(from.image), from.x, from.y, v.w, v.h,
      (s.x - v.anchor[0]) / OVERWORLD_STEP + originX, (s.y - v.anchor[1]) / OVERWORLD_STEP + originY,
      v.w / OVERWORLD_STEP, v.h / OVERWORLD_STEP,
    );
  }
  files.push({ path: "public/assets/maps/overworld.png", png: pngOf(ow) });
  lap("overworld drawn");
  // Every map's ways to other maps and its named spots, so people can walk their day across
  // maps (schedule.ts); and every day checked against them.
  const places: WorldIndex["places"] = {};
  const larger: NonNullable<WorldIndex["larger"]> = {};
  const worked = { files: 0, plants: 0, fishing: 0, bytes: 0, most: 0 };
  for (const { id, src, data, map, props, roadCrossings } of compiled) {
    const links: WorldIndex["places"][string]["links"] = data.doors.map((d) => ({ to: d.to, at: [d.x, d.y] as Pt }));
    const parts = partsOf(map);
    for (const e of EDGES) {
      // Where the roads cross into each neighbour; failing a road, the clear ground nearest
      // the middle of the stretch it shares, on the main part of the map if any is.
      for (const n of data.edges[e].neighbours) {
        const roads = roadCrossings[e].filter((along) => along >= n.from && along <= n.until);
        for (const along of roads) links.push({ to: n.to, at: fromEdge(e, 1.5, along, data.size) });
        if (roads.length) continue;
        const mid = (n.from + n.until) / 2;
        const half = (n.until - n.from) / 2 - 2;
        const clear: Pt[] = [];
        for (let off = 0; off <= half; off += 2) {
          for (const a of off ? [mid + off, mid - off] : [mid]) {
            const [x, y] = fromEdge(e, 1.5, a, data.size);
            if (map.isClear(x, y, 0.4)) clear.push([x, y]);
          }
        }
        const at = clear.find((p) => partAt(map, parts, p) === 1) ?? clear[0];
        if (at) links.push({ to: n.to, at });
      }
    }
    // Where the ground is cut in parts, which of them each way out is on.
    const on = links.map((l) => partAt(map, parts, l.at));
    if (new Set(on).size > 1) {
      links.forEach((l, i) => (l.part = on[i]));
      log.push(`${id}: in parts: ${[...new Set(on)].sort().map((p) => links.filter((l) => l.part === p).map((l) => l.to).join(", ")).join(" | ")}`);
    }
    // What the company's people work by when the map is not loaded (src/workdata.ts).
    if (worksOn(data)) {
      const work = workData(map, data, props, links, parts);
      const text = JSON.stringify(work);
      const found = checkWork(text, data, props, links, Object.fromEntries((input.maps[id].spot ?? []).map((sp) => [sp.name, sp.at])));
      errors.push(...found.errors);
      warnings.push(...found.warnings);
      files.push({ path: `public/assets/maps/work/${id}.json`, text });
      worked.files++;
      worked.plants += Object.values(work.plants).reduce((n, l) => n + l.length / 3, 0);
      worked.fishing += work.fishing.length;
      worked.bytes += text.length;
      worked.most = Math.max(worked.most, text.length);
    }
    const labels = Object.fromEntries((withRings(input.maps[id]).spot ?? []).filter((sp) => sp.label).map((sp) => [sp.name, sp.label!]));
    // Where each kind of creature lives, for the quest marks on the overworld map (game.ts).
    const lairs: Record<string, Pt[]> = {};
    // (Not those that come only once a quest is done: nobody is sent after them.)
    for (const s of data.spawns) if (!s.after) (lairs[s.kind] ??= []).push([Math.round(s.at[0]), Math.round(s.at[1])]);
    const place = {
      name: data.name, links, spots: data.spots, ...(Object.keys(labels).length ? { labels } : {}), ...(data.interior ? { interior: true } : {}),
      ...(Object.keys(lairs).length ? { lairs } : {}),
    };
    if (src.larger) larger[src.larger] = { ...place, start: data.start };
    else places[id] = place;
  }
  // The sewers are a place with no map: every floor made there goes by this one, and it is marked at the grate.
  const grate = pieces.find((p) => p.id === SEWERS.town)?.data.doors.find((d) => d.sewer === "grate");
  if (!grate) errors.push(`map ${SEWERS.town}: no placed grate leads to "${SEWERS.place}" (src/data/sewers.ts)`);
  places[SEWERS.place] = { name: SEWERS.name, links: [{ to: SEWERS.town, at: [0, 0] }], spots: { grate: [0, 0] }, interior: true };
  log.push(`work data: ${worked.files} maps, ${worked.plants} plants and trees, ${worked.fishing} fishing places, ${Math.round(worked.bytes / 1024)} KB (the largest ${Math.round(worked.most / 1024)} KB)`);
  const days = checkDays(places);
  for (const e of days) errors.push(`people: ${e}`);
  for (const e of checkDays({ ...places, ...larger }, true)) if (!days.includes(e)) errors.push(`people, with the player's buildings made larger: ${e}`);
  for (const e of checkInns()) errors.push(`people: ${e}`);
  errors.push(...checkQuestPlaces(places), ...checkQuestDeaths());
  // The towns' census (src/data/towns.ts): houses with interiors, beds with sleepers, the shops each needs.
  const town = census(input.maps, landscape);
  errors.push(...town.errors, ...checkBuildings(input.maps, landscape));
  log.push(...town.report);
  files.push({
    path: "public/assets/maps/world.json",
    text: JSON.stringify({
      start: input.world.start,
      maps: Object.fromEntries(pieces.map((p) => [p.id, { name: p.data.name, origin: p.data.origin, size: p.data.size }])),
      overworld: {
        image: "overworld.png", step: OVERWORLD_STEP, originX, originY,
        labels: (input.world.label ?? []).map((l) => ({ name: l.name, at: l.at, kind: l.kind ?? "feature", ...(l.angle ? { angle: l.angle } : {}) })),
      },
      places, larger,
    }, null, 1),
  });
  lap("all");
  return { errors, warnings, files, log };
}

const standingOf = (props: Prop[]) => props.filter((p) => !p.asset.meta.decor && !p.asset.meta.deck);

/** A map's previews: the whole map, and a close-up at each [[view]]. */
async function drawMap(id: string, src: MapSrc, map: GameMap, data: CompiledMap, props: Prop[], landscape: Landscape, files: OutFile[]): Promise<Terrain> {
  const terrain = new Terrain(map, landscape.ground, props, landscape.shadowOpacity);
  files.push({ path: `output/maps/${id}_overview.png`, png: pngOf(preview(terrain, map, data, src, props.filter((p) => !p.asset.meta.decor))) });
  for (const v of src.view ?? []) files.push({ path: `output/maps/${id}_${v.name}.png`, png: pngOf(await closeUp(terrain, standingOf(props), v.at)) });
  return terrain;
}

declare global {
  interface Window {
    compileMaps?: (input: Input, share?: Share) => ReturnType<typeof compileAll>;
  }
}
window.compileMaps = compileAll;
