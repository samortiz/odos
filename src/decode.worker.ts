/**
 * Fetches and decodes pictures off the main thread (pictures.ts), where a big sheet or atlas
 * would hold up the frame it is first drawn in: character sheets, recoloured ones, and the
 * landscape's atlases, cut up into pages.
 */
import type { FrameRect } from "./assets";
import { recolourPixels } from "./pixels";

/** A picture as it is; the same in other colours, once for each of `swaps`; or an atlas. */
export type DecodeJob =
  | { kind: "picture"; url: string }
  | { kind: "recolour"; url: string; swaps: [number, number][][] }
  | { kind: "atlas"; url: string; sprites: FrameRect[]; cuts: FrameRect[]; shadows: FrameRect[] };

/** An atlas taken apart: its sprites on pages (`at`: page, x, y of each), the alpha of all of it,
 *  the pixels of the sprites asked for whole (`cuts`), and the colour of its shadows. */
export interface AtlasParts {
  width: number;
  pages: ImageBitmap[];
  at: Int32Array;
  alpha: Uint8ClampedArray;
  cuts: Uint8ClampedArray[];
  shadowRgb: [number, number, number];
}

export type DecodeReply = { id: number; error: string } | { id: number; images: ImageBitmap[] } | { id: number; atlas: AtlasParts };

/** A page's side: any graphics card can hold one whole (an atlas may be taller than a card's
 *  largest texture), and only the pages in sight are sent to it. */
const PAGE = 2048;
const GAP = 1;
/** Rows of an atlas read back at a time. */
const ROWS = 1024;

const post = (reply: DecodeReply, moved: Transferable[] = []) => (self as unknown as Worker).postMessage(reply, moved);

async function decode(url: string): Promise<ImageBitmap> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}`);
  return createImageBitmap(await res.blob());
}

function surface(w: number, h: number): OffscreenCanvasRenderingContext2D {
  return new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
}

function recolours(image: ImageBitmap, swaps: [number, number][][]): ImageBitmap[] {
  return swaps.map((swap) => {
    const ctx = surface(image.width, image.height);
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height);
    recolourPixels(pixels.data, new Map(swap));
    ctx.putImageData(pixels, 0, 0);
    return ctx.canvas.transferToImageBitmap();
  });
}

function atlas(image: ImageBitmap, sprites: FrameRect[], cutRects: FrameRect[], shadows: FrameRect[]): AtlasParts {
  const { width, height } = image;
  const alpha = new Uint8ClampedArray(width * height);
  const band = surface(width, Math.min(ROWS, height));
  for (let y = 0; y < height; y += ROWS) {
    const rows = Math.min(ROWS, height - y);
    band.clearRect(0, 0, width, rows);
    band.drawImage(image, 0, y, width, rows, 0, 0, width, rows);
    const d = band.getImageData(0, 0, width, rows).data;
    for (let i = 0, o = y * width; i < width * rows; i++, o++) alpha[o] = d[i * 4 + 3];
  }
  const read = (r: FrameRect): Uint8ClampedArray => {
    const ctx = surface(r.w, r.h);
    ctx.drawImage(image, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return ctx.getImageData(0, 0, r.w, r.h).data;
  };

  // The colour of its shadows: the first solid pixel of the first shadow that has one.
  let shadowRgb: [number, number, number] = [0, 0, 0];
  find: for (const s of shadows) {
    const d = read(s);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      shadowRgb = [d[i], d[i + 1], d[i + 2]];
      break find;
    }
  }

  // The sprites on pages, on shelves, tallest first. (The shadows stay off: they are baked into
  // the ground from the alpha, never drawn.)
  const at = new Int32Array(sprites.length * 3);
  const sizes: { w: number; h: number }[] = [];
  let x = 0, y = 0, shelf = 0;
  for (const i of sprites.map((_, k) => k).sort((a, b) => sprites[b].h - sprites[a].h)) {
    const { w, h } = sprites[i];
    if (x + w > PAGE) {
      x = 0;
      y += shelf;
      shelf = 0;
    }
    if (!sizes.length || y + h > PAGE) {
      sizes.push({ w: PAGE, h: 0 });
      x = y = shelf = 0;
    }
    const page = sizes[sizes.length - 1];
    at.set([sizes.length - 1, x, y], i * 3);
    page.w = Math.max(page.w, w);
    page.h = Math.max(page.h, y + h);
    x += w + GAP;
    shelf = Math.max(shelf, h + GAP);
  }
  const contexts = sizes.map((s) => surface(s.w, s.h));
  sprites.forEach((r, i) => contexts[at[i * 3]].drawImage(image, r.x, r.y, r.w, r.h, at[i * 3 + 1], at[i * 3 + 2], r.w, r.h));
  return { width, pages: contexts.map((c) => c.canvas.transferToImageBitmap()), at, alpha, cuts: cutRects.map(read), shadowRgb };
}

self.onmessage = async (e: MessageEvent<{ id: number; job: DecodeJob }>) => {
  const { id, job } = e.data;
  try {
    const image = await decode(job.url);
    if (job.kind === "picture") return post({ id, images: [image] }, [image]);
    if (job.kind === "recolour") {
      const images = recolours(image, job.swaps);
      image.close();
      return post({ id, images }, images);
    }
    const parts = atlas(image, job.sprites, job.cuts, job.shadows);
    image.close();
    post({ id, atlas: parts }, [...parts.pages, parts.at.buffer, parts.alpha.buffer, ...parts.cuts.map((c) => c.buffer)]);
  } catch (err) {
    post({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
