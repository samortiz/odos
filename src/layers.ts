// Gear layers worn together: merged into one sheet, keeping in each pixel the layer nearest
// the camera (each layer sheet has a depth image laid out like it; larger is nearer).
//
// A layer sheet already leaves out what the body hides (the sprite generator renders it with
// the body as a mask), so the body needs no depth: only where two layers overlap, a shield
// before or behind a mail shirt, does depth decide. Merging runs once per outfit, so drawing
// stays one sheet over the base, as with a single layer.

import type { FrameRect, SpriteSheet } from "./assets";

/** A layer to merge: its sheet (recoloured or not) and its pixels and depth. */
export interface DepthLayer {
  sheet: SpriteSheet;
  color: ImageData;
  depth: ImageData;
}

/** An image's or canvas's pixels. */
export function pixelsOf(image: HTMLImageElement | HTMLCanvasElement): ImageData {
  if (image instanceof HTMLCanvasElement) {
    return image.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, image.width, image.height);
  }
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

interface Piece {
  key: string;
  index: number;
  /** Where the piece sits in the frame cell. */
  ox: number;
  oy: number;
  w: number;
  h: number;
  data: Uint8ClampedArray;
  /** Its place in the merged sheet. */
  x: number;
  y: number;
}

const SHEET_WIDTH = 2048;
const GAP = 1;

/** One sheet of several layers, nearest pixel first. The layers share animations and frames. */
export function mergeLayers(layers: DepthLayer[], name: string): SpriteSheet {
  const first = layers[0].sheet.meta;
  const pieces: Piece[] = [];
  for (const key of Object.keys(first.animations)) {
    const count = first.animations[key].frames.length;
    for (let index = 0; index < count; index++) {
      const parts: [DepthLayer, FrameRect][] = [];
      for (const layer of layers) {
        const r = layer.sheet.meta.animations[key]?.frames[index];
        if (r && r.w > 1) parts.push([layer, r]);
      }
      if (!parts.length) {
        pieces.push({ key, index, ox: 0, oy: 0, w: 1, h: 1, data: new Uint8ClampedArray(4), x: 0, y: 0 });
        continue;
      }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [, r] of parts) {
        x0 = Math.min(x0, r.ox ?? 0);
        y0 = Math.min(y0, r.oy ?? 0);
        x1 = Math.max(x1, (r.ox ?? 0) + r.w);
        y1 = Math.max(y1, (r.oy ?? 0) + r.h);
      }
      const w = x1 - x0;
      const h = y1 - y0;
      const data = new Uint8ClampedArray(w * h * 4);
      const best = new Uint8Array(w * h);
      for (const [layer, r] of parts) {
        const stride = layer.color.width;
        const color = layer.color.data;
        const depth = layer.depth.data;
        const dx = (r.ox ?? 0) - x0;
        const dy = (r.oy ?? 0) - y0;
        for (let yy = 0; yy < r.h; yy++) {
          let src = ((r.y + yy) * stride + r.x) * 4;
          let dst = (dy + yy) * w + dx;
          for (let xx = 0; xx < r.w; xx++, src += 4, dst++) {
            if (color[src + 3] === 0) continue;
            const d = depth[src];
            if (d <= best[dst]) continue;
            best[dst] = d;
            data[dst * 4] = color[src];
            data[dst * 4 + 1] = color[src + 1];
            data[dst * 4 + 2] = color[src + 2];
            data[dst * 4 + 3] = color[src + 3];
          }
        }
      }
      pieces.push({ key, index, ox: x0, oy: y0, w, h, data, x: 0, y: 0 });
    }
  }

  // Shelf packing, tallest first.
  const order = [...pieces].sort((a, b) => b.h - a.h);
  let x = 0, y = 0, shelf = 0;
  for (const p of order) {
    if (x + p.w > SHEET_WIDTH) {
      x = 0;
      y += shelf + GAP;
      shelf = 0;
    }
    p.x = x;
    p.y = y;
    x += p.w + GAP;
    shelf = Math.max(shelf, p.h);
  }
  const canvas = document.createElement("canvas");
  canvas.width = SHEET_WIDTH;
  canvas.height = Math.max(1, y + shelf);
  const ctx = canvas.getContext("2d")!;
  const out = ctx.createImageData(canvas.width, canvas.height);
  for (const p of pieces) {
    for (let row = 0; row < p.h; row++) {
      out.data.set(p.data.subarray(row * p.w * 4, (row + 1) * p.w * 4), ((p.y + row) * canvas.width + p.x) * 4);
    }
  }
  ctx.putImageData(out, 0, 0);

  const animations = Object.fromEntries(
    Object.entries(first.animations).map(([key, a]) => [key, { ...a, frames: [] as FrameRect[] }]),
  );
  for (const p of pieces) animations[p.key].frames[p.index] = { x: p.x, y: p.y, w: p.w, h: p.h, ox: p.ox, oy: p.oy };
  return { meta: { ...first, animations }, image: canvas, variant: name };
}
