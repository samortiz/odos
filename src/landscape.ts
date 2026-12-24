// Loading of landscape atlases (props such as trees, rocks and grass), ground swatches, and
// their metadata.
//
// The sprite generator writes public/assets/landscape/index.json, listing every atlas and the
// ground file. Each atlas JSON describes its assets: variants with a sprite rectangle and
// anchor, an optional cast-shadow rectangle and anchor, and gameplay flags (decor, collision,
// fade). ground.json lists the ground swatches and the palette ramps that colour them.

import type { FrameRect } from "./assets";
import { loadAtlas } from "./pictures";

export interface ShadowRect extends FrameRect {
  anchor: [number, number];
}

export interface VariantMeta extends FrameRect {
  seed: number;
  yaw: number;
  /** The state this variant shows, for assets with states. */
  state?: string;
  anchor: [number, number];
  shadow?: ShadowRect;
}

export interface LandscapeAssetMeta {
  name: string;
  /** Decoration painted into the ground: drawn under everything, no collision. */
  decor: boolean;
  /** A dock or bridge floor: painted into the ground under decoration, and walked on. */
  deck?: boolean;
  /** Radius in metres that blocks movement, or null. */
  collision_radius: number | null;
  /** Draw see-through when a character stands behind it. */
  fade_behind: boolean;
  /** What a piece of furniture is for, whatever its shape (sprite_generator, FURNITURE): a
   *  "hearth" burns, a "bed" is slept in, a "chest" opens, a "stool", "bench" or "chair" (one
   *  with a back) is sat on. */
  furniture?: string;
  /** The palette material of each of its roles (wood, cloth...), for what a map may repaint. */
  materials?: Record<string, string>;
  /** A box that blocks movement instead of a radius: metres along x and y at yaw 0. */
  collision_box?: [number, number];
  /** A building or mountain: its footprint in cells along x and y at yaw 0, how far inside
   *  it the collision box stops, and its door points (metres from the footprint's centre at
   *  yaw 0, with the direction that walks in). Drawn in depth slices. */
  structure?: {
    footprint: [number, number];
    inset?: number;
    doors?: { x: number; y: number; in: [number, number] }[];
    /** A mountain's feet: circles [x, y, radius] at yaw 0. It blocks with these and sorts by
     *  their front edges instead of its footprint's (a cone is not a box). */
    circles?: [number, number, number][];
    /** Chimney flues [x, y, height] in metres at yaw 0, where smoke rises from. */
    chimneys?: [number, number, number][];
    /** What it blocks, when not its whole footprint: boxes [x0, y0, x1, y1] in metres from the
     *  footprint's centre at yaw 0 (its walls, a boat on the stocks), so the ground between
     *  them can be walked (a boatyard's yard, up to its door). It sorts by their front edges. */
    boxes?: [number, number, number, number][];
  };
  /** Door points of a prop that is no structure (a stair, a ladder, a grate), as a structure's. */
  doors?: { x: number; y: number; in: [number, number] }[];
  /** Named states (a gate shut or open): whether each blocks movement. */
  states?: Record<string, { blocks_movement: boolean }>;
  default_state?: string;
  variants: VariantMeta[];
}

/**
 * The indices of an asset's variants in its default state (all of them, for an asset without
 * states): what a map places. The other states (a gate open, a plant picked over) are swapped
 * in by the game. The build orders variants seed, yaw, then state with the default first, so
 * these are the variants an asset had before it gained states, in the same order: a map
 * scattered from them comes out the same.
 */
export function baseVariants(meta: LandscapeAssetMeta): number[] {
  const out: number[] = [];
  meta.variants.forEach((v, k) => {
    if (!v.state || !meta.default_state || v.state === meta.default_state) out.push(k);
  });
  return out;
}

interface AtlasMeta {
  atlas: string;
  image: string;
  pixels_per_world_unit: number;
  assets: Record<string, LandscapeAssetMeta>;
}

export interface LandscapeAsset {
  id: string;
  meta: LandscapeAssetMeta;
  /** Where each variant's sprite is drawn from (pictureOf). */
  pictures: Map<FrameRect, Picture>;
  /** Alpha of the whole atlas, for pixel tests (fading when a character is behind), and the
   *  shadows baked into the ground (terrain.ts). */
  alpha: Uint8ClampedArray;
  atlasWidth: number;
  /** A deck's or decoration's variants, cut from the atlas as RGBA when it loads (all of them
   *  come to a few MB), for the paint workers to bake into the ground. */
  cuts: Map<FrameRect, Uint8ClampedArray> | null;
  /** The colour of the atlas's shadows: the sprite generator draws every shadow in one flat
   *  colour, so a shadow is baked from its alpha and this. */
  shadowRgb: RGB;
}

/** A sprite's place on a page of its atlas's sprites (decode.worker.ts), or on a repainted
 *  prop's own sheet. As big as the variant's rectangle, which says where it is in the atlas. */
export interface Picture {
  image: ImageBitmap | HTMLCanvasElement;
  x: number;
  y: number;
}

/** What a variant is drawn from; undefined until its atlas is in (Landscape.need). */
export const pictureOf = (asset: LandscapeAsset, v: VariantMeta): Picture | undefined => asset.pictures.get(v);

export type RGB = [number, number, number];

/**
 * A ground swatch: an image that tiles in screen space. Each pixel holds slot * 4 + band:
 * which of the swatch's materials it shows, and which of that material's four toon bands.
 * The painter colours it from the ramps, so it can shift bands (hill shading) and swap a
 * material's ramp (wet sand) without new art.
 */
export interface Swatch {
  id: string;
  name: string;
  w: number;
  h: number;
  index: Uint8Array;
  /** Palette material per slot. */
  slots: string[];
}

export interface Ground {
  swatches: Record<string, Swatch>;
  /** Every landscape palette material: four colours, dark to light. */
  ramps: Record<string, RGB[]>;
  /** Direction toward the light, in world coordinates (x, y on the ground, z up). */
  light: [number, number, number];
}

export interface Landscape {
  assets: Record<string, LandscapeAsset>;
  shadowOpacity: number;
  ground: Ground | null;
  /** Resolves once the pictures of these assets (all, if not said) are in: they load an atlas at
   *  a time. A map is placed only when those of its props are. */
  need(ids?: Iterable<string>): Promise<void>;
}

interface GroundMeta {
  swatches: Record<string, { name: string; image: string; w: number; h: number; slots: string[] }>;
  ramps: Record<string, string[]>;
  light: [number, number, number];
}

const hexToRgb = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

function pixelsOf(image: HTMLImageElement): Uint8ClampedArray {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, image.width, image.height).data;
}

async function loadGround(file: string): Promise<Ground> {
  const meta = await fetchJson<GroundMeta>(file);
  const swatches: Record<string, Swatch> = {};
  await Promise.all(
    Object.entries(meta.swatches).map(async ([id, s]) => {
      const rgba = pixelsOf(await loadImage(`${BASE}${s.image}`));
      const index = new Uint8Array(s.w * s.h);
      for (let i = 0; i < index.length; i++) index[i] = rgba[i * 4]; // the index is in red
      swatches[id] = { id, name: s.name, w: s.w, h: s.h, index, slots: s.slots };
    }),
  );
  const ramps: Record<string, RGB[]> = {};
  for (const [name, colours] of Object.entries(meta.ramps)) ramps[name] = colours.map(hexToRgb);
  return { swatches, ramps, light: meta.light };
}

const BASE = `${import.meta.env.BASE_URL}assets/landscape/`;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

async function fetchJson<T>(name: string): Promise<T> {
  const res = await fetch(`${BASE}${name}`);
  if (!res.ok) throw new Error(`Failed to load ${name}`);
  return (await res.json()) as T;
}

function alphaOf(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const alpha = new Uint8ClampedArray(rgba.length / 4);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
  return alpha;
}

/** A rectangle of a sheet's pixels, as RGBA. */
function cutOf(rgba: Uint8ClampedArray, width: number, r: FrameRect): Uint8ClampedArray {
  const out = new Uint8ClampedArray(r.w * r.h * 4);
  for (let y = 0; y < r.h; y++) out.set(rgba.subarray(((r.y + y) * width + r.x) * 4, ((r.y + y) * width + r.x + r.w) * 4), y * r.w * 4);
  return out;
}

/** Loads what is known of every asset and the ground, but no atlas's pictures: those come as they
 *  are needed (Landscape.need). */
export async function loadLandscape(): Promise<Landscape> {
  const index = await fetchJson<{ atlases: string[]; ground: string | null; shadow_opacity: number }>(
    "index.json",
  );
  const ground = index.ground ? loadGround(index.ground) : Promise.resolve(null);
  const assets: Record<string, LandscapeAsset> = {};
  const atlasOf = new Map<string, AtlasMeta>();
  for (const atlas of await Promise.all(index.atlases.map((file) => fetchJson<AtlasMeta>(file)))) {
    for (const [id, meta] of Object.entries(atlas.assets)) {
      assets[id] = { id, meta, pictures: new Map(), alpha: new Uint8ClampedArray(0), atlasWidth: 0, cuts: null, shadowRgb: [0, 0, 0] };
      atlasOf.set(id, atlas);
    }
  }
  const loads = new Map<AtlasMeta, Promise<void>>();
  const load = (atlas: AtlasMeta): Promise<void> => {
    let p = loads.get(atlas);
    if (!p) {
      loads.set(atlas, (p = loadPictures(atlas, assets)));
      p.catch(() => loads.delete(atlas)); // a failed load is tried again next time
    }
    return p;
  };
  const need = async (ids: Iterable<string> = Object.keys(assets)) => {
    const wanted = new Set<AtlasMeta>();
    for (const id of ids) {
      const atlas = atlasOf.get(id.split("?")[0]);
      if (atlas) wanted.add(atlas);
    }
    await Promise.all([...wanted].map(load));
  };
  return { assets, shadowOpacity: index.shadow_opacity, ground: await ground, need };
}

/** An atlas's pictures, given to its assets. */
async function loadPictures(atlas: AtlasMeta, assets: Record<string, LandscapeAsset>): Promise<void> {
  const metas = Object.values(atlas.assets);
  const all = metas.flatMap((m) => m.variants);
  const baked = metas.filter((m) => m.decor || m.deck).flatMap((m) => m.variants);
  const parts = await loadAtlas(`${BASE}${atlas.image}`, all, baked, all.flatMap((v) => v.shadow ?? []));
  const pictures = new Map(all.map((v, i) => [v as FrameRect, { image: parts.pages[parts.at[i * 3]], x: parts.at[i * 3 + 1], y: parts.at[i * 3 + 2] }]));
  const cuts = new Map(baked.map((v, i) => [v as FrameRect, parts.cuts[i]]));
  for (const [id, meta] of Object.entries(atlas.assets)) {
    Object.assign(assets[id], { pictures, alpha: parts.alpha, atlasWidth: parts.width, cuts: meta.decor || meta.deck ? cuts : null, shadowRgb: parts.shadowRgb });
  }
}

/** What a map repaints of a prop: role (its meta.materials) to palette material. */
export type Paint = Record<string, string>;

/** The asset id of a repainted prop: its own id and what is painted, as the compiled maps name
 *  it ("prp_017?wood=wood_pine"). */
export function paintedId(id: string, paint: Paint | undefined): string {
  const parts = Object.entries(paint ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([role, m]) => `${role}=${m}`);
  return parts.length ? `${id}?${parts.join("&")}` : id;
}

/**
 * An asset by the id a compiled map names it with. A repainted one (paintedId) is made the first
 * time it is asked for, and kept: the same sprites on a small sheet of their own, the four bands
 * of each painted role's palette ramp swapped for the new material's. (The sprite generator
 * draws in nothing but ramp colours, so the swap is exact.)
 */
export function assetOf(landscape: Landscape, id: string): LandscapeAsset | undefined {
  const have = landscape.assets[id];
  const cut = id.indexOf("?");
  if (have || cut < 0) return have;
  const base = landscape.assets[id.slice(0, cut)];
  const ramps = landscape.ground?.ramps;
  if (!base?.pictures.size || !ramps) return base;
  const swap = new Map<number, RGB>();
  for (const part of id.slice(cut + 1).split("&")) {
    const [role, to] = part.split("=");
    const from = ramps[base.meta.materials?.[role] ?? ""];
    if (!from || !ramps[to]) continue;
    from.forEach(([r, g, b], k) => swap.set((r << 16) | (g << 8) | b, ramps[to][k]));
  }
  // Every sprite and shadow in a row of its own sheet (a shadow as its alpha alone: it is baked
  // into the ground from that, never drawn).
  const rects = base.meta.variants.flatMap((v) => (v.shadow ? [v, v.shadow] : [v]) as FrameRect[]);
  const canvas = document.createElement("canvas");
  canvas.width = rects.reduce((w, r) => w + r.w + 1, 0);
  canvas.height = Math.max(...rects.map((r) => r.h));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const at = new Map<FrameRect, number>();
  let x = 0;
  for (const r of rects) {
    const from = base.pictures.get(r);
    if (from) ctx.drawImage(from.image, from.x, from.y, r.w, r.h, x, 0, r.w, r.h);
    at.set(r, x);
    x += r.w + 1;
  }
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const to = d[i + 3] ? swap.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) : undefined;
    if (to) [d[i], d[i + 1], d[i + 2]] = to;
  }
  ctx.putImageData(img, 0, 0);
  const alpha = alphaOf(d);
  for (const [r, left] of at) {
    if (base.pictures.has(r)) continue;
    for (let y = 0; y < r.h; y++) {
      const o = (r.y + y) * base.atlasWidth + r.x;
      alpha.set(base.alpha.subarray(o, o + r.w), y * canvas.width + left);
    }
  }
  const variants = base.meta.variants.map((v) => ({
    ...v, x: at.get(v)!, y: 0, ...(v.shadow ? { shadow: { ...v.shadow, x: at.get(v.shadow)!, y: 0 } } : {}),
  }));
  const cuts = base.cuts ? new Map(variants.map((v) => [v as FrameRect, cutOf(d, canvas.width, v)])) : null;
  const pictures = new Map(variants.map((v) => [v as FrameRect, { image: canvas, x: v.x, y: v.y }]));
  return (landscape.assets[id] = {
    ...base, id, meta: { ...base.meta, variants }, pictures, alpha, atlasWidth: canvas.width, cuts,
  });
}

/** Is the sprite opaque at this pixel, measured from the variant's anchor (zoom 1)? */
export function opaqueAt(asset: LandscapeAsset, v: VariantMeta, dx: number, dy: number): boolean {
  const u = Math.floor(dx + v.anchor[0]);
  const w = Math.floor(dy + v.anchor[1]);
  if (u < 0 || w < 0 || u >= v.w || w >= v.h) return false;
  return asset.alpha[(v.y + w) * asset.atlasWidth + v.x + u] > 0;
}

const opaqueBoxes = new WeakMap<VariantMeta, [number, number, number, number] | null>();

/** Does a point (zoom-1 pixels from the anchor) fall in the box round a variant's opaque
 *  pixels? For props made mostly of gaps (a gate's bars), so a click anywhere on it answers. */
export function inOpaqueBox(asset: LandscapeAsset, v: VariantMeta, dx: number, dy: number): boolean {
  let box = opaqueBoxes.get(v);
  if (box === undefined) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let w = 0; w < v.h; w++) {
      for (let u = 0; u < v.w; u++) {
        if (asset.alpha[(v.y + w) * asset.atlasWidth + v.x + u] === 0) continue;
        if (u < x0) x0 = u;
        if (u > x1) x1 = u;
        if (w < y0) y0 = w;
        if (w > y1) y1 = w;
      }
    }
    box = x1 < 0 ? null : [x0, y0, x1, y1];
    opaqueBoxes.set(v, box);
  }
  if (!box) return false;
  const u = Math.floor(dx + v.anchor[0]);
  const w = Math.floor(dy + v.anchor[1]);
  return u >= box[0] && u <= box[2] && w >= box[1] && w <= box[3];
}

/** Where a standing tree can be clicked: a box round its trunk, in zoom-1 pixels from the
 *  variant's anchor (`cx` its middle, `hw` half its width, `up` how far above the ground it
 *  goes). Null when the whole sprite answers (a shrub, a stump, a log, a bare dead tree). */
export interface TrunkBox {
  cx: number;
  hw: number;
  up: number;
}

/** Sprites shorter than this (zoom-1 pixels) are shrubs: all of them answers a click. */
const TREE_MIN_HEIGHT = 150;
/** A row this many times as wide as the trunk's foot (or CROWN_SPREAD pixels wider) is the
 *  bottom of the crown. */
const CROWN_RATIO = 3;
const CROWN_SPREAD = 20;
/** A foot wider than this is foliage down to the ground (a spruce): only its base answers. */
const SKIRT_WIDTH = 40;
/** How far up a skirted tree's base answers, and the least of any trunk, in pixels. */
const BASE_UP = 50;
const TRUNK_MIN_UP = 40;
/** Pixels of slack round a trunk, so a thin one is easy to hit. */
const TRUNK_SLACK = 4;

const trunkBoxes = new WeakMap<VariantMeta, TrunkBox | null>();

/**
 * The trunk of a standing tree, found in its pixels once per variant: rows are measured up
 * from the ground until one widens into the crown. A click on the crown passes through to
 * whatever is behind it, so trees standing close together can each be picked by their trunk.
 */
export function trunkBox(asset: LandscapeAsset, v: VariantMeta): TrunkBox | null {
  if (trunkBoxes.has(v)) return trunkBoxes.get(v)!;
  const m = asset.meta;
  let box: TrunkBox | null = null;
  if (m.collision_radius && m.fade_behind && !m.collision_box && !m.structure && v.h >= TREE_MIN_HEIGHT) {
    const [ax, ay] = v.anchor;
    const span = (row: number): [number, number, number] => {
      let n = 0, lo = v.w, hi = -1;
      if (row >= 0 && row < v.h) {
        for (let u = 0; u < v.w; u++) {
          if (asset.alpha[(v.y + row) * asset.atlasWidth + v.x + u] > 0) {
            n++;
            lo = Math.min(lo, u);
            hi = Math.max(hi, u);
          }
        }
      }
      return [n, lo, hi];
    };
    const foot = [2, 4, 6, 8].map((k) => span(ay - k)).filter(([n]) => n > 0);
    if (foot.length) {
      const w0 = Math.max(...foot.map(([n]) => n));
      const mid = foot.reduce((a, [, lo, hi]) => a + (lo + hi) / 2, 0) / foot.length - ax;
      let crown = 0;
      for (let k = 10; k < ay; k++) {
        if (span(ay - k)[0] > Math.max(CROWN_RATIO * w0, w0 + CROWN_SPREAD)) {
          crown = k;
          break;
        }
      }
      if (crown) box = { cx: mid, hw: w0 / 2 + TRUNK_SLACK, up: Math.max(TRUNK_MIN_UP, crown) };
      else if (w0 >= SKIRT_WIDTH) box = { cx: mid, hw: SKIRT_WIDTH / 2, up: BASE_UP };
    }
  }
  trunkBoxes.set(v, box);
  return box;
}

/** Does a click (zoom-1 pixels from the anchor) hit a tree: its trunk if it is a standing
 *  tree, otherwise any opaque pixel? */
export function treeHitAt(asset: LandscapeAsset, v: VariantMeta, dx: number, dy: number): boolean {
  const box = trunkBox(asset, v);
  if (!box) return opaqueAt(asset, v, dx, dy);
  return Math.abs(dx - box.cx) <= box.hw && dy <= TRUNK_SLACK && dy >= -box.up;
}
