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
//
// Everything is read in the world, not the map: every noise at world metres with the world
// seed, and the swatches and dither tiled on world screen pixels, so the ground runs on across
// a map's edge into its neighbour's. Materials and water features are the world palette's
// (Palette): a window's ground, road and waterId are already turned into its numbers.

import { HALF_H, HALF_W, worldToScreen } from "./iso";
import { NO_ROAD, type Pt, RES, WORLD_SEED } from "./mapdata";
import { hash2, valueNoise } from "./noise";

export type RGB = [number, number, number];

/** A swatch ready to paint: band indices (slot * 4 + band) and, per slot, four colours. */
export interface PaintSwatch {
  w: number;
  h: number;
  index: Uint8Array;
  colours: RGB[][];
}

/** The map being painted: where it is, on its canvas and in the world. */
export interface PaintSetup {
  size: number;
  /** Canvas pixel position of the map's own (0, 0). */
  originX: number;
  originY: number;
  /** The map's (0, 0) in world metres (its region's origin), where noise is read. */
  origin: Pt;
  /** An interior: outside the map is void too, not darkened ground. */
  interior: boolean;
  /** Its floor is shut in by solid blocks (walls.ts, layBlocks): it is painted on in under them, so that
   *  no dark shows at their foot. */
  blocks?: boolean;
  /** The world's ground (WorldTerrain): the canvas is the world's screen (origin (0, 0)), the
   *  window's samples are world samples, and the ground is what lies in its `rects`. */
  world?: boolean;
}

/** A water feature in the world palette: its bank material (a world material, -1 for none),
 *  how far the bank reaches, and whether its water is murky (swamps, foul water). */
export interface PaintBank {
  material: number;
  width: number;
  murky: boolean;
  /** Dyed water: the ramp it is painted with, in place of the others. */
  dye?: RGB[];
  /** The sea: its sand shows the strand lines the tide leaves (STRAND). */
  sea: boolean;
}

/** The world palette: every ground material and water feature of the maps placed so far, by
 *  world number, and the paint that is the same everywhere. It only grows. */
export interface Palette {
  /** Paint per world material. */
  materials: (PaintSwatch | null)[];
  /** Per world water feature (a window's waterId). */
  banks: PaintBank[];
  /** Sand under wet ground: the sand swatch with the wet sand ramp. */
  wetSand: PaintSwatch | null;
  /** World numbers of sand and of "void" (an interior's dark outside), or -1. */
  sandIndex: number;
  voidIndex: number;
  /** Paint for blocked border ground, by blocked value (thicket, scree). */
  borders: (PaintSwatch | null)[];
  water: { shallow: RGB[]; open: RGB[]; deep: RGB[]; foam: RGB[]; murky: RGB[] };
}

/** No water feature here, in a window's waterId. */
export const WORLD_NO_WATER = 0xffff;

/** A rectangle of field samples, i0..i0+w-1 by j0..j0+h-1, with its own copy of each field;
 *  ground, road and waterId in the world palette's numbers. */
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
  waterId: Uint16Array;
  blocked: Uint8Array;
  /** The world's ground: the squares of the regions placed by the window (x0, y0, x1, y1 in
   *  world metres, four numbers each). Outside them all is beyond. */
  rects?: Float32Array;
}

/** Overlay spot kinds: a glint, a streak drifting with the current, a small wave crest on still water. */
export const SPARKLE = 0;
export const STREAK = 1;
export const WAVE = 2;
/** Numbers per spot: x, y (zoom-1 pixels from the world origin), kind, then the current's
 *  screen velocity in pixels per second. */
export const SPOT_STRIDE = 5;

/** How strongly slopes shift the band: one band at a slope of 1 / HILL_SHADE. */
export const HILL_SHADE = 7;
/** How far noise moves area and road edges, metres. Area edges are also moved by larger,
 *  slower noise (PATCH_WARP), so neighbouring grounds bulge into each other and break into
 *  patches and islands near the boundary instead of meeting along one line. */
const AREA_WARP = 0.9;
/** The same for the edge of an interior's floor against the dark. */
const VOID_WARP = 0.7;
/** How far a floor goes on under the solid blocks round it, metres: where to look for it from there. */
const UNDER_BLOCKS = [[0.5, 0], [0, 0.5], [-0.5, 0], [0, -0.5], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]] as const;
const PATCH_WARP = [5, 2.2] as const;
/** Ground chunks: the area lookup is split into small ragged cells, each of which may take
 *  its ground from up to CHUNK_JUMP metres away, scattering chunks of one ground into the
 *  next near their boundary (and changing nothing away from it). */
const CHUNK_CELL = 1.3;
const CHUNK_JUMP = 2.2;
const ROAD_WARP = 0.3;
/** Blocked ground follows the collision closely, so you see exactly where you can't go. */
const BORDER_WARP = 0.3;
/** The lines the tide leaves on the sea's sand, running along the shore: each at `at` metres
 *  up from the water (all wandering together along the coast), `w` metres across (give or
 *  take), broken where noise along it falls under `gap`, and `strength` as strong as the main
 *  one. The high-tide mark is the main
 *  one, nearly unbroken; a second just above it now and then, and a faint one lower down. */
const STRAND = [
  { at: 1.75, w: 0.13, gap: 0.3, strength: 1 },
  { at: 2.1, w: 0.1, gap: 0.55, strength: 0.7 },
  { at: 1.0, w: 0.08, gap: 0.68, strength: 0.6 },
] as const;
/** At most this share of a line's pixels are a band lighter, so the lines are faint. */
const STRAND_STRENGTH = 0.45;
/** How far the strand lines wander up and down the beach along the coast, metres. */
const STRAND_WANDER = 1.3;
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

function nearestW(values: Uint8Array | Uint16Array, win: FieldWindow, x: number, y: number): number {
  const i = Math.min(win.w - 1, Math.max(0, Math.round(x * RES) - win.i0));
  const j = Math.min(win.h - 1, Math.max(0, Math.round(y * RES) - win.j0));
  return values[j * win.w + i];
}

function inRects(rects: Float32Array, x: number, y: number): boolean {
  for (let k = 0; k < rects.length; k += 4) if (x >= rects[k] && y >= rects[k + 1] && x <= rects[k + 2] && y <= rects[k + 3]) return true;
  return false;
}

/** A swatch's value at a world screen pixel (tiled, so it runs on across maps). */
function swatchAt(paint: PaintSwatch, gx: number, gy: number): number {
  const u = ((gx % paint.w) + paint.w) % paint.w;
  const v = ((gy % paint.h) + paint.h) % paint.h;
  return paint.index[v * paint.w + u];
}

export class Painter {
  /** The map's (0, 0) on the world's screen at zoom 1, pixels (fractional). */
  private readonly shiftX: number;
  private readonly shiftY: number;

  constructor(
    readonly setup: PaintSetup,
    /** Shared and growing: read at each pixel, never copied. */
    readonly palette: Palette,
  ) {
    const shift = worldToScreen(setup.origin[0], setup.origin[1]);
    this.shiftX = shift.x;
    this.shiftY = shift.y;
  }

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
    let x = (a + b) / 2;
    let y = (b - a) / 2;
    // Outside the map: nothing. The map's own edges (water, mountains, rocks, thicket)
    // show where the world stops.
    if (s.world ? !inRects(win.rects!, x, y) : Math.max(-x, -y, x - s.size, y - s.size) > 0) return s.interior ? VOID : BEYOND;
    // A room or a cave ends with its floor, water and banks too: a rough edge, but close to
    // the true one, so a narrow passage's floor is whole and shows where one can walk.
    if (s.blocks && this.palette.voidIndex >= 0) {
      const dark = (dx: number, dy: number) => nearestW(win.ground, win, x + dx, y + dy) === this.palette.voidIndex;
      if (dark(0, 0)) {
        const near = UNDER_BLOCKS.find(([dx, dy]) => !dark(dx, dy));
        if (!near) return VOID;
        [x, y] = [x + near[0], y + near[1]];
      }
    } else if (s.interior && this.palette.voidIndex >= 0) {
      const X = x + s.origin[0], Y = y + s.origin[1];
      const wx = (valueNoise(X * 1.7, Y * 1.7, WORLD_SEED + 10) - 0.5) * VOID_WARP, wy = (valueNoise(X * 1.7, Y * 1.7, WORLD_SEED + 11) - 0.5) * VOID_WARP;
      if (nearestW(win.ground, win, x + wx, y + wy) === this.palette.voidIndex) return VOID;
    }
    const water = sampleW(win.water, win, x, y);
    // The pixel on the world's screen: what the dither and the swatches tile on.
    const gx = Math.floor(sx + this.shiftX);
    const gy = Math.floor(sy + this.shiftY);
    const dither = BAYER4[(gy & 3) * 4 + (gx & 3)];
    return water < 0
      ? this.waterColour(px, py, gx, gy, x, y, water, dither, win, spots)
      : this.groundColour(gx, gy, x, y, water, dither, win);
  }

  private waterColour(px: number, py: number, gx: number, gy: number, x: number, y: number, water: number, dither: number, win: FieldWindow, spots?: number[]): RGB {
    const s = this.setup;
    const pal = this.palette;
    const ramps = pal.water;
    const seed = WORLD_SEED + 11;
    // World metres, where the noise is read.
    const X = x + s.origin[0];
    const Y = y + s.origin[1];
    // Which feature's water this is, looked up through a little noise: where a clear creek
    // runs into a murky pool, the grid of the field would otherwise show as a row of teeth.
    const wx0 = (valueNoise(X * 1.3, Y * 1.3, seed + 5) - 0.5) * 0.9;
    const wy0 = (valueNoise(X * 1.3, Y * 1.3, seed + 6) - 0.5) * 0.9;
    const id = nearestW(win.waterId, win, x + wx0, y + wy0);
    const murky = id !== WORLD_NO_WATER && pal.banks[id]?.murky;
    const dye = id === WORLD_NO_WATER ? undefined : pal.banks[id]?.dye;
    if (dye && water > -0.1 - dither * 0.08) return dye[dither > 0.5 ? 3 : 2];
    // The foam line where the water meets the bank; in a swamp, a dull scum line.
    if (water > -0.1 - dither * 0.08) return murky ? ramps.murky[dither > 0.5 ? 3 : 2] : ramps.foam[dither > 0.5 ? 3 : 2];
    const depth = sampleW(win.depth, win, x, y);
    const fx = sampleW(win.flowX, win, x, y);
    const fy = sampleW(win.flowY, win, x, y);
    const speed = Math.hypot(fx, fy);
    // Noise moves where the ripples are looked up, so they wander instead of lining up in rows.
    const wx = X + (valueNoise(X * 0.23, Y * 0.23, seed + 2) - 0.5) * 5;
    const wy = Y + (valueNoise(X * 0.23, Y * 0.23, seed + 3) - 0.5) * 5;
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
    const d = depth + (valueNoise(X * 0.12, Y * 0.12, seed + 4) - 0.5) * 0.9 + (ripple - 0.5) * 0.3 + (dither - 0.5) * 0.2;
    const ramp = dye ? dye : murky ? ramps.murky : d < 0.42 ? ramps.shallow : d < 1.35 ? ramps.open : ramps.deep;
    let v = ripple + (dither - 0.5) * 0.2;
    if (water > -0.6) v += 0.16; // lighter where it laps the shore
    // Mostly one band, with light streaks and a few dark troughs.
    const band = v < 0.24 ? 0 : v < 0.64 ? 1 : v < 0.78 ? 2 : 3;

    if (spots && depth > 0.25 && hash2(gx, gy, WORLD_SEED + 13) < SPOT_CHANCE) {
      const pick = hash2(gx, gy, WORLD_SEED + 17);
      const kind = speed > 0.05 ? (pick < 0.7 ? STREAK : SPARKLE) : pick < 0.35 ? WAVE : SPARKLE;
      spots.push(px - s.originX, py - s.originY, kind, (fx - fy) * HALF_W, (fx + fy) * HALF_H);
    }
    return ramp[band];
  }

  private groundColour(gx: number, gy: number, x: number, y: number, water: number, dither: number, win: FieldWindow): RGB {
    const s = this.setup;
    const pal = this.palette;
    const seed = WORLD_SEED + 7;
    // World metres, where the noise is read.
    const X = x + s.origin[0];
    const Y = y + s.origin[1];
    // Ragged edges: noise moves where the material is looked up, and the dither breaks the
    // last pixel step.
    const nx = valueNoise(X * 1.7, Y * 1.7, seed + 3) - 0.5 + (dither - 0.5) * 0.25;
    const ny = valueNoise(X * 1.7, Y * 1.7, seed + 4) - 0.5 + (dither - 0.5) * 0.25;
    let paint: PaintSwatch | null = null;
    let wet = false;
    const id = water < 4 ? nearestW(win.waterId, win, x, y) : WORLD_NO_WATER;
    const bank = id !== WORLD_NO_WATER ? pal.banks[id] : undefined;
    if (water < 0.3 + nx * 0.4) wet = true;
    if (bank && bank.material >= 0 && water < bank.width + nx * 0.8) {
      paint = wet && bank.material === pal.sandIndex ? pal.wetSand : pal.materials[bank.material];
      if (paint === pal.wetSand) wet = false;
    }
    let rut = false;
    if (!paint && !s.interior) {
      const kind = nearestW(win.blocked, win, x + nx * BORDER_WARP, y + ny * BORDER_WARP);
      if (kind) paint = pal.borders[kind] ?? null;
    }
    if (!paint) {
      const road = nearestW(win.road, win, x + nx * ROAD_WARP, y + ny * ROAD_WARP);
      // Wheel ruts: a band darker near each rut's line, wider and narrower as noise wanders
      // along the road, sometimes worn away.
      if (road !== NO_ROAD) {
        const wander = valueNoise(X * 0.7, Y * 0.7, seed + 9);
        rut = wander > 0.18 && sampleW(win.rut, win, x, y) < 7 + wander * 12 + (dither - 0.5) * 6;
      }
      let index = road;
      if (road === NO_ROAD) {
        const px1 = (valueNoise(X * 0.21, Y * 0.21, seed + 21) - 0.5) * PATCH_WARP[0] + (valueNoise(X * 0.62, Y * 0.62, seed + 23) - 0.5) * PATCH_WARP[1];
        const py1 = (valueNoise(X * 0.21, Y * 0.21, seed + 22) - 0.5) * PATCH_WARP[0] + (valueNoise(X * 0.62, Y * 0.62, seed + 24) - 0.5) * PATCH_WARP[1];
        // Which ragged chunk this pixel is in, and how far that chunk looks for its ground.
        const cx = Math.floor((X + nx * 0.9) / CHUNK_CELL);
        const cy = Math.floor((Y + ny * 0.9) / CHUNK_CELL);
        const pick = hash2(cx, cy, seed + 31);
        const jx = pick < 0.35 ? (hash2(cx, cy, seed + 32) - 0.5) * 2 * CHUNK_JUMP : 0;
        const jy = pick < 0.35 ? (hash2(cx, cy, seed + 33) - 0.5) * 2 * CHUNK_JUMP : 0;
        index = nearestW(win.ground, win, x + nx * AREA_WARP + px1 + jx, y + ny * AREA_WARP + py1 + jy);
      }
      // Indoors the dark was settled in colourAt: what is left is the floor's own ground.
      if (index === pal.voidIndex) index = nearestW(win.ground, win, x, y);
      if (index === pal.voidIndex) return VOID;
      paint = pal.materials[index] ?? null;
    }
    if (!paint) return FALLBACK_GRASS;

    const value = swatchAt(paint, gx, gy);
    const slot = value >> 2;
    let shift = Math.round(sampleW(win.shade, win, x, y) + dither - 0.5);
    shift = Math.max(-1, Math.min(1, shift));
    if (wet) shift -= 1; // wet ground at the waterline is a band darker
    if (rut) shift -= 1;
    // The tide's strand lines: a faint lightening on a share of the pixels, by the dither.
    if (bank?.sea && pal.sandIndex >= 0 && (paint === pal.wetSand || paint === pal.materials[pal.sandIndex]) && strandAt(X, Y, water) > dither) shift += 1;
    const band = Math.max(0, Math.min(3, (value & 3) + shift));
    return paint.colours[slot][band];
  }
}

/** The tide's strand lines (STRAND) on the sea's sand at world (X, Y), `water` metres from
 *  the sea: how strongly a line lightens the sand there, 0 to STRAND_STRENGTH, fading to
 *  nothing at its edges and patchy along it, so it reads as a faint mark, not a furrow. They
 *  follow the distance from the water, so they run along the shore however it turns. */
function strandAt(X: number, Y: number, water: number): number {
  const seed = WORLD_SEED + 41;
  const wander = (valueNoise(X * 0.05, Y * 0.05, seed) - 0.5) * STRAND_WANDER + (valueNoise(X * 0.22, Y * 0.22, seed + 1) - 0.5) * 0.35;
  let most = 0;
  for (let i = 0; i < STRAND.length; i++) {
    const line = STRAND[i];
    const d = water - (line.at + wander);
    if (d > 0.4 || d < -0.4) continue;
    const along = valueNoise(X * 0.28, Y * 0.28, seed + 2 + i);
    if (along < line.gap) continue;
    const w = line.w * (0.7 + 0.9 * valueNoise(X * 0.8, Y * 0.8, seed + 6 + i));
    const across = 1 - Math.abs(d) / w;
    if (across <= 0) continue;
    // Patchy along its length: fine noise thins it into a scatter of pale grains in places.
    const grain = valueNoise(X * 3.1, Y * 3.1, seed + 9 + i);
    const fade = Math.min(1, (along - line.gap) / 0.15);
    most = Math.max(most, STRAND_STRENGTH * line.strength * across * fade * (0.4 + 0.6 * grain));
  }
  return most;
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
