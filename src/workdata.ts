// A map's work data: what the company's people need to work there without the map being loaded.
// public/assets/maps/work/<map>.json, one for each outdoor map and each indoor hunting ground,
// written by the map compiler (tools/work.ts) from the map's own props, water, spawns and ground.
// All places are in the map's own metres.
//
// Ways are found on the spot by the game's own path search (map.ts, findPathIn) over the map's
// ground as kept here, a cell a metre, so they can be sent to any point and take the way a
// body there would.

import { type PathSpace, Tile, findPathIn } from "./map";
import type { Vec2 } from "./iso";
import type { CompiledMap, Pt } from "./mapdata";
import type { FishingSpot, Haunt, Waters } from "./rpg";

/** A plant to gather from or a tree to cut: its prop name (PLANTS, WOOD) and its number in the
 *  map's prop list, which is what People.foraged keys it by. */
export interface WorkPlant {
  name: string;
  index: number;
  at: Vec2;
}

/** A place to fish: where to stand, and where the line goes in from there. */
export interface WorkWater {
  stand: Vec2;
  cast: Vec2;
  spot: FishingSpot;
}

/** A spawn group of the wild: `group` is its number in the map's spawns, so the creatures' slots
 *  (People.wild) are "<group>.0" to "<group>.<count - 1>". `at` is clear ground. */
export interface WorkSpawn extends Pick<CompiledMap["spawns"][number], "kind" | "count" | "at" | "spread" | "wander" | "active" | "vanishes" | "after" | "until" | "pack" | "den"> {
  group: number;
}

/** How fast a kind of creature moves, metres a second at its fastest, and how long its attacks
 *  take, seconds by the state that plays them: from its sheet and its def. */
export interface Pace {
  run: number;
  clips: Record<string, number>;
}

/** The file. */
export interface WorkData {
  id: string;
  size: number;
  /** Walking speeds (a share of normal) that the ground's letters stand for. */
  speeds: number[];
  /** The ground, row by row (packGround). */
  ground: string;
  /** By prop name: index, x, y of each, over and over; places in tenths of a metre. */
  plants: Record<string, number[]>;
  waters: [kind: Waters, name: string][];
  /** Stand x, y and cast x, y, the depth and how far offshore, all in tenths of a metre, then the
   *  waters there (by number in `waters`) and the haunts. */
  fishing: [number, number, number, number, number, number, number[], Haunt[]][];
  spawns: WorkSpawn[];
  /** Of each kind among the spawns. */
  paces: Record<string, Pace>;
}

/** One cell of ground: not open to a walker (null), or how fast it is walked, and whether a body
 *  has room all round its middle. */
export type Cell = { speed: number; room: boolean } | null;

const A = "a".charCodeAt(0);

/** The ground as a string: a letter for each run of cells alike, and after it how many if more than
 *  one. "." is closed; "a" the first of the speeds, "b" the second...; a capital is a tight cell. */
export function packGround(cells: Cell[], speeds: number[]): string {
  let out = "";
  for (let i = 0; i < cells.length;) {
    const letter = (c: Cell) => {
      if (!c) return ".";
      const l = String.fromCharCode(A + speeds.indexOf(c.speed));
      return c.room ? l : l.toUpperCase();
    };
    const l = letter(cells[i]);
    let n = 1;
    while (i + n < cells.length && letter(cells[i + n]) === l) n++;
    out += n > 1 ? `${l}${n}` : l;
    i += n;
  }
  return out;
}

/** Widest a walker's way is drawn in (a body's radius, metres): the cells with room have it. */
export const WALKER = 0.3;

/** A map's work data, read. */
export class WorkMap implements PathSpace {
  readonly size: number;
  readonly plants: WorkPlant[];
  readonly fishing: WorkWater[];
  readonly spawns: WorkSpawn[];
  /** Each cell's speed (0: closed), and whether it has room. */
  private readonly speed: Float32Array;
  private readonly room: Uint8Array;
  private readonly costs: Float32Array;

  constructor(readonly data: WorkData) {
    const n = (this.size = data.size);
    this.speed = new Float32Array(n * n);
    this.room = new Uint8Array(n * n);
    let i = 0;
    for (const [, l, k] of data.ground.matchAll(/([.a-zA-Z])(\d*)/g)) {
      const end = i + (k ? +k : 1);
      if (l !== ".") {
        this.speed.fill(data.speeds[l.toLowerCase().charCodeAt(0) - A], i, end);
        if (l >= "a") this.room.fill(1, i, end);
      }
      i = end;
    }
    this.costs = this.speed.map((s) => (s ? 1 / s : 1));
    this.plants = Object.entries(data.plants).flatMap(([name, list]) =>
      Array.from({ length: list.length / 3 }, (_, k) => ({ name, index: list[k * 3], at: { x: list[k * 3 + 1] / 10, y: list[k * 3 + 2] / 10 } })));
    this.fishing = data.fishing.map(([sx, sy, cx, cy, depth, offshore, waters, haunts]) => ({
      stand: { x: sx / 10, y: sy / 10 },
      cast: { x: cx / 10, y: cy / 10 },
      spot: { waters: waters.map((w) => data.waters[w][0]), names: waters.map((w) => data.waters[w][1]), depth: depth / 10, offshore: offshore / 10, haunts, pressure: 0 },
    }));
    this.spawns = data.spawns;
  }

  /** The way on foot from one point to another: the points walked to, how long it is, and how long
   *  it is in metres of plain ground (a road is shorter, a ford longer). Null if there is none. */
  way(from: Vec2, to: Vec2): { points: Vec2[]; metres: number; effort: number } | null {
    const path = findPathIn(this, from, to, WALKER);
    if (!path) return null;
    const points = [from, ...path];
    let metres = 0;
    let effort = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const leg = Math.hypot(b.x - a.x, b.y - a.y);
      metres += leg;
      const steps = Math.ceil(leg);
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        effort += leg / steps / (this.speedAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t) || 1);
      }
    }
    return { points, metres, effort };
  }

  /** The middle of the cell nearest a point that a body has room in (the point itself, if it has). */
  nearest(at: Pt): Pt {
    if (this.isClear(at[0], at[1])) return at;
    let best = at;
    let far = Infinity;
    this.room.forEach((has, k) => {
      const x = (k % this.size) + 0.5;
      const y = Math.floor(k / this.size) + 0.5;
      const d = has ? Math.hypot(x - at[0], y - at[1]) : Infinity;
      if (d < far) {
        far = d;
        best = [x, y];
      }
    });
    return best;
  }

  // ---------------------------------------------------------------- PathSpace

  private cell(x: number, y: number): number {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    return tx < 0 || ty < 0 || tx >= this.size || ty >= this.size ? -1 : ty * this.size + tx;
  }

  tileAt(tx: number, ty: number): Tile {
    const k = this.cell(tx, ty);
    return k >= 0 && this.speed[k] ? Tile.Grass : Tile.Blocked;
  }

  costArray(): Float32Array {
    return this.costs;
  }

  isClear(x: number, y: number): boolean {
    const k = this.cell(x, y);
    return k >= 0 && this.room[k] === 1;
  }

  lineClear(a: Vec2, b: Vec2): boolean {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.25));
    for (let i = 0; i <= steps; i++) if (!this.isClear(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false;
    return true;
  }

  speedAt(x: number, y: number): number {
    const k = this.cell(x, y);
    return k >= 0 ? this.speed[k] : 0;
  }

  /** Only asked for bodies with paces of their own in water, which no one who works has. */
  depthAt(): number {
    return 0;
  }
}

const loaded = new Map<string, Promise<WorkMap>>();

/** A map's work data, fetched the first time it is asked for (a failed try is made again the next
 *  time). */
export function loadWork(map: string): Promise<WorkMap> {
  let work = loaded.get(map);
  if (!work) {
    work = fetch(`${import.meta.env.BASE_URL}assets/maps/work/${map}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`no work data for ${map}`);
      return new WorkMap((await r.json()) as WorkData);
    });
    work.catch(() => loaded.delete(map));
    loaded.set(map, work);
  }
  return work;
}
