// Baking props into a painted ground chunk: decks, decoration and cast shadows, composited in
// software on the chunk's pixels by the paint workers (paint.worker.ts), so the main thread
// only puts the finished pixels on a canvas.
//
// The workers never see the landscape atlases (several hundred MB decoded). Each is sent only
// the sprite rectangles its chunks use (terrain.ts), and keeps them up to a budget. A shadow
// is a flat colour (the sprite generator draws every one in one shade), so it travels as its
// alpha and that colour: a quarter of the size.

/** A sprite rectangle cut from an atlas: RGBA, or (`rgb` set) one colour with an alpha each. */
export interface Sprite {
  w: number;
  h: number;
  rgb: [number, number, number] | null;
  data: Uint8ClampedArray;
}

/**
 * What a chunk bakes: `ops` holds [sprite id, x, y] for each sprite, x and y its top-left in
 * the chunk's pixels; `ends` where each layer ends in it, in drawing order: decks, decoration
 * shadows, decoration, standing props' shadows.
 */
export interface BakeList {
  ops: Int32Array;
  ends: [number, number, number, number];
  /** How dark the shadows are drawn (the landscape's shadow_opacity). */
  shadowOpacity: number;
}

/** Layers drawn as shadows: through a mask, so overlapping shadows darken only once. */
const SHADOW_LAYERS = [false, true, false, true];

let mask: Float32Array | null = null;

/** Bakes a chunk's props into its pixels (size x size, opaque RGBA). */
export function bake(pixels: Uint8ClampedArray, size: number, list: BakeList, sprites: Map<number, Sprite>): void {
  if (!mask || mask.length !== size * size * 4) mask = new Float32Array(size * size * 4);
  let start = 0;
  for (let layer = 0; layer < 4; layer++) {
    const end = list.ends[layer];
    if (end > start) {
      if (SHADOW_LAYERS[layer]) shadows(pixels, size, list, start, end, sprites, mask);
      else for (let o = start; o < end; o += 3) over(pixels, size, sprites.get(list.ops[o]), list.ops[o + 1], list.ops[o + 2]);
    }
    start = end;
  }
}

/** The part of a sprite at (x, y) that lies in the chunk: [x0, y0, x1, y1] in the sprite. */
function clip(s: Sprite, x: number, y: number, size: number): [number, number, number, number] {
  return [Math.max(0, -x), Math.max(0, -y), Math.min(s.w, size - x), Math.min(s.h, size - y)];
}

/** Draws a sprite over the pixels (source-over, as drawImage does). */
function over(px: Uint8ClampedArray, size: number, s: Sprite | undefined, x: number, y: number): void {
  if (!s) return;
  const [x0, y0, x1, y1] = clip(s, x, y, size);
  const d = s.data;
  for (let sy = y0; sy < y1; sy++) {
    for (let sx = x0; sx < x1; sx++) {
      const k = sy * s.w + sx;
      const a = s.rgb ? d[k] : d[k * 4 + 3];
      if (!a) continue;
      const o = ((y + sy) * size + x + sx) * 4;
      const r = s.rgb ? s.rgb[0] : d[k * 4];
      const g = s.rgb ? s.rgb[1] : d[k * 4 + 1];
      const b = s.rgb ? s.rgb[2] : d[k * 4 + 2];
      if (a === 255) {
        px[o] = r;
        px[o + 1] = g;
        px[o + 2] = b;
      } else {
        const t = a / 255;
        px[o] = r * t + px[o] * (1 - t);
        px[o + 1] = g * t + px[o + 1] * (1 - t);
        px[o + 2] = b * t + px[o + 2] * (1 - t);
      }
    }
  }
}

/**
 * Draws a layer of shadows: each into a mask (premultiplied, source-over), then the mask over
 * the pixels at the shadow opacity, as a canvas mask drawn with globalAlpha would be.
 */
function shadows(
  px: Uint8ClampedArray, size: number, list: BakeList, start: number, end: number,
  sprites: Map<number, Sprite>, m: Float32Array,
): void {
  // Only the part of the mask the shadows touch is cleared and read.
  let bx0 = size;
  let by0 = size;
  let bx1 = 0;
  let by1 = 0;
  for (let o = start; o < end; o += 3) {
    const s = sprites.get(list.ops[o]);
    if (!s) continue;
    const x = list.ops[o + 1];
    const y = list.ops[o + 2];
    const [x0, y0, x1, y1] = clip(s, x, y, size);
    if (x1 <= x0 || y1 <= y0) continue;
    bx0 = Math.min(bx0, x + x0);
    by0 = Math.min(by0, y + y0);
    bx1 = Math.max(bx1, x + x1);
    by1 = Math.max(by1, y + y1);
  }
  if (bx1 <= bx0 || by1 <= by0) return;
  for (let y = by0; y < by1; y++) m.fill(0, (y * size + bx0) * 4, (y * size + bx1) * 4);
  for (let o = start; o < end; o += 3) {
    const s = sprites.get(list.ops[o]);
    if (!s) continue;
    const x = list.ops[o + 1];
    const y = list.ops[o + 2];
    const [x0, y0, x1, y1] = clip(s, x, y, size);
    const d = s.data;
    for (let sy = y0; sy < y1; sy++) {
      for (let sx = x0; sx < x1; sx++) {
        const k = sy * s.w + sx;
        const a = (s.rgb ? d[k] : d[k * 4 + 3]) / 255;
        if (!a) continue;
        const q = ((y + sy) * size + x + sx) * 4;
        const keep = 1 - a;
        m[q] = (s.rgb ? s.rgb[0] : d[k * 4]) * a + m[q] * keep;
        m[q + 1] = (s.rgb ? s.rgb[1] : d[k * 4 + 1]) * a + m[q + 1] * keep;
        m[q + 2] = (s.rgb ? s.rgb[2] : d[k * 4 + 2]) * a + m[q + 2] * keep;
        m[q + 3] = a + m[q + 3] * keep;
      }
    }
  }
  const op = list.shadowOpacity;
  for (let y = by0; y < by1; y++) {
    for (let x = bx0; x < bx1; x++) {
      const q = (y * size + x) * 4;
      const a = m[q + 3] * op;
      if (!a) continue;
      const keep = 1 - a;
      px[q] = m[q] * op + px[q] * keep;
      px[q + 1] = m[q + 1] * op + px[q + 1] * keep;
      px[q + 2] = m[q + 2] * op + px[q + 2] * keep;
    }
  }
}
