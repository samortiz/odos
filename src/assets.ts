// Loading of character sprite sheets and their generated metadata.
import { recolourPixels } from "./pixels";

/** A frame's rectangle in the sheet. Sheets are packed: each frame is trimmed to its pixels,
 *  and ox, oy is where that rectangle sits inside the frame_size cell the anchor refers to. */
export interface FrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
  ox?: number;
  oy?: number;
}

export interface AnimationDef {
  row: number;
  fps: number;
  loop: boolean;
  frames: FrameRect[];
}

export interface StateDef {
  stance: string;
  loop: boolean;
  next: string | null;
  on: Record<string, string>;
  terminal: boolean;
}

export interface SheetMeta {
  character_id: string;
  image: string;
  frame_size: [number, number];
  anchor: [number, number];
  projection: string;
  pixels_per_world_unit: number;
  move_speed_world_units_per_s: Record<string, number>;
  animations: Record<string, AnimationDef>;
  state_machine: { initial: string; states: Record<string, StateDef> };
  /** Each material's four toon bands, dark to light ("#rrggbb"). Every pixel of the sheet is
   *  the outline colour or one of these bands. */
  materials?: Record<string, string[]>;
  /** Colour variants: for each, the materials it recolours and their four new bands. */
  variants?: Record<string, Record<string, string[]>>;
  /** Gear drawn over this sheet: layer name -> its sheet's name (`<this sheet>__<layer>`).
   *  A layer sheet has the same animations and frame counts, and only the gear's pixels. */
  layers?: Record<string, string>;
  /** A layer sheet's depth image: closeness to the camera per pixel, laid out like `image`. */
  depth_image?: string;
}

export interface SpriteSheet {
  meta: SheetMeta;
  /** The sheet, or a recoloured copy of it for a colour variant. */
  image: HTMLImageElement | HTMLCanvasElement;
  /** The colour variant this copy shows ("base" for the sheet as drawn). */
  variant: string;
}

/**
 * Draws frame `index` of animation `key` from each sheet in turn (a base sheet and the gear
 * layers worn over it), with the sheets' anchor at sx, sy.
 */
export function drawFrames(
  ctx: CanvasRenderingContext2D,
  sheets: SpriteSheet[],
  key: string,
  index: number,
  sx: number,
  sy: number,
  scale: number,
): void {
  for (const sheet of sheets) {
    const r = sheet.meta.animations[key]?.frames[index];
    if (!r || r.w <= 1) continue;
    const [ax, ay] = sheet.meta.anchor;
    ctx.drawImage(
      sheet.image, r.x, r.y, r.w, r.h,
      Math.round(sx + ((r.ox ?? 0) - ax) * scale),
      Math.round(sy + ((r.oy ?? 0) - ay) * scale),
      r.w * scale, r.h * scale,
    );
  }
}

/** The variants a sheet offers: "base" and the ones its JSON lists. */
export function variantNames(sheet: SpriteSheet): string[] {
  return ["base", ...Object.keys(sheet.meta.variants ?? {})];
}

const hex = (c: string) => parseInt(c.slice(1), 16);

/**
 * A copy of the sheet in a colour variant: each band of every material the variant lists
 * is swapped for the variant's band, pixel for pixel. Shading, shadows and outlines are
 * bands too, so the copy is exactly what a build in those colours would draw.
 */
export function recolour(sheet: SpriteSheet, variant: string): SpriteSheet {
  return recolourWith(sheet, sheet.meta.variants?.[variant], variant);
}

/**
 * A copy of the sheet with some materials' four bands swapped for others ("tunic" ->
 * four new colours, dark to light), named `name`. The player's gear is drawn this way.
 */
export function recolourWith(sheet: SpriteSheet, changes: Record<string, string[]> | undefined, name: string): SpriteSheet {
  const swap = swapFor(sheet, changes);
  if (!swap) return sheet;
  const { image } = sheet;
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  recolourPixels(pixels.data, swap);
  ctx.putImageData(pixels, 0, 0);
  return { meta: sheet.meta, image: gpuCopy(canvas), variant: name };
}

/** The colours a recolouring swaps (each material's four bands), or null if none. */
function swapFor(sheet: SpriteSheet, changes: Record<string, string[]> | undefined): Map<number, number> | null {
  const materials = sheet.meta.materials;
  if (!changes || !materials) return null;
  const swap = new Map<number, number>();
  for (const [material, bands] of Object.entries(changes)) {
    const old = materials[material];
    if (!old) continue;
    old.forEach((c, i) => swap.set(hex(c), hex(bands[i])));
  }
  return swap;
}

/** A plain canvas copy of an image. A work canvas that reads back fast lives in CPU memory,
 *  which makes it slow to draw every frame; the copy is drawn from the GPU. */
function gpuCopy(image: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext("2d")!.drawImage(image, 0, 0);
  return canvas;
}

let recolourer: Worker | null = null;
let recolourJobs = 0;
const recolourWaiting = new Map<number, (image: ImageBitmap) => void>();

/** recolour in a worker (recolour.worker.ts), so the main thread only copies the result. */
export async function recolourAsync(sheet: SpriteSheet, variant: string): Promise<SpriteSheet> {
  const swap = swapFor(sheet, sheet.meta.variants?.[variant]);
  if (!swap) return sheet;
  if (!recolourer) {
    recolourer = new Worker(new URL("./recolour.worker.ts", import.meta.url), { type: "module" });
    recolourer.onmessage = (e: MessageEvent<{ id: number; image: ImageBitmap }>) => {
      recolourWaiting.get(e.data.id)?.(e.data.image);
      recolourWaiting.delete(e.data.id);
    };
  }
  const id = ++recolourJobs;
  const bitmap = await createImageBitmap(sheet.image);
  const done = new Promise<ImageBitmap>((resolve) => recolourWaiting.set(id, resolve));
  recolourer.postMessage({ id, image: bitmap, swap: [...swap] }, [bitmap]);
  const out = await done;
  const image = gpuCopy(out);
  out.close();
  return { meta: sheet.meta, image, variant };
}

const BASE = `${import.meta.env.BASE_URL}assets/characters/`;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

export async function loadSheet(name: string): Promise<SpriteSheet> {
  const res = await fetch(`${BASE}${name}.json`);
  if (!res.ok) throw new Error(`Failed to load ${name}.json`);
  const meta = (await res.json()) as SheetMeta;
  const image = await loadImage(`${BASE}${meta.image}`);
  return { meta, image, variant: "base" };
}

/** A gear layer's sheet and its depth image (see SheetMeta.depth_image), if it has one. */
export async function loadLayer(name: string): Promise<{ sheet: SpriteSheet; depth: HTMLImageElement | null }> {
  const sheet = await loadSheet(name);
  const depth = sheet.meta.depth_image ? await loadImage(`${BASE}${sheet.meta.depth_image}`) : null;
  return { sheet, depth };
}
