// The ground the player has been near, or has been shown on a map (data/charts.ts), for the island map (islandmap.ts), which is black wherever
// they have not been: so the island's size is not given away, and more of it can be added later.
// Kept in the journal (Journal.explored) as cells of world metres, by chunks of the world that go
// on in every direction, so it never needs the island's bounds.

/** How big a cell is, in metres a side. */
export const CELL = 8;
/** How far around the player the ground is seen, in metres. */
export const SIGHT = 24;
/** Cells a chunk is on a side: a chunk is an outdoor map's size (160 m). */
const SIDE = 20;
const BYTES = (SIDE * SIDE) / 8;

export class Explored {
  /** Each chunk's cells, a bit each, by "<cx>,<cy>" (chunk coordinates: metres / CELL / SIDE). */
  private chunks = new Map<string, Uint8Array>();
  /** Every cell explored, as cell x then cell y, in the order found: the map's fog paints from it. */
  readonly log: number[] = [];
  /** Bumped when a cell is found, so the game knows to save. */
  version = 0;
  /** Loaded from a save made before the map was kept: Game seeds it from the journal's places. */
  needsSeed = false;

  /** Whether the cell holding a world point (metres) has been explored. */
  has(x: number, y: number): boolean {
    return this.hasCell(Math.floor(x / CELL), Math.floor(y / CELL));
  }

  private hasCell(cx: number, cy: number): boolean {
    const k = this.chunks.get(`${Math.floor(cx / SIDE)},${Math.floor(cy / SIDE)}`);
    if (!k) return false;
    const i = mod(cy, SIDE) * SIDE + mod(cx, SIDE);
    return !!(k[i >> 3] & (1 << (i & 7)));
  }

  private addCell(cx: number, cy: number): boolean {
    const key = `${Math.floor(cx / SIDE)},${Math.floor(cy / SIDE)}`;
    let k = this.chunks.get(key);
    if (!k) this.chunks.set(key, (k = new Uint8Array(BYTES)));
    const i = mod(cy, SIDE) * SIDE + mod(cx, SIDE);
    if (k[i >> 3] & (1 << (i & 7))) return false;
    k[i >> 3] |= 1 << (i & 7);
    this.log.push(cx, cy);
    return true;
  }

  /** The ground within `r` metres of a world point seen; whether any of it is new. */
  see(x: number, y: number, r = SIGHT): boolean {
    let fresh = false;
    const [cx0, cx1] = [Math.floor((x - r) / CELL), Math.floor((x + r) / CELL)];
    const [cy0, cy1] = [Math.floor((y - r) / CELL), Math.floor((y + r) / CELL)];
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        if (Math.hypot((cx + 0.5) * CELL - x, (cy + 0.5) * CELL - y) <= r && this.addCell(cx, cy)) fresh = true;
      }
    }
    if (fresh) this.version++;
    return fresh;
  }

  /** A square of the world (an outdoor map: its corner and size in metres) all seen. */
  seeSquare(x0: number, y0: number, size: number): void {
    let fresh = false;
    for (let cy = Math.floor(y0 / CELL); cy < Math.ceil((y0 + size) / CELL); cy++) {
      for (let cx = Math.floor(x0 / CELL); cx < Math.ceil((x0 + size) / CELL); cx++) if (this.addCell(cx, cy)) fresh = true;
    }
    if (fresh) this.version++;
  }

  /** Whether all of a square of the world has been seen, or any of it. */
  seenSquare(x0: number, y0: number, size: number, how: "all" | "any"): boolean {
    for (let cy = Math.floor(y0 / CELL); cy < Math.ceil((y0 + size) / CELL); cy++) {
      for (let cx = Math.floor(x0 / CELL); cx < Math.ceil((x0 + size) / CELL); cx++) if (this.hasCell(cx, cy) === (how === "any")) return how === "any";
    }
    return how === "all";
  }

  static from(saved: Record<string, string> | undefined): Explored {
    const e = new Explored();
    if (!saved) return e;
    for (const [key, text] of Object.entries(saved)) {
      const [kx, ky] = key.split(",").map(Number);
      let bin: string;
      try {
        bin = atob(text);
      } catch {
        continue;
      }
      if (!Number.isFinite(kx) || !Number.isFinite(ky) || bin.length !== BYTES) continue;
      const k = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
      e.chunks.set(key, k);
      for (let i = 0; i < SIDE * SIDE; i++) if (k[i >> 3] & (1 << (i & 7))) e.log.push(kx * SIDE + (i % SIDE), ky * SIDE + Math.floor(i / SIDE));
    }
    return e;
  }

  toJSON(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [key, k] of this.chunks) out[key] = btoa(String.fromCharCode(...k));
    return out;
  }
}

function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}
