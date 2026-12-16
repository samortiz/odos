// Water that has been fished, by the player or by the company's people: what is left in each fishing
// ground, and where fish were caught lately. People holds it as `fished`, and it is saved. Places
// are world metres, one island-wide list, so a river fished out at a map's edge is fished out on
// both sides of it. The figures are in rpg.ts (FISH_STOCK, FISH_PRESSURE...).
//
// Whoever asks gives the clock: those being caught up are behind the player's.

import { DAY_SECONDS } from "./daytime";
import type { Vec2 } from "./iso";
import { FISH_EMPTY, FISH_FORGET, FISH_PRESSURE, FISH_REACH, FISH_STOCK } from "./rpg";

/** Water being fished: within FISH_REACH of (x, y), it held `stock` fish and `caught` have been
 *  taken, the last at game hour `last`; emptied, it is fished out until game hour `empty`. */
export interface FishGround {
  x: number;
  y: number;
  stock: number;
  caught: number;
  last: number;
  empty?: number;
}

/** A fish caught: where, and at what game hour. */
type Catch = [x: number, y: number, at: number];

export interface FishedData {
  grounds: FishGround[];
  catches: Catch[];
}

/** Catches older than this many times FISH_PRESSURE's rest no longer trouble the fish (each is down
 *  to a fiftieth of what it was), and the most that are kept. */
const FADED = 4;
const MOST = 600;

const round = (v: number, to: number) => Math.round(v * to) / to;

export class Fished {
  private grounds: FishGround[] = [];
  private catches: Catch[] = [];

  static from(saved: FishedData | null | undefined): Fished {
    const f = new Fished();
    f.grounds = saved?.grounds ?? [];
    f.catches = saved?.catches ?? [];
    return f;
  }

  toJSON(): FishedData {
    return { grounds: this.grounds, catches: this.catches };
  }

  /** The fishing ground a point is in (within FISH_REACH of its middle), if fish have been caught
   *  there lately; one that has filled up again is as good as new. */
  private groundAt(p: Vec2, clock: number): FishGround | null {
    let best: FishGround | null = null;
    for (const g of this.grounds) {
      if (g.empty ? g.empty <= clock : clock - g.last >= FISH_FORGET) continue;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d <= FISH_REACH && (!best || d < Math.hypot(best.x - p.x, best.y - p.y))) best = g;
    }
    return best;
  }

  /** How many fish are left where a point is: none in a fished-out ground, its stock less those
   *  caught in one being fished, and a full stock in water not fished lately. */
  left(p: Vec2, clock: number): number {
    const g = this.groundAt(p, clock);
    if (!g) return FISH_STOCK[1];
    return g.empty ? 0 : g.stock - g.caught;
  }

  /** A fish gone from the water at a point, caught or lost: counted in its ground (a new one, with
   *  a stock of its own, if the water there has not been fished lately), which is fished out at its
   *  last. Returns how many are left. */
  spend(p: Vec2, clock: number, rng: () => number): number {
    let g = this.groundAt(p, clock);
    if (!g) {
      const [lo, hi] = FISH_STOCK;
      g = { x: round(p.x, 10), y: round(p.y, 10), stock: lo + Math.floor(rng() * (hi - lo + 1)), caught: 0, last: 0 };
      this.grounds.push(g);
    }
    g.caught++;
    g.last = round(clock, 1000);
    const left = g.stock - g.caught;
    if (left <= 0) g.empty = round(clock + (24 * FISH_EMPTY) / DAY_SECONDS, 1000);
    return left;
  }

  /** A fish caught at a point: the rest there grow wary (pressure). */
  caught(p: Vec2, clock: number): void {
    this.catches.push([round(p.x, 10), round(p.y, 10), round(clock, 100)]);
    if (this.catches.length > MOST) this.catches.shift();
  }

  /** How hard the water at a point has been fished lately, 0 to 1 (FishingSpot.pressure). */
  pressure(p: Vec2, clock: number): number {
    const { catch: each, reach, rest } = FISH_PRESSURE;
    let sum = 0;
    for (const [x, y, at] of this.catches) {
      if (Math.hypot(x - p.x, y - p.y) <= reach) sum += each * Math.exp(-Math.max(0, clock - at) / rest);
    }
    return Math.min(1, sum);
  }

  /** Forgets what no longer matters at a clock nobody who fishes is behind. */
  tidy(clock: number): void {
    this.grounds = this.grounds.filter((g) => (g.empty ? g.empty > clock : clock - g.last < FISH_FORGET));
    this.catches = this.catches.filter(([, , at]) => clock - at < FADED * FISH_PRESSURE.rest);
  }
}
