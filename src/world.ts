// The world: the regions (compiled maps, each a region-local GameMap) and every spatial question
// about them, asked in world metres (docs/architecture.md).
//
// The rest of the game talks to the World, never to a GameMap, for walking, water, paths and
// lines of sight. The World finds the region under a point, translates the point into that
// region's coordinates, and hands the question to its GameMap, translating any points in the
// answer back. GameMap stays a region-local engine, as the map compiler uses it.
//
// Every position the game holds (characters, props, piles, the camera, paths) is in world
// metres, and so is every position saved (a save's, piles, chests moved, horses). An outdoor
// region stands at its map's origin (world.json); an interior, a place of its own, at (0, 0).
// Region-local coordinates are left to the compiled map data, the GameMap and the terrain
// inside a region, and to the journal's places (which go with the map data): the Region
// converts at that boundary, and gives the map data the game reads (doors, spots, spawns, the
// start) in world metres.
//
// Outdoors, the regions around the player are placed (streamed in by the game, section 8 of the
// design): the one the player is in (`here`) and its neighbours within PLACED_RADIUS. Each
// answers for its own ground, so walking, water and blockers run on across a seam. The land in
// play is still `here` (`contains`): creatures and people keep to it, and the player crosses
// into a neighbour by changing maps, now with the neighbour ready. A point outside every placed
// region is answered by `here`, which knows what lies past its edges (exits and the border
// band). A blocker that reaches over a seam is lent to the neighbour (as a copy in its
// coordinates) while both are placed. An interior is a place of its own: while the player is
// in one it is the only region, and the outdoor regions are kept as they were for the way out.

import type { Facing, Vec2 } from "./iso";
import { type Blocker, type GameMap, type PathSpace, Tile, findPathIn } from "./map";
import type { Prop } from "./props";
import type { CompiledMap, Door, Pt } from "./mapdata";
import type { FishingSpot, Waters } from "./rpg";
import type { WorldIndex } from "./schedule";

/** Regions within this of the player (to their nearest edge, metres) are placed: built, their
 *  props placed and their ground painted. Dropped again past 1.5 times as far. */
/** Regions within this of the player (metres, to their nearest edge) are live: their
 *  creatures spawned and about (section 7.1 of the design); cold again past 1.5 times it. */
export const LIVE_RADIUS = 40;
export const PLACED_RADIUS = 80;
/** How long a path search that found no way stands (milliseconds), and how many are remembered. */
const NO_WAY_MS = 500;
const NO_WAY_KEPT = 256;
/** Regions within this are built ahead (parsed and their fields made, in workers). */
export const BUILT_RADIUS = 120;
/** A path search between regions runs over a window of the world: the box round its ends grown
 *  by this (metres) on every side, and at most WINDOW_MAX across. */
const WINDOW_MARGIN = 32;
const WINDOW_MAX = 256;

/** A compiled map placed in the world. */
export class Region {
  readonly id: string;
  readonly size: number;
  /** World position of the region's (0, 0), metres. Whole metres, so tiles line up. */
  readonly origin: Vec2;
  /** The map's doors, standing points in world metres (`arrive` is still in the coordinates of
   *  the map each leads to: loadMap's arrival). */
  readonly doors: Door[];
  /** The map's named spots, world metres. */
  readonly spots: Record<string, Pt>;
  /** The way someone at a spot faces. In a room of the player's both go with the furniture (furnish.ts). */
  readonly faces: Record<string, Facing>;
  /** The map's spawns, each `at` in world metres. */
  readonly spawns: CompiledMap["spawns"];
  /** Where the player starts in it, world metres. */
  readonly spawn: Vec2;
  /** Every prop placed on it (decoration included), world metres; set when it is placed. */
  props: Prop[] = [];
  /** Its standing props: drawn each frame, sorted with the characters. */
  standing: Prop[] = [];

  constructor(readonly map: GameMap) {
    const data = map.data;
    this.id = data.id;
    this.size = map.size;
    this.origin = data.interior ? { x: 0, y: 0 } : { x: data.origin[0], y: data.origin[1] };
    const pt = (p: Pt): Pt => [p[0] + this.origin.x, p[1] + this.origin.y];
    this.doors = data.doors.map((d) => ({ ...d, x: d.x + this.origin.x, y: d.y + this.origin.y }));
    this.spots = Object.fromEntries(Object.entries(data.spots ?? {}).map(([k, p]) => [k, pt(p)]));
    this.faces = { ...(data.faces as Record<string, Facing> | undefined) };
    this.spawns = data.spawns.map((g) => ({ ...g, at: pt(g.at) }));
    this.spawn = this.toWorld(map.spawn);
  }

  get data(): CompiledMap {
    return this.map.data;
  }

  /** A point in the region's own coordinates (as map data gives them), in
   *  world metres. */
  at(p: Pt | Vec2): Vec2 {
    return Array.isArray(p) ? { x: p[0] + this.origin.x, y: p[1] + this.origin.y } : this.toWorld(p);
  }

  /** Is a world point inside the region (its edges included, as GameMap.contains)? */
  holds(wx: number, wy: number): boolean {
    return this.map.contains(wx - this.origin.x, wy - this.origin.y);
  }

  /** Its square in world metres. */
  get box(): { x0: number; y0: number; x1: number; y1: number } {
    return { x0: this.origin.x, y0: this.origin.y, x1: this.origin.x + this.size, y1: this.origin.y + this.size };
  }

  /** How far a world point lies outside the region, metres (0 inside). */
  distance(wx: number, wy: number): number {
    const lx = wx - this.origin.x;
    const ly = wy - this.origin.y;
    const dx = Math.max(0, -lx, lx - this.size);
    const dy = Math.max(0, -ly, ly - this.size);
    return Math.hypot(dx, dy);
  }

  toLocal(p: Vec2): Vec2 {
    return { x: p.x - this.origin.x, y: p.y - this.origin.y };
  }

  toWorld(p: Vec2): Vec2 {
    return { x: p.x + this.origin.x, y: p.y + this.origin.y };
  }
}

/** A blocker one region lends another, where it reaches over their seam. */
interface Lent {
  from: Region;
  to: Region;
  blocker: Blocker;
}

export class World {
  /** The outdoor regions placed (here among them while outdoors). */
  private outdoors: Region[] = [];
  /** The interior the player is in, the only region while there. */
  private indoors: Region | null = null;
  private lent: Lent[] = [];
  /** The region the player is in: the one whose data (doors, spots, name) the game reads. */
  here: Region | null = null;

  constructor(
    /** The island's maps, origins and places (world.json). */
    readonly index: WorldIndex,
  ) {}

  /** The regions placed now: the outdoor ones, or the interior the player is in. */
  get regions(): readonly Region[] {
    return this.indoors ? [this.indoors] : this.outdoors;
  }

  /** The outdoor region placed for a map, if it is (kept while the player is indoors too). */
  placed(id: string): Region | undefined {
    return this.outdoors.find((r) => r.id === id);
  }

  /** Makes a region the player's and returns it. An outdoor one is placed if it is not yet;
   *  an interior sets the outdoor regions aside until the player comes out. */
  enter(region: Region): Region {
    if (region.data.interior) this.indoors = region;
    else {
      this.indoors = null;
      if (!this.outdoors.includes(region)) this.place(region);
    }
    this.here = region;
    return region;
  }

  /** Places an outdoor region (its props placed already), lending blockers across its seams. */
  place(region: Region): void {
    if (this.outdoors.includes(region)) return;
    for (const other of this.outdoors) {
      this.lend(region, other);
      this.lend(other, region);
    }
    this.outdoors.push(region);
  }

  /** Lets go of an outdoor region, and of the blockers it lent and was lent. */
  drop(region: Region): void {
    this.outdoors = this.outdoors.filter((r) => r !== region);
    for (const l of this.lent) if (l.from === region) l.to.map.removeBlocker(l.blocker);
    this.lent = this.lent.filter((l) => l.from !== region && l.to !== region);
    if (this.here === region) this.here = null;
  }

  /** Lets go of every region (a new game, or a game loaded). */
  clear(): void {
    for (const r of [...this.outdoors]) this.drop(r);
    this.indoors = null;
    this.here = null;
  }

  /** Copies into `to` (in its coordinates) the blockers of `from`'s props that reach past
   *  `from`'s edges into `to`'s square. Rare: the compiler reports them (tools/seams.ts). */
  private lend(from: Region, to: Region): void {
    const dx = from.origin.x - to.origin.x;
    const dy = from.origin.y - to.origin.y;
    const n = from.size;
    const m = to.size;
    for (const p of from.props) {
      for (const b of p.blockers ?? []) {
        const [x0, y0, x1, y1] = bounds(b);
        if (x0 >= 0 && y0 >= 0 && x1 <= n && y1 <= n) continue; // inside its own map
        if (x1 + dx < 0 || y1 + dy < 0 || x0 + dx > m || y0 + dy > m) continue; // not into `to`
        const copy =
          b.kind === "circle"
            ? to.map.addObstacle(b.x + dx, b.y + dy, b.r)
            : b.kind === "box"
              ? to.map.addBox(b.x0 + dx, b.y0 + dy, b.x1 + dx, b.y1 + dy)
              : to.map.addTurnedBox(b.x + dx, b.y + dy, b.ux, b.uy, b.hu, b.hv);
        this.lent.push({ from, to, blocker: copy });
      }
    }
  }

  /** The placed region a point lies in (the player's first, on a shared edge), or null. */
  regionAt(wx: number, wy: number): Region | null {
    const here = this.here;
    if (here && here.holds(wx, wy) && this.regions.includes(here)) return here;
    for (const r of this.regions) if (r.holds(wx, wy)) return r;
    return null;
  }

  /** The region that answers for a point: the one it lies in, else the player's (which knows
   *  its exits and border band). */
  private owner(wx: number, wy: number): Region {
    return this.regionAt(wx, wy) ?? this.here ?? this.regions[0];
  }

  /** Is a point in the player's own region (not past its edge)? Things set down are kept
   *  per map, so they are set down only here; everything else goes by `onGround`. */
  contains(wx: number, wy: number): boolean {
    return !!this.here && this.here.holds(wx, wy);
  }

  /** Water depth, metres. */
  depthAt(wx: number, wy: number): number {
    const r = this.owner(wx, wy);
    return r.map.depthAt(wx - r.origin.x, wy - r.origin.y);
  }

  /** The water at a point, by kind and name, or null on land. */
  watersAt(wx: number, wy: number): { kind: Waters; name: string } | null {
    const r = this.owner(wx, wy);
    return r.map.watersAt(wx - r.origin.x, wy - r.origin.y);
  }

  /** What fishing there is at a point (GameMap.fishingSpot), or null away from water. */
  fishingSpot(wx: number, wy: number): FishingSpot | null {
    const r = this.owner(wx, wy);
    return r.map.fishingSpot(wx - r.origin.x, wy - r.origin.y);
  }

  /** Is a point on a dock or bridge? */
  onDeck(wx: number, wy: number): boolean {
    const r = this.owner(wx, wy);
    return r.map.onDeck(wx - r.origin.x, wy - r.origin.y);
  }

  /** Walking speed here as a share of normal. */
  speedAt(wx: number, wy: number): number {
    const r = this.owner(wx, wy);
    return r.map.speedAt(wx - r.origin.x, wy - r.origin.y);
  }

  /** The rock about a cave or a room's floor (GameMap.inRock). */
  inRock(wx: number, wy: number): boolean {
    const r = this.owner(wx, wy);
    return r.map.inRock(wx - r.origin.x, wy - r.origin.y);
  }

  isWalkable(wx: number, wy: number, band = true, swim = false): boolean {
    const r = this.owner(wx, wy);
    return r.map.isWalkable(wx - r.origin.x, wy - r.origin.y, band, swim);
  }

  /** Room for a body of radius r at a point. Near a seam, each of the points tested is asked
   *  of the region it lies in. */
  isClear(wx: number, wy: number, rad: number, band = true, swim = false): boolean {
    const r = this.owner(wx, wy);
    const lx = wx - r.origin.x;
    const ly = wy - r.origin.y;
    if ((lx >= rad && ly >= rad && lx <= r.size - rad && ly <= r.size - rad) || this.regions.length < 2) {
      return r.map.isClear(lx, ly, rad, band, swim);
    }
    return (
      this.isWalkable(wx, wy, band, swim) &&
      this.isWalkable(wx + rad, wy, band, swim) &&
      this.isWalkable(wx - rad, wy, band, swim) &&
      this.isWalkable(wx, wy + rad, band, swim) &&
      this.isWalkable(wx, wy - rad, band, swim)
    );
  }

  /** Whether an arrow or bolt stops at a point. */
  blocksArrow(wx: number, wy: number): boolean {
    const r = this.owner(wx, wy);
    return r.map.blocksArrow(wx - r.origin.x, wy - r.origin.y);
  }

  /** Room for a body of radius r all along a straight line, sampled every 0.25 m (as
   *  GameMap.lineClear), across seams where it crosses one. */
  lineClear(a: Vec2, b: Vec2, rad: number, swim = false): boolean {
    const r = this.owner(a.x, a.y);
    const inside = (p: Vec2) => {
      const lx = p.x - r.origin.x;
      const ly = p.y - r.origin.y;
      return lx >= rad && ly >= rad && lx <= r.size - rad && ly <= r.size - rad;
    };
    if (this.regions.length < 2 || (inside(a) && inside(b))) return r.map.lineClear(r.toLocal(a), r.toLocal(b), rad, swim);
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(d / 0.25));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.isClear(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, rad, true, swim)) return false;
    }
    return true;
  }

  /** The nearest clear point to p. */
  nearestClear(p: Vec2, rad: number): Vec2 {
    const r = this.owner(p.x, p.y);
    return r.toWorld(r.map.nearestClear(r.toLocal(p), rad));
  }

  /** Is a point on placed ground (inside any region placed)? */
  onGround(wx: number, wy: number): boolean {
    return this.regionAt(wx, wy) !== null;
  }

  /**
   * A path of waypoints from one point to another, or null if there is none. Within one
   * region it is that region's own search (GameMap.findPath); between regions, a search over a
   * window of world tiles taken from every placed region under it (section 6 of the design),
   * the box round both ends and WINDOW_MARGIN, at most WINDOW_MAX across. A goal farther than
   * the window reaches is searched toward: the path ends nearer, and the walker asks again.
   *
   * Finding no way is the dearest search of all (it goes through everywhere that can be got to),
   * and whoever has no path asks again the next frame: so a search that failed is not made
   * again, from the same cell to the same cell, for NO_WAY_MS.
   */
  findPath(from: Vec2, to: Vec2, radius: number, swim = false, paces?: { water: number; land: number }): Vec2[] | null {
    const now = performance.now();
    const asked = `${Math.floor(from.x)},${Math.floor(from.y)},${Math.floor(to.x)},${Math.floor(to.y)},${radius},${swim},${paces?.water},${paces?.land}`;
    const until = this.noWay.get(asked);
    if (until !== undefined && until > now) return null;
    const path = this.searchPath(from, to, radius, swim, paces);
    if (path) this.noWay.delete(asked);
    else {
      if (this.noWay.size >= NO_WAY_KEPT) for (const [k, t] of this.noWay) if (t <= now || this.noWay.size >= NO_WAY_KEPT) this.noWay.delete(k);
      this.noWay.set(asked, now + NO_WAY_MS);
    }
    return path;
  }
  /** Searches that found no way lately (findPath), by what was asked: when each may be made again. */
  private readonly noWay = new Map<string, number>();

  private searchPath(from: Vec2, to: Vec2, radius: number, swim: boolean, paces?: { water: number; land: number }): Vec2[] | null {
    const r = this.owner(from.x, from.y);
    const there = this.regionAt(to.x, to.y);
    if (this.regions.length < 2 || !there || there === r || !r.holds(from.x, from.y)) {
      const path = r.map.findPath(r.toLocal(from), r.toLocal(to), radius, swim, paces);
      return path && path.map((p) => r.toWorld(p));
    }
    // A goal past the window's reach: the point toward it as far as the window goes.
    const reach = WINDOW_MAX - 2 * WINDOW_MARGIN;
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    if (d > reach) to = { x: from.x + ((to.x - from.x) * reach) / d, y: from.y + ((to.y - from.y) * reach) / d };
    const x0 = Math.floor(Math.min(from.x, to.x)) - WINDOW_MARGIN;
    const y0 = Math.floor(Math.min(from.y, to.y)) - WINDOW_MARGIN;
    const n = Math.min(WINDOW_MAX, Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y))) + 2 * WINDOW_MARGIN + 1);
    const space = new WorldWindow(this, x0, y0, n);
    const path = findPathIn(space, { x: from.x - x0, y: from.y - y0 }, { x: to.x - x0, y: to.y - y0 }, radius, swim, paces);
    return path && path.map((p) => ({ x: p.x + x0, y: p.y + y0 }));
  }

  /** The tile at a world tile (whole metres). */
  tileAt(tx: number, ty: number): Tile {
    const r = this.owner(tx + 0.5, ty + 0.5);
    return r.map.tileAt(tx - r.origin.x, ty - r.origin.y);
  }
}

/** A blocker's bounding box in its map's coordinates: x0, y0, x1, y1. */
function bounds(b: Blocker): [number, number, number, number] {
  if (b.kind === "circle") return [b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r];
  if (b.kind === "box") return [b.x0, b.y0, b.x1, b.y1];
  const rx = Math.abs(b.ux) * b.hu + Math.abs(b.uy) * b.hv;
  const ry = Math.abs(b.uy) * b.hu + Math.abs(b.ux) * b.hv;
  return [b.x - rx, b.y - ry, b.x + rx, b.y + ry];
}

/**
 * A square of world tiles from (x0, y0), n across, as a space to search for a path (map.ts,
 * PathSpace): each tile is the tile of the placed region under it (blocked where none is, so
 * nothing, swimmers included, leaves placed ground), and every point is asked of the World.
 */
class WorldWindow implements PathSpace {
  private readonly tiles: Uint8Array;
  /** The region each tile lies in (its index in `placed` plus one; 0 for none). */
  private readonly under: Uint8Array;
  private readonly placed: readonly Region[];
  private readonly costs = new Map<string, Float32Array>();

  constructor(
    private readonly world: World,
    private readonly x0: number,
    private readonly y0: number,
    readonly size: number,
  ) {
    const n = size;
    this.placed = world.regions;
    this.tiles = new Uint8Array(n * n).fill(Tile.Blocked);
    this.under = new Uint8Array(n * n);
    this.each((region, tx, ty, lx, ly) => {
      this.tiles[ty * n + tx] = region.map.tileAt(lx, ly);
      this.under[ty * n + tx] = this.placed.indexOf(region) + 1;
    });
  }

  /** The region a window point lies in at least `rad` from its edges, else null (then the
   *  World answers, which looks over the seam). */
  private within(x: number, y: number, rad: number): Region | null {
    const n = this.size;
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= n || ty >= n) return null;
    const i = this.under[ty * n + tx];
    if (!i) return null;
    const r = this.placed[i - 1];
    const lx = x + this.x0 - r.origin.x;
    const ly = y + this.y0 - r.origin.y;
    return lx >= rad && ly >= rad && lx <= r.size - rad && ly <= r.size - rad ? r : null;
  }

  /** Every window tile that lies in a placed region: the region, the window tile and the
   *  region's own tile. Region by region, so a tile on a shared line goes to the last. */
  private each(fn: (region: Region, tx: number, ty: number, lx: number, ly: number) => void): void {
    const n = this.size;
    for (const region of this.world.regions) {
      const ox = region.origin.x - this.x0;
      const oy = region.origin.y - this.y0;
      const tx0 = Math.max(0, ox);
      const ty0 = Math.max(0, oy);
      const tx1 = Math.min(n - 1, ox + region.size - 1);
      const ty1 = Math.min(n - 1, oy + region.size - 1);
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) fn(region, tx, ty, tx - ox, ty - oy);
    }
  }

  tileAt(tx: number, ty: number): Tile {
    const n = this.size;
    return tx < 0 || ty < 0 || tx >= n || ty >= n ? Tile.Blocked : (this.tiles[ty * n + tx] as Tile);
  }

  costArray(paces?: { water: number; land: number }): Float32Array {
    const key = paces ? `${paces.water}/${paces.land}` : "";
    let costs = this.costs.get(key);
    if (!costs) {
      const n = this.size;
      const c = new Float32Array(n * n).fill(1);
      this.each((region, tx, ty, lx, ly) => {
        c[ty * n + tx] = region.map.costArray(paces)[ly * region.size + lx];
      });
      this.costs.set(key, (costs = c));
    }
    return costs;
  }

  isClear(x: number, y: number, r: number, band = true, swim = false): boolean {
    const region = this.within(x, y, r);
    if (region) return region.map.isClear(x + this.x0 - region.origin.x, y + this.y0 - region.origin.y, r, band, swim);
    return this.world.isClear(x + this.x0, y + this.y0, r, band, swim);
  }

  lineClear(a: Vec2, b: Vec2, r: number, swim = false): boolean {
    const region = this.within(a.x, a.y, r);
    if (region && region === this.within(b.x, b.y, r)) {
      const ox = this.x0 - region.origin.x;
      const oy = this.y0 - region.origin.y;
      return region.map.lineClear({ x: a.x + ox, y: a.y + oy }, { x: b.x + ox, y: b.y + oy }, r, swim);
    }
    return this.world.lineClear({ x: a.x + this.x0, y: a.y + this.y0 }, { x: b.x + this.x0, y: b.y + this.y0 }, r, swim);
  }

  speedAt(x: number, y: number): number {
    return this.world.speedAt(x + this.x0, y + this.y0);
  }

  depthAt(x: number, y: number): number {
    return this.world.depthAt(x + this.x0, y + this.y0);
  }
}
