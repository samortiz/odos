// The world map: built from a compiled map file (see mapdata.ts). A tile grid drives
// pathfinding; walkability is tested against the smooth water depth, the border band, decks
// and prop obstacles, so shorelines are organic instead of blocky.
//
// Water shallower than WADE_DEPTH can be waded, slowly; deeper water blocks. Docks and
// bridges are deck rectangles that are walkable over any water. Ground sets the speed too:
// roads are faster, mud slower (speedAt), and pathfinding weighs each cell by it.
//
// Props that block movement are blockers: circles (tree trunks, boulders, a mountain's feet)
// and boxes (walls, fences, gates, buildings). They block the points inside them and mark
// cells Blocked for pathfinding: a circle its centre's cell and every cell whose centre it
// covers, a box every cell whose centre lies within BOX_REACH of it. A blocker can be removed again (a gate swinging open), so cells
// count their blockers rather than being overwritten.

import type { Vec2 } from "./iso";
import { type CompiledMap, deckDistance, MASSIF, type Fields, NO_ROAD, NO_WATER, nearest, sample, waterFeatures } from "./mapdata";
import { DEEP_WATER, type FishingSpot, type Haunt, OUT_FROM_BANK, type Waters } from "./rpg";

export enum Tile {
  /** Water too deep to wade. */
  Water = 0,
  Grass = 1,
  /** Dry ground holding a prop that blocks movement. */
  Blocked = 2,
  /** Shallow water: walkable, slowly. */
  Wade = 3,
}

const passable = (t: Tile) => t === Tile.Grass || t === Tile.Wade;
/** Passable for a swimmer (a duck, an otter): deep water too. */
const swimmable = (t: Tile) => passable(t) || t === Tile.Water;

export interface Circle {
  kind: "circle";
  x: number;
  y: number;
  r: number;
}

export interface Box {
  kind: "box";
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A box turned on the ground: centre, unit axis u (v is u turned a quarter), half sizes. */
export interface TurnedBox {
  kind: "turned";
  x: number;
  y: number;
  ux: number;
  uy: number;
  hu: number;
  hv: number;
}

export type Blocker = Circle | Box | TurnedBox;

/** Is a point inside a turned box, grown by `grow` metres on every side? */
function insideTurned(b: TurnedBox, x: number, y: number, grow = 0): boolean {
  const dx = x - b.x;
  const dy = y - b.y;
  return Math.abs(dx * b.ux + dy * b.uy) < b.hu + grow && Math.abs(-dx * b.uy + dy * b.ux) < b.hv + grow;
}

const NONE: readonly Blocker[] = [];

/** A box blocks the cells whose centres are this close to it, metres. */
const BOX_REACH = 0.45;

/** How far (cells) a path may stop short of a goal that stands in something solid (a bed, a
 *  counter): the nearest cell beside it that can be walked to. */
const NEAR_GOAL = 3;

/** Water shallower than this (metres deep) can be waded. */
export const WADE_DEPTH = 0.5;
/** Speed, as a share of normal, wading, on a road, and on ground materials named here. */
const WADE_SPEED = 0.55;
/** How far a bridge's sides (railings, parapets) reach out past its walkable deck, metres:
 *  nothing walks or wades through them, only on and off at the ends. */
const RAIL_WIDTH = 0.45;
const ROAD_SPEED = 1.15;
const GROUND_SPEED: Record<string, number> = { mud: 0.75 };
/** The fastest ground, for an A* heuristic that never overestimates. */
const FASTEST = ROAD_SPEED;
/** How far past an open edge a body may step before the next map loads, metres. */

export { fbm, hash2, mulberry32, valueNoise } from "./noise";

// ---------- map ----------

export class GameMap {
  readonly size: number;
  readonly seed: number;
  readonly tiles: Uint8Array;
  /** Pathfinding cost per cell: 1 / its speed. */
  private readonly costs: Float32Array;
  /** Cell costs for bodies with their own paces in water and on land (CharacterDef.paces),
   *  by "water/land": worked out the first time one asks. */
  private readonly paceCosts = new Map<string, Float32Array>();
  readonly spawn: Vec2;
  private readonly groundSpeed: number[];
  /** Blockers to test points against, by cell: circles in their centre's cell, boxes in
   *  every cell they overlap. */
  private readonly blockers: (Blocker[] | undefined)[];
  /** How many blockers mark each cell Blocked. */
  private readonly blockCount: Uint16Array;
  /** The cells each blocker marked, to unmark when it is removed. */
  private readonly marked = new Map<Blocker, { cells: number[]; tests: number[] }>();

  constructor(
    readonly data: CompiledMap,
    readonly fields: Fields,
  ) {
    const size = data.size;
    this.size = size;
    this.seed = data.seed;
    this.groundSpeed = data.materials.map((m) => GROUND_SPEED[m] ?? 1);
    this.tiles = new Uint8Array(size * size);
    this.costs = new Float32Array(size * size);
    for (let ty = 0; ty < size; ty++) {
      for (let tx = 0; tx < size; tx++) {
        const x = tx + 0.5;
        const y = ty + 0.5;
        const k = ty * size + tx;
        const deck = this.onDeck(x, y);
        const depth = this.depthAt(x, y);
        this.tiles[k] = deck
          ? Tile.Grass
          : this.onRail(x, y) && depth < WADE_DEPTH
            ? Tile.Blocked
            : depth >= WADE_DEPTH
            ? Tile.Water
            : this.bandAt(x, y)
              ? Tile.Blocked
              : depth > 0.05
                ? Tile.Wade
                : Tile.Grass;
        this.costs[k] = 1 / this.speedAt(x, y);
      }
    }
    this.spawn = { x: data.start[0], y: data.start[1] };
    this.blockers = new Array(size * size); // a cell's list is made when a blocker first needs it
    this.blockCount = new Uint16Array(size * size);
  }

  /** Signed distance to water, metres: negative in the water. */
  waterAt(x: number, y: number): number {
    return sample(this.fields.water, this.fields.n, x, y);
  }

  /** Water depth, metres (0 on land). */
  depthAt(x: number, y: number): number {
    return sample(this.fields.depth, this.fields.n, x, y);
  }

  /** The water nearest a point, to fish: what kind it is and its name; null far from any. */
  watersAt(x: number, y: number): { kind: Waters; name: string } | null {
    const id = nearest(this.fields.waterId, this.fields.n, x, y);
    if (id === NO_WATER) return null;
    const f = waterFeatures(this.data)[id];
    const kind = f?.fish ?? "lake";
    return { kind, name: f?.name ?? `the ${kind}` };
  }

  /**
   * What a cast at a point lies in (rpg.ts, FishingSpot; pressure is left at 0 for the game to
   * fill): the water there and any other within a few metres of it (where two meet), how far
   * out from the bank, and its haunts. A river's middle (over three quarters of its centre
   * depth) is fast water and its edge slack, as is any lake or marsh; a deck within a couple
   * of metres gives shade. Null away from water.
   */
  fishingSpot(x: number, y: number): FishingSpot | null {
    const here = this.watersAt(x, y);
    if (!here) return null;
    const features = waterFeatures(this.data);
    const f = this.fields;
    const id = nearest(f.waterId, f.n, x, y);
    const depth = this.depthAt(x, y);
    const offshore = Math.max(0, -sample(f.water, f.n, x, y));
    const waters: Waters[] = [here.kind];
    const names: string[] = [here.name];
    // Other waters close by: a ring of samples round the float.
    for (const r of [3, 6]) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r;
        if (!this.contains(sx, sy) || sample(f.water, f.n, sx, sy) >= 0) continue;
        const other = nearest(f.waterId, f.n, sx, sy);
        if (other === NO_WATER || other === id) continue;
        const name = features[other]?.name ?? `the ${features[other]?.fish ?? "lake"}`;
        if (names.includes(name)) continue;
        names.push(name);
        waters.push(features[other]?.fish ?? "lake");
      }
    }
    const haunts: Haunt[] = [];
    if (depth >= DEEP_WATER) haunts.push("deep");
    if (offshore >= OUT_FROM_BANK) haunts.push("out");
    if (names.length > 1) haunts.push("meeting");
    const river = id < this.data.rivers.length ? this.data.rivers[id] : undefined;
    if (river && (here.kind === "river" || here.kind === "brook")) haunts.push(depth >= 0.75 * river.depth ? "fast" : "slack");
    else if (here.kind === "lake" || here.kind === "marsh") haunts.push("slack");
    if (this.data.decks.some((d) => deckDistance(d, x, y) <= 2)) haunts.push("cover");
    return { waters, names, depth, offshore, haunts, pressure: 0 };
  }

  /** Is a point on a dock or bridge? */
  onDeck(x: number, y: number): boolean {
    for (const d of this.data.decks) {
      if (x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1 && deckDistance(d, x, y) <= 0) return true;
    }
    return false;
  }

  /** Is a point in a bridge's side (a railing or parapet, along its length either side of
   *  the deck)? Docks have none. */
  onRail(x: number, y: number): boolean {
    for (const d of this.data.decks) {
      if (d.half === undefined) continue;
      if (x < d.x0 - RAIL_WIDTH || x > d.x1 + RAIL_WIDTH || y < d.y0 - RAIL_WIDTH || y > d.y1 + RAIL_WIDTH) continue;
      const dx = d.bx! - d.ax!, dy = d.by! - d.ay!;
      const len = Math.hypot(dx, dy) || 1;
      const t = ((x - d.ax!) * dx + (y - d.ay!) * dy) / len;
      const s = Math.abs(((x - d.ax!) * dy - (y - d.ay!) * dx) / len);
      if (t > 0 && t < len && s > d.half && s < d.half + RAIL_WIDTH) return true;
    }
    return false;
  }

  /** Walking speed here as a share of normal: slower wading and in mud, faster on roads. */
  speedAt(x: number, y: number): number {
    if (this.onDeck(x, y)) return 1;
    if (this.depthAt(x, y) > 0.05) return WADE_SPEED;
    const f = this.fields;
    if (nearest(f.road, f.n, x, y) !== NO_ROAD) return ROAD_SPEED;
    return this.groundSpeed[nearest(f.ground, f.n, x, y)] ?? 1;
  }

  /** The rock a cave is cut in, or the dark round a room: nothing flies over it (the ground outdoors is all open sky). */
  inRock(x: number, y: number): boolean {
    return !!this.data.interior && this.bandAt(x, y);
  }

  private bandAt(x: number, y: number): boolean {
    return nearest(this.fields.blocked, this.fields.n, x, y) > 0;
  }

  /** Is a point inside the map (not past an edge)? */
  contains(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x <= this.size && y <= this.size;
  }

  /** A circle that blocks movement, such as a tree trunk. */
  addObstacle(x: number, y: number, r: number): Blocker {
    const b: Circle = { kind: "circle", x, y, r };
    // Tested in every cell it overlaps; it blocks its centre's cell (a trunk) and every cell
    // whose centre it covers (a mountain's foot).
    const tests: number[] = [];
    const cells: number[] = [];
    const centre = this.cellIndex(Math.floor(x), Math.floor(y));
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) {
      for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
        const k = this.cellIndex(tx, ty);
        if (k < 0) continue;
        tests.push(k);
        if (k === centre || (tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2 < r * r) cells.push(k);
      }
    }
    this.register(b, tests, cells);
    return b;
  }

  /** A box that blocks movement (a wall, a fence, a building's footprint), metres. */
  addBox(x0: number, y0: number, x1: number, y1: number): Blocker {
    const b: Box = { kind: "box", x0, y0, x1, y1 };
    const tests: number[] = [];
    const cells: number[] = [];
    for (let ty = Math.floor(y0); ty <= Math.floor(y1); ty++) {
      for (let tx = Math.floor(x0); tx <= Math.floor(x1); tx++) {
        const k = this.cellIndex(tx, ty);
        if (k >= 0) tests.push(k);
      }
    }
    for (let ty = Math.floor(y0 - BOX_REACH); ty <= Math.floor(y1 + BOX_REACH); ty++) {
      for (let tx = Math.floor(x0 - BOX_REACH); tx <= Math.floor(x1 + BOX_REACH); tx++) {
        const cx = tx + 0.5;
        const cy = ty + 0.5;
        if (cx < x0 - BOX_REACH || cx > x1 + BOX_REACH || cy < y0 - BOX_REACH || cy > y1 + BOX_REACH) continue;
        const k = this.cellIndex(tx, ty);
        if (k >= 0) cells.push(k);
      }
    }
    this.register(b, tests, cells);
    return b;
  }

  /** A turned box that blocks movement (a building facing south). */
  addTurnedBox(x: number, y: number, ux: number, uy: number, hu: number, hv: number): Blocker {
    const b: TurnedBox = { kind: "turned", x, y, ux, uy, hu, hv };
    const reach = Math.abs(ux) * hu + Math.abs(uy) * hv; // half the bounding box, each way
    const reachY = Math.abs(uy) * hu + Math.abs(ux) * hv;
    const tests: number[] = [];
    const cells: number[] = [];
    for (let ty = Math.floor(y - reachY - 1); ty <= Math.floor(y + reachY + 1); ty++) {
      for (let tx = Math.floor(x - reach - 1); tx <= Math.floor(x + reach + 1); tx++) {
        const k = this.cellIndex(tx, ty);
        if (k < 0) continue;
        // Test points in every cell the box might touch; block cells whose centre is near it.
        if (insideTurned(b, tx + 0.5, ty + 0.5, 0.75)) tests.push(k);
        if (insideTurned(b, tx + 0.5, ty + 0.5, BOX_REACH)) cells.push(k);
      }
    }
    this.register(b, tests, cells);
    return b;
  }

  /** Takes a blocker away again (a gate opening). */
  removeBlocker(b: Blocker): void {
    const m = this.marked.get(b);
    if (!m) return;
    for (const k of m.tests) this.blockers[k] = this.blockers[k]?.filter((o) => o !== b);
    for (const k of m.cells) this.blockCount[k]--;
    this.marked.delete(b);
  }

  private register(b: Blocker, tests: number[], cells: number[]): void {
    for (const k of tests) (this.blockers[k] ??= []).push(b);
    for (const k of cells) this.blockCount[k]++;
    this.marked.set(b, { cells, tests });
  }

  private cellIndex(tx: number, ty: number): number {
    return tx < 0 || ty < 0 || tx >= this.size || ty >= this.size ? -1 : ty * this.size + tx;
  }

  /** Blockers tested in a cell, for debug drawing. */
  blockersIn(tx: number, ty: number): readonly Blocker[] {
    const k = this.cellIndex(tx, ty);
    return k < 0 ? NONE : (this.blockers[k] ?? NONE);
  }

  private insideObstacle(x: number, y: number): boolean {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    for (let ty = cy - 1; ty <= cy + 1; ty++) {
      for (let tx = cx - 1; tx <= cx + 1; tx++) {
        for (const o of this.blockersIn(tx, ty)) {
          if (o.kind === "circle") {
            if ((x - o.x) ** 2 + (y - o.y) ** 2 < o.r * o.r) return true;
          } else if (o.kind === "turned") {
            if (insideTurned(o, x, y)) return true;
          } else if (x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1) return true;
        }
      }
    }
    return false;
  }

  /** Does something solid stand here to stop an arrow (a tree, a wall, a fence)? Water and
   *  the open ground do not. */
  blocksArrow(x: number, y: number): boolean {
    return this.insideObstacle(x, y);
  }

  /** Can a body stand at this point? Never past the map's edge (the map across answers for
   *  that ground: World). band = false
   *  leaves the border band out, to test that the props walling it off hold by themselves. */
  isWalkable(x: number, y: number, band = true, swim = false): boolean {
    if (!this.contains(x, y)) return false;
    if (this.onDeck(x, y)) return !this.insideObstacle(x, y);
    // A bridge's side: nothing gets through, but a swimmer passes under it in deep water.
    if (this.onRail(x, y) && !(swim && this.depthAt(x, y) >= WADE_DEPTH)) return false;
    // A swimmer may go into water of any depth; walkers only wade the shallows.
    return (swim || this.depthAt(x, y) < WADE_DEPTH) && !(band && this.bandAt(x, y)) && !this.insideObstacle(x, y);
  }

  /** Walkable with a little clearance around the point (for bodies with a radius). swim lets
   *  a swimmer through deep water. */
  isClear(x: number, y: number, r: number, band = true, swim = false): boolean {
    return (
      this.isWalkable(x, y, band, swim) &&
      this.isWalkable(x + r, y, band, swim) &&
      this.isWalkable(x - r, y, band, swim) &&
      this.isWalkable(x, y + r, band, swim) &&
      this.isWalkable(x, y - r, band, swim)
    );
  }

  /** Is this point in the border band (behind a closed edge's wall)? */
  inBand(x: number, y: number): boolean {
    const v = nearest(this.fields.blocked, this.fields.n, x, y);
    return v > 0 && v !== MASSIF;
  }

  /** Straight-line walkability test, sampled every 0.25 m. */
  lineClear(a: Vec2, b: Vec2, r: number, swim = false): boolean {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(d / 0.25));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.isClear(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, r, true, swim)) return false;
    }
    return true;
  }

  /** The nearest clear point to p, searching outward in rings. */
  nearestClear(p: Vec2, r: number): Vec2 {
    if (this.contains(p.x, p.y) && this.isClear(p.x, p.y, r)) return p;
    for (let ring = 0.5; ring < 24; ring += 0.5) {
      for (let a = 0; a < 16; a++) {
        const q = { x: p.x + Math.cos((a / 16) * Math.PI * 2) * ring, y: p.y + Math.sin((a / 16) * Math.PI * 2) * ring };
        if (this.contains(q.x, q.y) && this.isClear(q.x, q.y, r)) return q;
      }
    }
    return { ...this.spawn };
  }

  tileAt(tx: number, ty: number): Tile {
    if (tx < 0 || ty < 0 || tx >= this.size || ty >= this.size) return Tile.Water;
    const k = ty * this.size + tx;
    const t = this.tiles[k] as Tile;
    return this.blockCount[k] > 0 && passable(t) ? Tile.Blocked : t;
  }

  /**
   * A* over the tile grid (8-way, no corner cutting), followed by string
   * pulling so paths are straight lines rather than tile staircases.
   * Returns world-space waypoints, excluding the start, or null if unreachable.
   *
   * The grid is first searched only through cells whose centre has room for the body (its
   * radius clear of every trunk, wall and fence), so the path does not lead into a gap too
   * narrow to pass, where the walker would stick; if that finds no way, through any open cell.
   *
   * `paces` weighs the cells by a body's own speed in water and on land instead of the
   * ground's (a giant leech: water quick, land slow), so it goes round by water where it can.
   */
  findPath(from: Vec2, to: Vec2, radius: number, swim = false, paces?: { water: number; land: number }): Vec2[] | null {
    return findPathIn(this, from, to, radius, swim, paces);
  }

  /** Pathfinding cost per cell (1 / its speed), or by a body's own paces in water and on land
   *  (CharacterDef.paces), worked out the first time one asks. */
  costArray(paces?: { water: number; land: number }): Float32Array {
    if (!paces) return this.costs;
    const key = `${paces.water}/${paces.land}`;
    let costs = this.paceCosts.get(key);
    if (!costs) {
      const n = this.size;
      costs = new Float32Array(n * n);
      for (let k = 0; k < n * n; k++) costs[k] = 1 / (this.depthAt((k % n) + 0.5, Math.floor(k / n) + 0.5) > 0.05 ? paces.water : paces.land);
      this.paceCosts.set(key, costs);
    }
    return costs;
  }
}

/** What a path search runs over: a square of `size` x `size` tiles, its own coordinates from
 *  its (0, 0) corner. A GameMap, or a window of the world across regions (world.ts). */
export interface PathSpace {
  readonly size: number;
  tileAt(tx: number, ty: number): Tile;
  costArray(paces?: { water: number; land: number }): Float32Array;
  isClear(x: number, y: number, r: number, band?: boolean, swim?: boolean): boolean;
  lineClear(a: Vec2, b: Vec2, r: number, swim?: boolean): boolean;
  speedAt(x: number, y: number): number;
  depthAt(x: number, y: number): number;
}

/**
 * A* over a space's tile grid (8-way, no corner cutting), followed by string pulling so paths
 * are straight lines rather than tile staircases. Returns waypoints in the space's
 * coordinates, excluding the start, or null if unreachable.
 *
 * The grid is first searched only through cells whose centre has room for the body (its
 * radius clear of every trunk, wall and fence), so the path does not lead into a gap too
 * narrow to pass, where the walker would stick; if that finds no way, through any open cell.
 *
 * `paces` weighs the cells by a body's own speed in water and on land instead of the
 * ground's (a giant leech: water quick, land slow), so it goes round by water where it can.
 */
export function findPathIn(space: PathSpace, from: Vec2, to: Vec2, radius: number, swim = false, paces?: { water: number; land: number }): Vec2[] | null {
  return search(space, from, to, radius, swim, true, paces) ?? search(space, from, to, radius, swim, false, paces);
}

/** Whether a point is in water, for paces (CharacterDef.paces). */
function wet(space: PathSpace, x: number, y: number): boolean {
  return space.depthAt(x, y) > 0.05;
}

/** The share of a straight line from a to b that lies in water. */
function lineWet(space: PathSpace, a: Vec2, b: Vec2): number {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5));
  let n = 0;
  for (let i = 0; i <= steps; i++) if (wet(space, a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) n++;
  return n / (steps + 1);
}

/** The slowest ground along a straight line, sampled every half metre. */
function lineSpeed(space: PathSpace, a: Vec2, b: Vec2): number {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5));
  let slowest = Infinity;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    slowest = Math.min(slowest, space.speedAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t));
  }
  return slowest;
}

function search(space: PathSpace, from: Vec2, to: Vec2, radius: number, swim: boolean, roomy: boolean, paces?: { water: number; land: number }): Vec2[] | null {
  const n = space.size;
  const costs = space.costArray(paces);
  const fastest = paces ? Math.max(paces.water, paces.land) : FASTEST;
  // A swimmer can cross deep water (never past the space's edge).
  const tileOpen = (tx: number, ty: number) =>
    tx >= 0 && ty >= 0 && tx < n && ty < n && (swim ? swimmable : passable)(space.tileAt(tx, ty));
  // The pooled scratch arrays (begun below, after any flood for a blocked goal, which uses
  // them too): a cell's entries count only when stamped with this search's mark.
  const sc = scratch(n);
  const { roomMark, room, gMark, g, came, closed } = sc;
  let mark = 0;
  // Room for the body at a cell's centre, worked out once a cell (1 yes, 2 no).
  let ends = [-1, -1];
  const open = (tx: number, ty: number) => {
    if (!tileOpen(tx, ty)) return false;
    if (!roomy) return true;
    const k = ty * n + tx;
    if (k === ends[0] || k === ends[1]) return true;
    if (roomMark[k] !== mark) {
      roomMark[k] = mark;
      room[k] = space.isClear(tx + 0.5, ty + 0.5, radius, true, swim) ? 1 : 2;
    }
    return room[k] === 1;
  };
  const sx = Math.floor(from.x);
  const sy = Math.floor(from.y);
  let gx = Math.floor(to.x);
  let gy = Math.floor(to.y);
  // The point asked for, when the search must end in a cell beside it: walked to at the last
  // if a straight line reaches it from there (a door beside a stair, the keeper's place
  // behind a counter), as the cell grid is coarser than the furniture.
  let last: Vec2 | null = null;
  if (!tileOpen(gx, gy)) {
    // Into a thing that blocks (a bed, the far side of a counter): the nearest cell beside it
    // that can be got to from here, not one walled off behind other furniture; failing that,
    // the nearest open cell at all.
    const near = nearestReachable(space, Math.floor(from.x), Math.floor(from.y), gx, gy, tileOpen, NEAR_GOAL) ?? nearestPassable(space, gx, gy);
    if (!near) return null;
    [gx, gy] = near;
    const cell = { x: gx + 0.5, y: gy + 0.5 };
    if (space.isClear(to.x, to.y, radius, true, swim) && space.lineClear(cell, to, radius, swim)) last = to;
    to = cell;
  }
  if (sx === gx && sy === gy) return last ? [to, last] : [to];

  mark = sc.begin();
  const start = sy * n + sx;
  const goal = gy * n + gx;
  ends = [start, goal];  // the walker is already at one, and asked for the other
  const cost = (i: number) => (gMark[i] === mark ? g[i] : Infinity);
  const heap = sc.heap;
  heap.clear();
  const h = (i: number) => {
    const dx = Math.abs((i % n) - gx);
    const dy = Math.abs(Math.floor(i / n) - gy);
    return (dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy)) / fastest;
  };
  g[start] = 0;
  gMark[start] = mark;
  came[start] = -1;
  heap.push(start, h(start));
  let found = false;
  let looked = 0;
  while (heap.size > 0) {
    const cur = heap.pop();
    // A search this long may be for a goal that is cut off (an islet in a fen): looked into once,
    // from the goal's side, before the whole map is gone through for nothing.
    if (++looked === POCKET_AFTER && cutOff(n, start, goal, open)) return null;
    if (cur === goal) {
      found = true;
      break;
    }
    if (closed[cur] === mark) continue;
    closed[cur] = mark;
    const cx = cur % n;
    const cy = Math.floor(cur / n);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (!open(nx, ny)) continue;
        if (dx && dy && (!open(cx + dx, cy) || !open(cx, cy + dy))) continue;
        const ni = ny * n + nx;
        if (closed[ni] === mark) continue;
        const step = g[cur] + (dx && dy ? Math.SQRT2 : 1) * (costs[cur] + costs[ni]) * 0.5;
        if (step < cost(ni)) {
          g[ni] = step;
          gMark[ni] = mark;
          came[ni] = cur;
          heap.push(ni, step + h(ni));
        }
      }
    }
  }
  if (!found) return null;

  const cells: Vec2[] = [];
  for (let c = goal; c !== start && c !== -1; c = came[c]) {
    cells.push({ x: (c % n) + 0.5, y: Math.floor(c / n) + 0.5 });
  }
  cells.reverse();
  cells[cells.length - 1] = to;

  // String pulling: skip waypoints that have a clear straight line, as long as the line
  // is not much slower than the cells it replaces (it must not cut through water or mud
  // that A* went round; leaving a road for grass is fine).
  const speeds = cells.map((c) => space.speedAt(c.x, c.y));
  const out: Vec2[] = [];
  let anchor = from;
  let i = 0;
  while (i < cells.length) {
    let j = cells.length - 1;
    const ok = (j: number) => {
      let slowest = space.speedAt(anchor.x, anchor.y);
      for (let k = i; k <= j; k++) slowest = Math.min(slowest, speeds[k]);
      // A swimmer is not slowed by water, so only clearance matters for it. One with its own
      // paces must not cut across land the search went round by water.
      if (paces) {
        let allWet = wet(space, anchor.x, anchor.y);
        for (let k = i; k <= j && allWet; k++) allWet = wet(space, cells[k].x, cells[k].y);
        return space.lineClear(anchor, cells[j], radius, swim) && (!allWet || lineWet(space, anchor, cells[j]) >= 0.999);
      }
      return space.lineClear(anchor, cells[j], radius, swim) && (swim || lineSpeed(space, anchor, cells[j]) >= slowest * 0.85);
    };
    while (j > i && !ok(j)) j--;
    out.push(cells[j]);
    anchor = cells[j];
    i = j + 1;
  }
  if (last) out.push(last);
  return out;
}

/** Cells a search goes through before it asks whether the goal is cut off, and the most cells a
 *  pocket of ground may have to be found so. */
const POCKET_AFTER = 400;
const POCKET_MAX = 400;

/** Whether the goal lies in a small pocket of open ground that the start is not in: a flood out
 *  from the goal, by the search's own steps, that comes to an end without meeting the start. */
function cutOff(n: number, start: number, goal: number, open: (tx: number, ty: number) => boolean): boolean {
  const seen = new Set([goal]);
  for (const cur of seen) {
    if (cur === start || seen.size > POCKET_MAX) return false;
    const cx = cur % n;
    const cy = Math.floor(cur / n);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || !open(cx + dx, cy + dy)) continue;
        if (dx && dy && (!open(cx + dx, cy) || !open(cx, cy + dy))) continue;
        seen.add((cy + dy) * n + cx + dx);  // walked in turn: a Set gives what is added while it is gone through
      }
    }
  }
  return true;
}

/** The open cell nearest a blocked goal (within `reach` cells of it) that can be walked to
 *  from (sx, sy), found by flooding out from there; null if none is that near. */
function nearestReachable(space: PathSpace, sx: number, sy: number, gx: number, gy: number, open: (tx: number, ty: number) => boolean, reach: number): [number, number] | null {
  const n = space.size;
  if (!open(sx, sy) || Math.max(Math.abs(sx - gx), Math.abs(sy - gy)) > 80) return null;
  // The nearest any open cell lies to the goal (within reach): the flood stops once it gets
  // there, and is not begun if there is none. (Flooding on to the 80-cell bound every time
  // cost every creature chasing a player who stood in a blocked cell, by a trunk or a fence,
  // a whole-map search each time it looked for a way again.)
  let floor = Infinity;
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const d = dx * dx + dy * dy;
      if (d < floor && d <= reach * reach + 0.5 && open(gx + dx, gy + dy)) floor = d;
    }
  }
  if (floor === Infinity) return null;
  const sc = scratch(n);
  const mark = sc.begin();
  const seen = sc.closed;
  const queue = sc.queue;
  queue.length = 0;
  queue.push(sy * n + sx);
  seen[queue[0]] = mark;
  let best: [number, number] | null = null;
  let bestD = reach * reach + 0.5;
  for (let q = 0; q < queue.length; q++) {
    const cx = queue[q] % n;
    const cy = Math.floor(queue[q] / n);
    const d = (cx - gx) ** 2 + (cy - gy) ** 2;
    if (d < bestD) {
      bestD = d;
      best = [cx, cy];
      if (d <= floor) break;
    }
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= n || ny >= n || seen[ny * n + nx] === mark) continue;
        // Only as far out as the goal could still be near: a short walk, not the whole map.
        if (Math.abs(nx - gx) > 80 || Math.abs(ny - gy) > 80 || !open(nx, ny)) continue;
        if (dx && dy && (!open(cx + dx, cy) || !open(cx, cy + dy))) continue;
        seen[ny * n + nx] = mark;
        queue.push(ny * n + nx);
      }
    }
  }
  return best;
}

function nearestPassable(space: PathSpace, tx: number, ty: number): [number, number] | null {
  for (let r = 1; r < 24; r++) {
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (passable(space.tileAt(tx + dx, ty + dy))) {
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            best = [tx + dx, ty + dy];
          }
        }
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * Scratch arrays for searches on an n x n grid, made once per grid size and reused by every
 * search: a cell's entry counts only when stamped with the current search's mark (`begin`),
 * so a search neither allocates nor clears them. Searches never nest (a search's own helpers
 * that need scratch, nearestReachable, run before it begins), so one set per size is enough.
 */
class Scratch {
  private mark = 0;
  readonly gMark: Uint32Array;
  readonly g: Float32Array;
  readonly came: Int32Array;
  /** Closed cells in the A* search; cells seen in nearestReachable's flood. */
  readonly closed: Uint32Array;
  readonly roomMark: Uint32Array;
  readonly room: Uint8Array;
  readonly heap = new MinHeap();
  readonly queue: number[] = [];

  constructor(n: number) {
    const count = n * n;
    this.gMark = new Uint32Array(count);
    this.g = new Float32Array(count);
    this.came = new Int32Array(count);
    this.closed = new Uint32Array(count);
    this.roomMark = new Uint32Array(count);
    this.room = new Uint8Array(count);
  }

  /** Starts a search: a fresh mark, after which every cell reads as untouched. */
  begin(): number {
    if (++this.mark === 0xffffffff) {
      this.mark = 1;
      this.gMark.fill(0);
      this.closed.fill(0);
      this.roomMark.fill(0);
    }
    return this.mark;
  }
}

const scratches = new Map<number, Scratch>();

/** Scratch for an n x n grid: one set per power of two at least n, as world windows
 *  (world.ts) come in many sizes. */
function scratch(n: number): Scratch {
  let size = 16;
  while (size < n) size *= 2;
  let s = scratches.get(size);
  if (!s) scratches.set(size, (s = new Scratch(size)));
  return s;
}

class MinHeap {
  private items: number[] = [];
  private prio: number[] = [];
  get size() {
    return this.items.length;
  }
  clear() {
    this.items.length = 0;
    this.prio.length = 0;
  }
  push(item: number, p: number) {
    const a = this.items;
    const pr = this.prio;
    a.push(item);
    pr.push(p);
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (pr[parent] <= pr[i]) break;
      [a[i], a[parent]] = [a[parent], a[i]];
      [pr[i], pr[parent]] = [pr[parent], pr[i]];
      i = parent;
    }
  }
  pop(): number {
    const a = this.items;
    const pr = this.prio;
    const top = a[0];
    const lastItem = a.pop()!;
    const lastP = pr.pop()!;
    if (a.length > 0) {
      a[0] = lastItem;
      pr[0] = lastP;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && pr[l] < pr[m]) m = l;
        if (r < a.length && pr[r] < pr[m]) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        [pr[i], pr[m]] = [pr[m], pr[i]];
        i = m;
      }
    }
    return top;
  }
}
