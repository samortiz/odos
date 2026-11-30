// The ground painter's per-pixel work, shared by the paint worker (paint.worker.ts), which
// paints the game's ground chunks, and by the map compiler's overview. It uses no DOM, so it
// runs in a worker.
//
// It reads the map's fields through a FieldWindow: a rectangle of field samples copied out
// for one chunk (a few thousand samples), or the whole fields for an overview. So a worker
// needs nothing but the window of each job and the swatches and colours sent once per map.
//
// Land is coloured from ground swatches: each swatch pixel holds a material slot and a toon
// band. The painter
//   - picks the material: a water feature's bank material near its water (wet near the
//     waterline), then roads, then ground areas, then the map's default ground. Edges are
//     warped by noise so they are ragged rather than following the field's samples,
//   - reads the band from that material's swatch, tiled in screen space,
//   - shades hills by moving the band up or down one where the relief faces toward or away
//     from the light,
//   - colours it from the palette ramp.
// Water is painted from depth and ripple noise: a foam line at the shore, then shallow,
// open and deep water. Ripples are noise in world space, stretched along a river's current,
// so they never repeat. The painter also records where moving-water overlays go (spots).

import { HALF_H, HALF_W } from "./iso";
import { NO_ROAD, NO_WATER, RES } from "./mapdata";
import { hash2, valueNoise } from "./noise";

export type RGB = [number, number, number];

/** A swatch ready to paint: band indices (slot * 4 + band) and, per slot, four colours. */
export interface PaintSwatch {
  w: number;
  h: number;
  index: Uint8Array;
  colours: RGB[][];
}

export interface PaintSetup {
  seed: number;
  size: number;
  /** Canvas pixel position of world origin (0, 0). */
  originX: number;
  originY: number;
  /** Paint per ground material index (map.data.materials). */
  materials: (PaintSwatch | null)[];
  /** Sand under wet ground: the sand swatch with the wet sand ramp. */
  wetSand: PaintSwatch | null;
  sandIndex: number;
  /** The "void" material (an interior's dark outside), or -1. */
  voidIndex: number;
  /** An interior: outside the map is void too, not darkened ground. */
  interior: boolean;
  /** Paint for blocked border ground, by blocked value (thicket, scree). */
  borders: (PaintSwatch | null)[];
  /** Per water feature (waterId): its bank material (-1 for none), how far it reaches, and
   *  whether its water is murky (swamps). */
  banks: { material: number; width: number; murky: boolean }[];
  water: { shallow: RGB[]; open: RGB[]; deep: RGB[]; foam: RGB[]; murky: RGB[] };
}

/** A rectangle of field samples, i0..i0+w-1 by j0..j0+h-1, with its own copy of each field. */
export interface FieldWindow {
  i0: number;
  j0: number;
  w: number;
  h: number;
  water: Float32Array;
  depth: Float32Array;
  flowX: Float32Array;
  flowY: Float32Array;
  shade: Float32Array;
  ground: Uint8Array;
  road: Uint8Array;
  rut: Uint8Array;
  waterId: Uint8Array;
  blocked: Uint8Array;
}

/** Overlay spot kinds: a glint, a streak drifting with the current, a ring on still water. */
export const SPARKLE = 0;
export const STREAK = 1;
export const RIPPLE = 2;
/** Numbers per spot: x, y (zoom-1 pixels from the world origin), kind, then the current's
 *  screen velocity in pixels per second. */
export const SPOT_STRIDE = 5;

/** How strongly slopes shift the band: one band at a slope of 1 / HILL_SHADE. */
export const HILL_SHADE = 7;
/** How far noise moves area and road edges, metres. Area edges are also moved by larger,
 *  slower noise (PATCH_WARP), so neighbouring grounds bulge into each other and break into
 *  patches and islands near the boundary instead of meeting along one line. */
const AREA_WARP = 0.9;
const PATCH_WARP = [5, 2.2] as const;
/** Ground chunks: the area lookup is split into small ragged cells, each of which may take
 *  its ground from up to CHUNK_JUMP metres away, scattering chunks of one ground into the
 *  next near their boundary (and changing nothing away from it). */
const CHUNK_CELL = 1.3;
const CHUNK_JUMP = 2.2;
const ROAD_WARP = 0.3;
/** Blocked ground follows the collision closely, so you see exactly where you can't go. */
const BORDER_WARP = 0.3;
/** A pixel of deeper water holds an overlay spot with this chance. */
const SPOT_CHANCE = 1 / 650;
const FALLBACK_GRASS: RGB = [86, 128, 56];
const VOID: RGB = [10, 9, 12];
/** Outside an outdoor map: nothing is drawn there, only the backdrop colour. */
const BEYOND: RGB = [22, 50, 63];
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

function sampleW(values: ArrayLike<number>, win: FieldWindow, x: number, y: number): number {
  const fx = Math.min(Math.max(x * RES - win.i0, 0), win.w - 1.001);
  const fy = Math.min(Math.max(y * RES - win.j0, 0), win.h - 1.001);
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const tx = fx - i;
  const ty = fy - j;
  const k = j * win.w + i;
  const a = values[k];
  const b = values[k + 1];
  const c = values[k + win.w];
  const d = values[k + win.w + 1];
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

function nearestW(values: Uint8Array, win: FieldWindow, x: number, y: number): number {
  const i = Math.min(win.w - 1, Math.max(0, Math.round(x * RES) - win.i0));
  const j = Math.min(win.h - 1, Math.max(0, Math.round(y * RES) - win.j0));
  return values[j * win.w + i];
}

export class Painter {
  constructor(readonly setup: PaintSetup) {}

  /**
   * The colour of one ground pixel (canvas coordinates at zoom 1). Records overlay spots
   * when given a list.
   */
  colourAt(px: number, py: number, win: FieldWindow, spots?: number[]): RGB {
    const s = this.setup;
    const sx = px - s.originX + 0.5;
    const sy = py - s.originY + 0.5;
    const a = sx / HALF_W;
    const b = sy / HALF_H;
    const x = (a + b) / 2;
    const y = (b - a) / 2;
    // Outside the map: nothing. The map's own edges (water, mountains, rocks, thicket)
    // show where the world stops.
    if (Math.max(-x, -y, x - s.size, y - s.size) > 0) return s.interior ? VOID : BEYOND;
    const water = sampleW(win.water, win, x, y);
    const dither = BAYER4[(py & 3) * 4 + (px & 3)];
    return water < 0 ? this.waterColour(px, py, x, y, water, dither, win, spots) : this.groundColour(px, py, x, y, water, dither, win);
  }

  private waterColour(px: number, py: number, x: number, y: number, water: number, dither: number, win: FieldWindow, spots?: number[]): RGB {
    const s = this.setup;
    const ramps = s.water;
    const seed = s.seed + 11;
    // Which feature's water this is, looked up through a little noise: where a clear creek
    // runs into a murky pool, the grid of the field would otherwise show as a row of teeth.
    const wx0 = (valueNoise(x * 1.3, y * 1.3, seed + 5) - 0.5) * 0.9;
    const wy0 = (valueNoise(x * 1.3, y * 1.3, seed + 6) - 0.5) * 0.9;
    const id = nearestW(win.waterId, win, x + wx0, y + wy0);
    const murky = id !== NO_WATER && s.banks[id]?.murky;
    // The foam line where the water meets the bank; in a swamp, a dull scum line.
    if (water > -0.1 - dither * 0.08) return murky ? ramps.murky[dither > 0.5 ? 3 : 2] : ramps.foam[dither > 0.5 ? 3 : 2];
    const depth = sampleW(win.depth, win, x, y);
    const fx = sampleW(win.flowX, win, x, y);
    const fy = sampleW(win.flowY, win, x, y);
    const speed = Math.hypot(fx, fy);
    // Noise moves where the ripples are looked up, so they wander instead of lining up in rows.
    const wx = x + (valueNoise(x * 0.23, y * 0.23, seed + 2) - 0.5) * 5;
    const wy = y + (valueNoise(x * 0.23, y * 0.23, seed + 3) - 0.5) * 5;
    let ripple: number;
    if (speed > 0.02) {
      // Along (u) and across (v) the current: long, thin ripples that follow the river.
      const u = (wx * fx + wy * fy) / speed;
      const v = (wy * fx - wx * fy) / speed;
      ripple = valueNoise(u * 0.3, v * 1.6, seed) * 0.65 + valueNoise(u * 0.9, v * 4.2, seed + 1) * 0.35;
    } else {
      // Still water: soft swells with finer chop over them.
      ripple = valueNoise(wx * 0.38, wy * 0.45, seed) * 0.65 + valueNoise(wx * 1.3, wy * 1.5, seed + 1) * 0.35;
    }
    // Depth wanders a little too, so a lake's bands do not just echo its shoreline.
    const d = depth + (valueNoise(x * 0.12, y * 0.12, seed + 4) - 0.5) * 0.9 + (ripple - 0.5) * 0.3 + (dither - 0.5) * 0.2;
    const ramp = murky ? ramps.murky : d < 0.42 ? ramps.shallow : d < 1.35 ? ramps.open : ramps.deep;
    let v = ripple + (dither - 0.5) * 0.2;
    if (water > -0.6) v += 0.16; // lighter where it laps the shore
    // Mostly one band, with light streaks and a few dark troughs.
    const band = v < 0.24 ? 0 : v < 0.64 ? 1 : v < 0.78 ? 2 : 3;

    if (spots && depth > 0.25 && hash2(px, py, s.seed + 13) < SPOT_CHANCE) {
      const pick = hash2(px, py, s.seed + 17);
      const kind = speed > 0.05 ? (pick < 0.7 ? STREAK : SPARKLE) : pick < 0.35 ? RIPPLE : SPARKLE;
      spots.push(px - s.originX, py - s.originY, kind, (fx - fy) * HALF_W, (fx + fy) * HALF_H);
    }
    return ramp[band];
  }

  private groundColour(px: number, py: number, x: number, y: number, water: number, dither: number, win: FieldWindow): RGB {
    const s = this.setup;
    const seed = s.seed + 7;
    // Ragged edges: noise moves where the material is looked up, and the dither breaks the
    // last pixel step.
    const nx = valueNoise(x * 1.7, y * 1.7, seed + 3) - 0.5 + (dither - 0.5) * 0.25;
    const ny = valueNoise(x * 1.7, y * 1.7, seed + 4) - 0.5 + (dither - 0.5) * 0.25;
    let paint: PaintSwatch | null = null;
    let wet = false;
    const id = water < 4 ? nearestW(win.waterId, win, x, y) : NO_WATER;
    const bank = id !== NO_WATER ? s.banks[id] : undefined;
    if (water < 0.3 + nx * 0.4) wet = true;
    if (bank && bank.material >= 0 && water < bank.width + nx * 0.8) {
      paint = wet && bank.material === s.sandIndex ? s.wetSand : s.materials[bank.material];
      if (paint === s.wetSand) wet = false;
    }
    let rut = false;
    if (!paint && !s.interior) {
      const kind = nearestW(win.blocked, win, x + nx * BORDER_WARP, y + ny * BORDER_WARP);
      if (kind) paint = s.borders[kind] ?? null;
    }
    if (!paint) {
      const road = nearestW(win.road, win, x + nx * ROAD_WARP, y + ny * ROAD_WARP);
      // Wheel ruts: a band darker near each rut's line, wider and narrower as noise wanders
      // along the road, sometimes worn away.
      if (road !== NO_ROAD) {
        const wander = valueNoise(x * 0.7, y * 0.7, seed + 9);
        rut = wander > 0.18 && sampleW(win.rut, win, x, y) < 7 + wander * 12 + (dither - 0.5) * 6;
      }
      let index = road;
      if (road === NO_ROAD) {
        const px1 = (valueNoise(x * 0.21, y * 0.21, seed + 21) - 0.5) * PATCH_WARP[0] + (valueNoise(x * 0.62, y * 0.62, seed + 23) - 0.5) * PATCH_WARP[1];
        const py1 = (valueNoise(x * 0.21, y * 0.21, seed + 22) - 0.5) * PATCH_WARP[0] + (valueNoise(x * 0.62, y * 0.62, seed + 24) - 0.5) * PATCH_WARP[1];
        // Which ragged chunk this pixel is in, and how far that chunk looks for its ground.
        const cx = Math.floor((x + nx * 0.9) / CHUNK_CELL);
        const cy = Math.floor((y + ny * 0.9) / CHUNK_CELL);
        const pick = hash2(cx, cy, seed + 31);
        const jx = pick < 0.35 ? (hash2(cx, cy, seed + 32) - 0.5) * 2 * CHUNK_JUMP : 0;
        const jy = pick < 0.35 ? (hash2(cx, cy, seed + 33) - 0.5) * 2 * CHUNK_JUMP : 0;
        index = nearestW(win.ground, win, x + nx * AREA_WARP + px1 + jx, y + ny * AREA_WARP + py1 + jy);
      }
      if (index === s.voidIndex) return VOID;
      paint = s.materials[index] ?? null;
    }
    if (!paint) return FALLBACK_GRASS;

    const value = paint.index[(py % paint.h) * paint.w + (px % paint.w)];
    const slot = value >> 2;
    let shift = Math.round(sampleW(win.shade, win, x, y) + dither - 0.5);
    shift = Math.max(-1, Math.min(1, shift));
    if (wet) shift -= 1; // wet ground at the waterline is a band darker
    if (rut) shift -= 1;
    const band = Math.max(0, Math.min(3, (value & 3) + shift));
    return paint.colours[slot][band];
  }
}

/** Paints one square chunk of `size` pixels whose top-left is (left, top) on the canvas. */
export function paintChunk(painter: Painter, win: FieldWindow, left: number, top: number, size: number) {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const spots: number[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const col = painter.colourAt(left + x, top + y, win, spots);
      const o = (y * size + x) * 4;
      pixels[o] = col[0];
      pixels[o + 1] = col[1];
      pixels[o + 2] = col[2];
      pixels[o + 3] = 255;
    }
  }
  return { pixels, spots: new Float32Array(spots) };
}
