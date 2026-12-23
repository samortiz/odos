// Which rock stands where. A map only says where a boulder is (ROCK_SITE); what kind it is follows
// from the game's own seed, the patch of ground it lies in and the last landslide there, so nothing
// has to be saved but what has been mined (People.mined). The kinds, and what each stretch of
// country has, are in data/rocks.ts. No screen, player or bag here: the game, `npm run minestats`
// and the map checks all use it.
//
// A patch is an uneven cell of ground (a Voronoi cell round a jittered point), measured in world
// metres, so it runs on across the edge of a map. Indoors a patch belongs to its map.

import {
  type GroundDef, GROUND, LOWLAND, MINING, MIX, PATCH, RICHNESS, ROCKS, ROCK_SHAPES, SLIDES, VEIN,
} from "./data/rocks";
import { paintedId } from "./landscape";
import { hash2 } from "./noise";

/** A rock as it stands since its patch's last slide. */
export interface Rock {
  kind: string;
  /** Its patch's richness (an index into RICHNESS). */
  rich: number;
  /** Strikes in it when fresh. */
  strikes: number;
  /** The night of the slide that left it (-1: it has lain since before the game began). */
  night: number;
}

export interface Patch {
  /** Its cell, and what its map adds to the seed (0 outdoors). */
  cx: number;
  cy: number;
  salt: number;
  /** Its middle, metres. */
  x: number;
  y: number;
}

const GROUND_OF = new Map(GROUND.flatMap((g) => g.maps.map((m) => [m, g] as const)));
export function groundOf(map: string): GroundDef {
  return GROUND_OF.get(map) ?? LOWLAND;
}

const PLAIN = Object.keys(ROCKS).filter((k) => ROCKS[k].shape === "plain");

function textHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

/** Outdoors a point is in world metres; indoors in the map's own. */
export function patchAt(map: string, x: number, y: number): Patch {
  const salt = map.startsWith("int_") ? textHash(map) : 0;
  const gx = Math.floor(x / PATCH);
  const gy = Math.floor(y / PATCH);
  let best: Patch | null = null;
  let near = Infinity;
  for (let cx = gx - 1; cx <= gx + 1; cx++) {
    for (let cy = gy - 1; cy <= gy + 1; cy++) {
      const px = (cx + 0.15 + 0.7 * hash2(cx, cy, salt ^ 0x51ab)) * PATCH;
      const py = (cy + 0.15 + 0.7 * hash2(cx, cy, salt ^ 0x7c3d)) * PATCH;
      const d = (px - x) ** 2 + (py - y) ** 2;
      if (d < near) {
        near = d;
        best = { cx, cy, salt, x: px, y: py };
      }
    }
  }
  return best!;
}

/** The last evening whose slides are over: 0 for the first day's (-1 before it). */
export function nightOf(clock: number): number {
  return Math.floor((clock - SLIDES.hour) / 24);
}

const mix = (a: number, b: number) => Math.imul(a ^ (b + 0x9e3779b9), 0x85ebca6b) ^ (b >>> 7);

/** Did a patch slide on this night? */
export function slid(seed: number, p: Patch, night: number): boolean {
  return hash2(p.cx, p.cy, mix(mix(seed, p.salt), night * 2 + 1)) < SLIDES.chance;
}

/** The night of a patch's last slide, or -1 for none since the game began (or none in SLIDES.back). */
export function lastSlide(seed: number, p: Patch, clock: number): number {
  const now = nightOf(clock);
  for (let n = now; n >= Math.max(0, now - SLIDES.back); n--) if (slid(seed, p, n)) return n;
  return -1;
}

function pick(odds: [string, number][], r: number): string {
  let left = r * odds.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of odds) if ((left -= w) < 0) return k;
  return odds[odds.length - 1][0];
}

const oddsOf = new Map<GroundDef, { all: [string, number][]; vein: [string, number][] }>();
const plainOdds = PLAIN.map((k) => [k, ROCKS[k].common] as [string, number]);
function odds(g: GroundDef) {
  let o = oddsOf.get(g);
  if (!o) {
    const all = Object.entries(ROCKS).map(([k, r]) => [k, r.common * (r.shape === "plain" ? (g.plain ?? 1) : (g.of[k] ?? g.other))] as [string, number]);
    o = { all, vein: all.filter(([k]) => !PLAIN.includes(k)).map(([k, w]) => [k, w ** VEIN.lean]) };
    oddsOf.set(g, o);
  }
  return o;
}

/** A patch as its last slide left it: numbers from 0 to 1 that its kinds, richness and vein are drawn by. */
interface Laid { night: number; seed: number; rich: number; own: number; vein: number | null; angle: number; phase: number }

/** Works out the rocks of one game (its seed), keeping what it has worked out of each patch. */
export class Rocks {
  constructor(readonly seed: number) {}

  private laid = new Map<string, { asOf: number; laid: Laid }>();

  /** Patches made to slide (development only: `force`): on what night, and the number its rocks go by instead. Not saved. */
  private forced = new Map<string, { on: number; as: number }>();

  /** Makes a patch slide now. */
  force(p: Patch, clock: number): void {
    const key = `${p.salt},${p.cx},${p.cy}`;
    this.forced.set(key, { on: nightOf(clock), as: (this.forced.get(key)?.as ?? 1e6) + 1 });
    this.laid.delete(key);
  }

  /** What a patch of a map's ground is (development only: debug.ts draws it). */
  describe(map: string, p: Patch, clock: number): { own: string; vein: string | null; rich: number; night: number } {
    const l = this.layOf(p, clock);
    const o = odds(groundOf(map));
    return { own: pick(o.all, l.own), vein: l.vein === null ? null : pick(o.vein, l.vein), rich: l.rich, night: l.night };
  }

  private layOf(p: Patch, clock: number): Laid {
    const key = `${p.salt},${p.cx},${p.cy}`;
    const now = nightOf(clock);
    const kept = this.laid.get(key);
    if (kept?.asOf === now) return kept.laid;
    const slide = lastSlide(this.seed, p, clock);
    const force = this.forced.get(key);
    const night = force && force.on >= slide ? force.as : slide;
    let laid = kept?.laid;
    if (!laid || laid.night !== night) {
      const s = mix(mix(this.seed, p.salt), night * 2);
      const r = (k: number) => hash2(p.cx, p.cy, mix(s, 1000 + k));
      let left = r(0) * RICHNESS.reduce((t, x) => t + x.odds, 0);
      const rich = RICHNESS.findIndex((x) => (left -= x.odds) < 0);
      laid = { night, seed: s, rich: Math.max(0, rich), own: r(1), vein: r(2) < VEIN.chance ? r(3) : null, angle: r(4) * Math.PI, phase: r(5) * Math.PI * 2 };
    }
    this.laid.set(key, { asOf: now, laid });
    return laid;
  }

  /** The rock at a boulder's place: `index` is its place in the map's prop list. */
  at(map: string, index: number, x: number, y: number, clock: number): Rock {
    const p = patchAt(map, x, y);
    const l = this.layOf(p, clock);
    const g = groundOf(map);
    const o = odds(g);
    const own = mix(l.seed, textHash(map));
    const r = (k: number) => hash2(index, k, own);
    let kind: string | undefined;
    if (l.vein !== null) {
      // How far along the vein, and off it, the rock lies.
      const dx = x - p.x;
      const dy = y - p.y;
      const along = dx * Math.cos(l.angle) + dy * Math.sin(l.angle);
      const off = -dx * Math.sin(l.angle) + dy * Math.cos(l.angle) - VEIN.wander * Math.sin(along / VEIN.turn * Math.PI + l.phase);
      if (Math.abs(off) <= VEIN.width && r(0) < VEIN.share) kind = pick(o.vein, l.vein);
    }
    if (!kind) {
      const m = r(1);
      kind = m < MIX.own ? pick(o.all, l.own) : pick(m < MIX.own + MIX.plain * (g.plain ?? 1) ? plainOdds : o.all, r(2));
    }
    const [lo, hi] = MINING.strikes;
    return { kind, rich: l.rich, strikes: lo + Math.floor(r(3) * (hi - lo + 1)), night: l.night };
  }
}

/** The landscape asset that draws a kind of rock, painted (landscape.ts, assetOf). Underground no moss
 *  grows on it (`bare`): what would be moss is its stone. */
export function rockAsset(kind: string, bare = false): string {
  const d = ROCKS[kind];
  return paintedId(ROCK_SHAPES[d.shape], bare ? { moss: "stone", ...d.paint, ...(d.paint.stone ? { moss: d.paint.stone } : {}) } : d.paint);
}
