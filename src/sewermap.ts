// The map (M) of the sewer floor the player is on: only what they have seen of it, with where they
// arrived, and the well and the way down once seen. What was seen is kept with the run (talk.ts, People.sewer)
// and forgotten with the floor. The island's own map is islandmap.ts.

import { HALF_H, HALF_W } from "./iso";
import type { CompiledMap } from "./mapdata";
import type { Game } from "./game";
import { SEWERS, THEMES } from "./data/sewers";

type Pt = [number, number];

/** How far off the player makes out the floor, metres: about what their light shows (game.ts, LANTERN). Any further, and
 *  the map would show passages they have only looked down. */
const SIGHT = 7;
/** Lines of sight cast about them. */
const RAYS = 120;
/** Pixels to a metre of ground, at the closest and the farthest the page is drawn. */
const SCALE = { most: 9, least: 2.2 };

/** The metres of a floor seen, a bit each. */
export class FloorSeen {
  private readonly bits: Uint8Array;
  version = 0;

  constructor(readonly map: string, readonly size: number, saved?: string) {
    this.bits = new Uint8Array(Math.ceil((size * size) / 8));
    if (!saved) return;
    const bin = atob(saved);
    for (let i = 0; i < Math.min(bin.length, this.bits.length); i++) this.bits[i] = bin.charCodeAt(i);
  }

  has(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return false;
    const k = Math.floor(y) * this.size + Math.floor(x);
    return !!(this.bits[k >> 3] & (1 << (k & 7)));
  }

  add(x: number, y: number): void {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size || this.has(x, y)) return;
    const k = Math.floor(y) * this.size + Math.floor(x);
    this.bits[k >> 3] |= 1 << (k & 7);
    this.version++;
  }

  toJSON(): { map: string; size: number; seen: string } {
    return { map: this.map, size: this.size, seen: btoa(String.fromCharCode(...this.bits)) };
  }

  static from(saved: ReturnType<FloorSeen["toJSON"]> | undefined): FloorSeen | undefined {
    return saved && new FloorSeen(saved.map, saved.size, saved.seen);
  }
}

/** What is saved of the sewers (People.sewer). */
export interface SewerState {
  /** The deepest level reached, over all runs (0: never been down). */
  deepest: number;
  /** The levels whose boss has been beaten, in any run. */
  beaten: number[];
  /** What has been seen of the floor the player is on. */
  seen?: FloorSeen;
}

export const freshSewer = (): SewerState => ({ deepest: 0, beaten: [] });

/** The square metres of a floor that are floor (inside its outline, outside its holes). */
export function floorCells(data: Pick<CompiledMap, "floor" | "holes" | "size">): Uint8Array {
  const n = data.size;
  const out = new Uint8Array(n * n);
  const rings = [data.floor ?? [], ...(data.holes ?? [])];
  for (let y = 0; y < n; y++) {
    const cuts: number[] = [];
    for (const r of rings) {
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [ax, ay] = r[i], [bx, by] = r[j];
        if (ay > y + 0.5 !== by > y + 0.5) cuts.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax));
      }
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.max(0, Math.ceil(cuts[i] - 0.5)); x < n && x + 0.5 < cuts[i + 1]; x++) out[y * n + x] = 1;
  }
  return out;
}

/** A shut door: its middle, and whether it stands along x (else along y). */
export interface ShutDoor {
  x: number;
  y: number;
  alongX: boolean;
}

/** Half the width of a doorway, and a little over, metres. */
const DOOR_HALF = 1.3;

/** Whether a short step crosses a shut door. */
function crosses(d: ShutDoor, x0: number, y0: number, x1: number, y1: number): boolean {
  return d.alongX ? y0 > d.y !== y1 > d.y && Math.abs(x1 - d.x) < DOOR_HALF : x0 > d.x !== x1 > d.x && Math.abs(y1 - d.y) < DOOR_HALF;
}

/** Marks what can be seen from a point: along lines out from it, until each meets a wall or a shut door. */
export function look(seen: FloorSeen, cells: Uint8Array, at: { x: number; y: number }, shut: ShutDoor[] = []): void {
  const n = seen.size;
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2;
    const [dx, dy] = [Math.cos(a) * 0.5, Math.sin(a) * 0.5];
    for (let d = 0, x = at.x, y = at.y; d < SIGHT * 2; d++, x += dx, y += dy) {
      const [cx, cy] = [Math.floor(x), Math.floor(y)];
      if (cx < 0 || cy < 0 || cx >= n || cy >= n || !cells[cy * n + cx]) break;
      if (d && shut.some((s) => crosses(s, x - dx, y - dy, x, y))) break;
      seen.add(cx, cy);
    }
  }
}

/** The page: the floor seen so far, laid as the game looks, on the book's map canvas. */
export function drawFloor(g: Game, c: HTMLCanvasElement, seen: FloorSeen, cells: Uint8Array): void {
  const data = g.region.data;
  const f = data.sewer!;
  const d = g.dpr;
  const w = Math.max(1, Math.round(c.clientWidth * d));
  const h = Math.max(1, Math.round(c.clientHeight * d));
  if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
  const ctx = c.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#0c0906";
  ctx.fillRect(0, 0, w, h);
  const n = data.size;
  const iso = (x: number, y: number): Pt => [x - y, ((x + y) * HALF_H) / HALF_W];
  // As close as all of it fits.
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!seen.has(x, y)) continue;
      const [sx, sy] = iso(x + 0.5, y + 0.5);
      [x0, y0, x1, y1] = [Math.min(x0, sx), Math.min(y0, sy), Math.max(x1, sx), Math.max(y1, sy)];
    }
  }
  const top = 58 * d;
  const k = Math.max(SCALE.least * d, Math.min(SCALE.most * d, (w * 0.92) / Math.max(8, x1 - x0 + 4), (h - top) * 0.92 / Math.max(6, y1 - y0 + 4)));
  const mid: Pt = Number.isFinite(x0) ? [(x0 + x1) / 2, (y0 + y1) / 2] : iso(n / 2, n / 2);
  const to = (x: number, y: number): Pt => {
    const [sx, sy] = iso(x, y);
    return [w / 2 + (sx - mid[0]) * k, top + (h - top) / 2 + (sy - mid[1]) * k];
  };
  const quad = (x: number, y: number) => {
    ctx.beginPath();
    [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].forEach(([a, b], i) => {
      const [px, py] = to(a, b);
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    ctx.closePath();
  };
  const map = g.region.map;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!seen.has(x, y)) continue;
      const wet = map.depthAt(x + 0.5, y + 0.5);
      ctx.fillStyle = wet > 0.6 ? "#2c4a52" : wet > 0.05 ? "#4b6a68" : (x + y) % 2 ? "#a58f69" : "#a08a64";
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 0.7;
      quad(x, y);
      ctx.fill();
      ctx.stroke();
    }
  }
  // The walls, where what was seen ends in rock.
  ctx.strokeStyle = "#e2cf9f";
  ctx.lineWidth = Math.max(1.5 * d, k * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  const rock = (x: number, y: number) => x < 0 || y < 0 || x >= n || y >= n || !cells[y * n + x];
  const line = (ax: number, ay: number, bx: number, by: number) => {
    ctx.moveTo(...to(ax, ay));
    ctx.lineTo(...to(bx, by));
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!seen.has(x, y)) continue;
      if (rock(x - 1, y)) line(x, y, x, y + 1);
      if (rock(x + 1, y)) line(x + 1, y, x + 1, y + 1);
      if (rock(x, y - 1)) line(x, y, x + 1, y);
      if (rock(x, y + 1)) line(x, y + 1, x + 1, y + 1);
    }
  }
  ctx.stroke();

  const badge = (at: Pt, fill: string, label: string) => {
    const [x, y] = to(...at);
    ctx.fillStyle = fill;
    ctx.strokeStyle = "#1a1208";
    ctx.lineWidth = 2 * d;
    ctx.beginPath();
    ctx.arc(x, y, 6 * d, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = `${13 * d}px serif`;
    ctx.textAlign = "center";
    g.outlinedText(label, x, y - 11 * d, "#f3ead0", ctx);
  };
  const known = (at: Pt) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => seen.has(at[0] + a, at[1] + b));
  badge(data.start, "#b9ad8e", "Where you came in");
  if (known(f.well)) badge(f.well, "#a8cdea", "The well up to the town");
  if (known(f.down)) badge(f.down, "#e0846f", "The way down");
  const p = g.player.pos;
  const [px, py] = to(p.x, p.y);
  const r = (5 + Math.sin(g.time * 5) * 1.5) * d;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.arc(px, py, r + 3 * d, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd75e";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1.5 * d;
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = `bold ${17 * d}px serif`;
  g.outlinedText(`${SEWERS.name}, level ${f.level}`, w / 2, 26 * d, "#f3ead0", ctx);
  ctx.font = `italic ${13 * d}px serif`;
  g.outlinedText(`${f.themes.map((t) => THEMES[t].name).join(", ")} · deepest: level ${g.people.sewer.deepest}`, w / 2, 46 * d, "#cfd8c0", ctx);
}
