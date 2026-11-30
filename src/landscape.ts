// Loading of landscape atlases (props such as trees, rocks and grass), ground swatches, and
// their metadata.
//
// The sprite generator writes public/assets/landscape/index.json, listing every atlas and the
// ground file. Each atlas JSON describes its assets: variants with a sprite rectangle and
// anchor, an optional cast-shadow rectangle and anchor, and gameplay flags (decor, collision,
// fade). ground.json lists the ground swatches and the palette ramps that colour them.

import type { FrameRect } from "./assets";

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
  };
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
  image: HTMLImageElement;
  /** Alpha of the whole atlas, for pixel tests (fading when a character is behind). */
  alpha: Uint8ClampedArray;
  atlasWidth: number;
}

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

function alphaOf(image: HTMLImageElement): Uint8ClampedArray {
  const rgba = pixelsOf(image);
  const alpha = new Uint8ClampedArray(image.width * image.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
  return alpha;
}

export async function loadLandscape(): Promise<Landscape> {
  const index = await fetchJson<{ atlases: string[]; ground: string | null; shadow_opacity: number }>(
    "index.json",
  );
  const ground = index.ground ? loadGround(index.ground) : Promise.resolve(null);
  const assets: Record<string, LandscapeAsset> = {};
  await Promise.all(
    index.atlases.map(async (file) => {
      const atlas = await fetchJson<AtlasMeta>(file);
      const image = await loadImage(`${BASE}${atlas.image}`);
      const alpha = alphaOf(image);
      for (const [id, meta] of Object.entries(atlas.assets)) {
        assets[id] = { id, meta, image, alpha, atlasWidth: image.width };
      }
    }),
  );
  return { assets, shadowOpacity: index.shadow_opacity, ground: await ground };
}

/** Is the sprite opaque at this pixel, measured from the variant's anchor (zoom 1)? */
export function opaqueAt(asset: LandscapeAsset, v: VariantMeta, dx: number, dy: number): boolean {
  const u = Math.floor(dx + v.anchor[0]);
  const w = Math.floor(dy + v.anchor[1]);
  if (u < 0 || w < 0 || u >= v.w || w >= v.h) return false;
  return asset.alpha[(v.y + w) * asset.atlasWidth + v.x + u] > 0;
}
