// The ground: painted at native sprite resolution (zoom 1) into chunks, screen-space tiles
// CHUNK pixels square. A chunk is painted the first time it comes near the camera and dropped
// again when far away and the cache is full.
//
// Painting happens off the main thread. Each chunk is a job for a small pool of workers
// (paint.worker.ts running paint.ts); a job carries only the window of field samples under
// that chunk, so the cost does not grow with the map. Until a chunk arrives its square is
// left empty; the game waits for the chunks around the player when a map loads (ready), and
// the ring just outside the view is requested ahead, so walking rarely shows a gap.
//
// The same job bakes props into the chunk (bake.ts): decks (docks and bridge floors),
// decoration (grass tufts, stones, lily pads), and every cast shadow, through one mask per
// layer so overlapping shadows darken only once. The job lists the sprites and where they go;
// each worker is sent the sprite rectangles themselves once (from the pixels the landscape kept
// when it loaded, by `Sprites`) and keeps them up to a budget, so the main thread only puts
// finished pixels on a canvas.
//
// The painters work in the world palette (WorldPalette): each map's ground and road values
// index its own materials, and its waterId its own rivers, lakes and swamps, so a window is
// turned into world numbers as it is cut (materials by name, each water feature a world id),
// and the workers are sent each new entry once. Ground from several maps can then be painted
// from one palette.

import type { BakeList, Sprite } from "./bake";
import { HALF_H, HALF_W, type Vec2, screenToWorld, worldToScreen } from "./iso";
import type { FrameRect } from "./assets";
import { type Ground, type LandscapeAsset, type Swatch, type VariantMeta, pictureOf } from "./landscape";
import type { GameMap } from "./map";
import type { Region } from "./world";
import { BORDER_GROUND, BORDER_KINDS, GROUND_RAMPS, GROUND_SWATCHES, NO_ROAD, RES, placedAt } from "./mapdata";
import {
  type FieldWindow, HILL_SHADE, type PaintBank, type PaintSetup, type PaintSwatch, Painter, type Palette, type RGB, SPOT_STRIDE,
  WORLD_NO_WATER,
} from "./paint";
import type { PaletteAdd } from "./paint.worker";
import type { Prop } from "./props";
import { downscale } from "./scaled";

/** Chunk size in pixels (zoom 1). */
export const CHUNK = 512;
/** Chunks kept before the least recently used are dropped (each is 1 MB). Enough for the
 *  view and its ring at the widest zoom (0.35) on a large screen. */
const MAX_CHUNKS = 240;
/** Chunk jobs in flight at once. */
const MAX_PENDING = 12;
/** Chunks resampled for a new zoom per frame; the rest are drawn smoothed from full size
 *  until their turn comes, so a zoom change does not stall a frame. */
const RESCALES_PER_FRAME = 12;
/** Field samples of margin around a chunk's window, for edge noise (ground patches and
 *  chunks reach about 6.5 m) and bilinear reads. */
const WINDOW_PAD = 7 * RES;
/** Props sorted into chunks in one step when a region is added over several frames. */
const BUCKET_BATCH = 1500;
/** Chunks around the view (not in it) asked for ahead in one frame: each window is cut on
 *  this thread, about a millisecond or two. */
const AHEAD_PER_FRAME = 3;
/** Sprite rectangles each paint worker keeps for baking, in bytes, before letting go of the
 *  least recently used. Enough for the decoration and shadows of a few maps. */
const WORKER_SPRITES = 48 * 1024 * 1024;

const WATER_RAMPS = { shallow: "shallow_water", open: "water", deep: "deep_water", foam: "foam", murky: "swamp_water" } as const;
const WATER_FALLBACK: Record<keyof typeof WATER_RAMPS, RGB[]> = {
  shallow: [[44, 102, 112], [58, 123, 128], [75, 141, 140], [106, 165, 156]],
  open: [[29, 74, 90], [38, 88, 102], [49, 104, 115], [67, 128, 138]],
  deep: [[19, 48, 63], [24, 57, 74], [31, 69, 85], [43, 87, 102]],
  foam: [[143, 191, 180], [169, 211, 199], [194, 226, 216], [220, 239, 232]],
  murky: [[38, 52, 40], [50, 66, 48], [64, 82, 57], [84, 102, 70]],
};

interface Chunk {
  canvas: HTMLCanvasElement | null;
  /** Zoomed out: the chunk resampled once for `smallScale`, drawn at about 1:1. */
  small: HTMLCanvasElement | null;
  smallScale: number;
  /** Overlay spots (see paint.ts), zoom-1 screen positions relative to the world origin. */
  spots: Float32Array;
  used: number;
  /** Resolves when the chunk has arrived. */
  arrived: Promise<void>;
  /** A prop it bakes changed while it was on its way: painted again when it arrives. */
  stale: boolean;
  /** Its latest repaint: one sent earlier that arrives after it is dropped. */
  seq: number;
}

interface PropBuckets {
  decks: Prop[];
  decorShadows: Prop[];
  decor: Prop[];
  shadows: Prop[];
}

/** A painted chunk; `key` is the job's own number (each job has one: a chunk can have two on
 *  their way, painted again before the first came back). */
type Reply = { gen: number; key: number; pixels: Uint8ClampedArray | null; spots: Float32Array | null };

/** A sprite rectangle to bake: a deck's or decoration's variant, or a shadow. */
interface SpriteSource {
  asset: LandscapeAsset;
  rect: FrameRect;
  shadow: boolean;
}

/**
 * The sprite rectangles that props bake into the ground, each with a number that names it to
 * the workers. Their pixels come from what the landscape kept when it loaded: decks' and
 * decoration's variants cut as RGBA, and the atlases' alpha for shadows (bake.ts), so none is
 * read back from a canvas.
 */
class Sprites {
  private readonly ids = new Map<FrameRect, number>();
  private readonly sources: SpriteSource[] = [];

  /** The id of a variant's sprite (or its shadow, which is a rectangle of its own). */
  id(asset: LandscapeAsset, rect: FrameRect, shadow: boolean): number {
    let id = this.ids.get(rect);
    if (id === undefined) {
      id = this.sources.length;
      this.ids.set(rect, id);
      this.sources.push({ asset, rect, shadow });
    }
    return id;
  }

  get(id: number): Sprite {
    const { asset, rect: r, shadow } = this.sources[id];
    if (!shadow) {
      const data = asset.cuts?.get(r);
      if (data) return { w: r.w, h: r.h, rgb: null, data };
      console.warn(`${asset.id}: no pixels kept to bake`);
      return { w: 0, h: 0, rgb: null, data: new Uint8ClampedArray(0) };
    }
    const data = new Uint8ClampedArray(r.w * r.h);
    const aw = asset.atlasWidth;
    for (let y = 0; y < r.h; y++) data.set(asset.alpha.subarray((r.y + y) * aw + r.x, (r.y + y) * aw + r.x + r.w), y * r.w);
    return { w: r.w, h: r.h, rgb: asset.shadowRgb, data };
  }
}

const sprites = new Sprites();

/** How one map's numbers turn into the world palette's: its material indices (ground and road,
 *  NO_ROAD kept) and its water feature ids (NO_WATER to WORLD_NO_WATER). */
interface Remap {
  material: Uint8Array;
  water: Uint16Array;
}

/**
 * The world palette: every ground material by name and every water feature of the maps placed
 * so far, numbered for the whole world. It only grows; a map placed again (by id) keeps its
 * numbers. The paint itself is made from the landscape's ground when first asked for.
 */
class WorldPalette {
  private readonly names: string[] = [];
  /** Dyed water by its ramp's name here (Banked.dye), its colours once there is a ground to take them from. */
  private readonly banks: (Omit<PaintBank, "dye"> & { dye?: string })[] = [];
  private readonly maps = new Map<string, Remap>();
  /** Paint made for `ground`, by world number; rebuilt if the ground changes. */
  private ground: Ground | null | undefined = undefined;
  private paint: Palette | null = null;

  private material(name: string): number {
    let i = this.names.indexOf(name);
    if (i < 0) {
      i = this.names.push(name) - 1;
      if (i >= NO_ROAD) throw new Error("more ground materials than the world palette can number");
    }
    return i;
  }

  /** A map's numbers in the world palette, added the first time it is placed. */
  place(map: GameMap): Remap {
    const had = this.maps.get(map.data.id);
    if (had) return had;
    const d = map.data;
    const material = new Uint8Array(256).fill(NO_ROAD);
    d.materials.forEach((name, i) => (material[i] = this.material(name)));
    const water = new Uint16Array(256).fill(WORLD_NO_WATER);
    const features = [
      ...d.rivers.map((w) => ({ bank: w.bank, width: w.bankWidth, murky: !!w.foul, sea: false, dye: w.dye })),
      ...d.lakes.map((w) => ({ bank: w.bank, width: w.bankWidth, murky: !!w.foul, sea: w.fish === "sea", dye: w.dye })),
      ...d.swamps.map((w) => ({ bank: w.bank, width: w.bankWidth, murky: true, sea: false, dye: undefined })),
    ];
    features.forEach((f, i) => {
      water[i] = this.banks.push({ material: f.bank < 0 ? -1 : material[f.bank], width: f.width, murky: f.murky, sea: f.sea, dye: f.dye }) - 1;
    });
    if (this.banks.length >= WORLD_NO_WATER) throw new Error("more water features than the world palette can number");
    const remap = { material, water };
    this.maps.set(d.id, remap);
    return remap;
  }

  /** The whole palette as paint, for painting on this thread (previews, the overworld). */
  palette(ground: Ground | null): Palette {
    if (this.ground !== ground || !this.paint) {
      this.ground = ground;
      this.paint = { ...this.base(ground), materials: [], banks: [] };
    }
    const p = this.paint;
    for (let i = p.materials.length; i < this.names.length; i++) p.materials.push(this.swatchOf(this.names[i]));
    for (let i = p.banks.length; i < this.banks.length; i++) p.banks.push({ ...this.banks[i], dye: this.banks[i].dye ? ground?.ramps[this.banks[i].dye!] : undefined });
    p.sandIndex = this.names.indexOf("sand");
    p.voidIndex = this.names.indexOf("void");
    return p;
  }

  /** What a worker that has been sent `sent` of the palette still needs, and the new count;
   *  everything again if the ground changed. */
  additions(ground: Ground | null, sent: { ground: Ground | null | undefined; materials: number; banks: number }): PaletteAdd | null {
    const full = this.palette(ground);
    const fresh = sent.ground !== ground;
    const m0 = fresh ? 0 : sent.materials;
    const b0 = fresh ? 0 : sent.banks;
    if (!fresh && m0 === full.materials.length && b0 === full.banks.length) return null;
    const add: PaletteAdd = {
      materials: full.materials.slice(m0).map((sw, k) => [m0 + k, sw]),
      banks: full.banks.slice(b0).map((b, k) => [b0 + k, b]),
    };
    const { materials: _m, banks: _b, ...base } = full;
    add.base = base;
    sent.ground = ground;
    sent.materials = full.materials.length;
    sent.banks = full.banks.length;
    return add;
  }

  private swatchOf(name: string): PaintSwatch | null {
    return name === "void" ? null : swatch(this.ground ?? null, GROUND_SWATCHES[name], GROUND_RAMPS[name]);
  }

  private base(ground: Ground | null): Omit<Palette, "materials" | "banks"> {
    const ramp = (key: keyof typeof WATER_RAMPS) => ground?.ramps[WATER_RAMPS[key]] ?? WATER_FALLBACK[key];
    return {
      wetSand: swatch(ground, GROUND_SWATCHES.sand, { sand: "wet_sand" }),
      sandIndex: -1,
      voidIndex: -1,
      borders: [null, ...BORDER_KINDS.map((k) => swatch(ground, GROUND_SWATCHES[BORDER_GROUND[k]]))],
      water: { shallow: ramp("shallow"), open: ramp("open"), deep: ramp("deep"), foam: ramp("foam"), murky: ramp("murky") },
    };
  }
}

const palette = new WorldPalette();

/** A ground swatch ready to paint, its slots coloured from the ground's ramps. */
function swatch(ground: Ground | null, id: string, swap?: Record<string, string>): PaintSwatch | null {
  const sw: Swatch | undefined = ground?.swatches[id];
  if (!ground || !sw) return null;
  return { w: sw.w, h: sw.h, index: sw.index, colours: sw.slots.map((name) => ground.ramps[swap?.[name] ?? name]) };
}

/** A window's ground, road and waterId turned into world palette numbers, in place. */
function toWorld(win: FieldWindow, remap: Remap): void {
  for (const values of [win.ground, win.road]) for (let k = 0; k < values.length; k++) values[k] = remap.material[values[k]];
  const ids = win.waterId;
  for (let k = 0; k < ids.length; k++) ids[k] = remap.water[ids[k]];
}

/** The paint workers, shared by every map. A map sends its setup and gets a generation. */
class PaintPool {
  private readonly workers: Worker[] = [];
  /** The sprites each worker holds (id to bytes), least recently used first. */
  private readonly held: Map<number, number>[] = [];
  private gen = 0;
  private next = 0;
  private jobs = 0;
  /** How much of the world palette the workers have been sent (all get every entry). */
  private readonly sent: { ground: Ground | null | undefined; materials: number; banks: number } = { ground: undefined, materials: 0, banks: 0 };
  private readonly waiting = new Map<number, (r: Reply) => void>();

  constructor() {
    const count = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
    for (let i = 0; i < count; i++) {
      const w = new Worker(new URL("./paint.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<Reply>) => {
        this.waiting.get(e.data.key)?.(e.data);
        this.waiting.delete(e.data.key);
      };
      this.workers.push(w);
      this.held.push(new Map());
    }
  }

  /** Shows a map: sends the workers any of the palette they lack, then its setup. */
  setup(setup: PaintSetup, ground: Ground | null): number {
    this.gen++;
    const add = palette.additions(ground, this.sent);
    for (const w of this.workers) {
      if (add) w.postMessage({ type: "palette", add });
      w.postMessage({ type: "setup", gen: this.gen, setup });
    }
    return this.gen;
  }

  paint(gen: number, left: number, top: number, win: FieldWindow, bake: BakeList, ground: Ground | null): Promise<Reply> {
    // Regions placed since the last job: their palette entries go first.
    const add = palette.additions(ground, this.sent);
    if (add) for (const w of this.workers) w.postMessage({ type: "palette", add });
    const i = this.next++ % this.workers.length;
    const w = this.workers[i];
    this.sendSprites(i, bake.ops);
    return new Promise((resolve) => {
      const key = ++this.jobs;
      this.waiting.set(key, resolve);
      // The window and list are made for this job alone: handed over, not copied.
      const buffers: ArrayBuffer[] = [bake.ops.buffer as ArrayBuffer];
      for (const v of Object.values(win)) if (ArrayBuffer.isView(v)) buffers.push(v.buffer as ArrayBuffer);
      w.postMessage({ type: "chunk", gen, key, left, top, size: CHUNK, win, bake }, buffers);
    });
  }

  /** Sends a worker the sprites a chunk bakes that it does not hold, and lets go of those it
   *  used least recently while over budget (never the chunk's own). */
  private sendSprites(i: number, ops: Int32Array): void {
    const held = this.held[i];
    const used = new Set<number>();
    for (let o = 0; o < ops.length; o += 3) used.add(ops[o]);
    const add: [number, Sprite][] = [];
    let bytes = 0;
    for (const b of held.values()) bytes += b;
    for (const id of used) {
      const had = held.get(id);
      held.delete(id);
      if (had !== undefined) {
        held.set(id, had);
        continue;
      }
      const s = sprites.get(id);
      add.push([id, s]);
      held.set(id, s.data.byteLength);
      bytes += s.data.byteLength;
    }
    const drop: number[] = [];
    for (const [id, b] of held) {
      if (bytes <= WORKER_SPRITES) break;
      if (used.has(id)) continue;
      held.delete(id);
      bytes -= b;
      drop.push(id);
    }
    if (add.length || drop.length) this.workers[i].postMessage({ type: "sprites", add, drop });
  }
}

let pool: PaintPool | null = null;

/** Rounds to a whole pixel, exact halves always the same way. A chunk's edge often falls on one
 *  (zoomed to 0.75 or 1.5), and the last digits of the sum would send it now up, now down as the
 *  camera moves: the ground would shimmer. */
const settle = (v: number) => Math.floor(v + 0.5 + 1e-4);

/**
 * Ground drawn from chunks of a canvas laid over the world's screen: a canvas pixel is a zoom-1
 * world screen pixel moved by (originX - shiftX, originY - shiftY). The chunks are painted by
 * the workers and kept in a cache, with the props baked into each. One map's own ground
 * (Terrain, for interiors and the compiler) and the world's (WorldTerrain, outdoors) differ
 * only in where their samples and props come from.
 */
export abstract class ChunkedGround {
  /** Canvas pixel position of the world screen point (shiftX, shiftY). */
  originX = 0;
  originY = 0;
  protected shiftX = 0;
  protected shiftY = 0;
  protected readonly chunks = new Map<number, Chunk>();
  protected readonly buckets = new Map<number, PropBuckets>();
  protected gen = 0;
  private pending = 0;
  private tick = 0;
  /** Chunks to paint again a few a frame (queueRepaint), by key. */
  private readonly toRepaint = new Set<number>();
  /** Decoration left out of the ground for now: a plant that has been gathered (forage.ts).
   *  After it changes, `refresh` the prop. */
  hidden: (p: Prop) => boolean = () => false;

  constructor(
    protected readonly ground: Ground | null,
    private readonly shadowOpacity: number,
  ) {
    pool ??= new PaintPool();
  }

  /** Makes this the ground the paint workers paint again, after another was shown. Chunks
   *  already painted are kept; any still on their way are dropped by the workers and asked
   *  for again. */
  abstract resume(): void;
  /** A chunk's key from its column and row, and back. */
  protected abstract key(c: number, r: number): number;
  protected abstract place(key: number): [number, number];
  /** Is there ground to paint in a chunk? */
  protected abstract wanted(c: number, r: number): boolean;
  /** Can a chunk be keyed (props are sorted into it)? */
  protected keyable(c: number, r: number): boolean {
    return this.wanted(c, r);
  }
  /** The field samples under a chunk, with a margin, copied out for its job. */
  protected abstract window(c: number, r: number): FieldWindow;
  /** A prop's ground point on the canvas. */
  protected abstract canvasOf(p: Prop): Vec2;

  // ------------------------------------------------------------------ drawing

  /**
   * Draws the ground under a view: (left, top) is the view's top-left in zoom-1 screen
   * pixels relative to the world origin, w x h its size there, s the zoom. Chunks not yet
   * painted are requested and left empty.
   */
  draw(ctx: CanvasRenderingContext2D, left: number, top: number, w: number, h: number, s: number): void {
    this.tick++;
    left -= this.shiftX;
    top -= this.shiftY;
    const { c0, r0, c1, r1 } = this.span(left, top, w, h);
    const x0 = left + this.originX;
    const y0 = top + this.originY;
    let rescales = RESCALES_PER_FRAME;
    const smoothing = ctx.imageSmoothingEnabled;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (!this.wanted(c, r)) continue;
        const chunk = this.chunk(c, r);
        if (!chunk.canvas) continue;
        const dx = settle((c * CHUNK - x0) * s);
        const dy = settle((r * CHUNK - y0) * s);
        const size = settle(((c + 1) * CHUNK - x0) * s) - dx; // edges meet without gaps
        const sizeY = settle(((r + 1) * CHUNK - y0) * s) - dy;
        if (s < 1 && chunk.smallScale !== s && rescales > 0) {
          rescales--;
          chunk.small = downscale(chunk.canvas, Math.round(CHUNK * s), Math.round(CHUNK * s));
          chunk.smallScale = s;
        }
        if (s < 1 && chunk.small && chunk.smallScale === s) {
          // Already smoothed: stretched by at most a pixel, so drawn without smoothing.
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(chunk.small, dx, dy, size, sizeY);
          ctx.imageSmoothingEnabled = smoothing;
        } else ctx.drawImage(chunk.canvas, dx, dy, size, sizeY);
      }
    }
    // Ask for the ring around the view ahead of need, so walking rarely waits; and paint again
    // a few of the chunks queued for it.
    let ahead = AHEAD_PER_FRAME;
    for (const key of this.toRepaint) {
      if (ahead <= 0) break;
      this.toRepaint.delete(key);
      this.repaintKey(key);
      ahead--;
    }
    for (let r = r0 - 1; r <= r1 + 1; r++) {
      for (let c = c0 - 1; c <= c1 + 1; c++) {
        if (this.pending >= MAX_PENDING || ahead <= 0) break;
        if (this.chunks.has(this.key(c, r)) || !this.wanted(c, r)) continue;
        this.chunk(c, r);
        ahead--;
      }
    }
    this.evict();
  }

  /** Resolves when every chunk under a view (same arguments as draw) has been painted. */
  async ready(left: number, top: number, w: number, h: number): Promise<void> {
    const { c0, r0, c1, r1 } = this.span(left - this.shiftX, top - this.shiftY, w, h);
    const waits: Promise<void>[] = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (this.wanted(c, r)) waits.push(this.chunk(c, r).arrived);
    await Promise.all(waits);
  }

  /** Overlay spots in the chunks a view covers (same arguments as draw), SPOT_STRIDE numbers
   *  each, at zoom-1 screen positions relative to the world origin. */
  *spots(left: number, top: number, w: number, h: number): Generator<Float32Array> {
    const { c0, r0, c1, r1 } = this.span(left - this.shiftX, top - this.shiftY, w, h);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const chunk = this.chunks.get(this.key(c, r));
        if (chunk?.canvas) yield chunk.spots;
      }
    }
  }

  private span(left: number, top: number, w: number, h: number) {
    const x0 = left + this.originX;
    const y0 = top + this.originY;
    return {
      c0: Math.floor(x0 / CHUNK),
      r0: Math.floor(y0 / CHUNK),
      c1: Math.floor((x0 + w) / CHUNK),
      r1: Math.floor((y0 + h) / CHUNK),
    };
  }

  /** A chunk, requested from the workers if it is new. */
  private chunk(c: number, r: number): Chunk {
    const key = this.key(c, r);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      const made: Chunk = { canvas: null, small: null, smallScale: 0, spots: new Float32Array(0), used: this.tick, arrived: Promise.resolve(), stale: false, seq: 0 };
      this.pending++;
      made.arrived = this.request(key).then((reply) => {
        this.pending--;
        if (!reply.pixels || !reply.spots) {
          if (this.chunks.get(key) === made) this.chunks.delete(key);
          return;
        }
        if (this.chunks.get(key) !== made) return; // let go while it was on its way
        made.canvas = this.finish(reply.pixels);
        made.spots = this.worldSpots(reply.spots);
        if (made.stale) this.repaint(key, made);
      });
      chunk = made;
      this.chunks.set(key, chunk);
    }
    chunk.used = this.tick;
    return chunk;
  }

  /**
   * Paints again the chunks a prop paints into, after it changed: a decoration prop hidden or
   * shown, or a prop that changed variant (`before`: a plant picked over), whose shadow moves
   * to the chunks its new one touches, or one moved (`from`: where it stood). The old picture
   * stays up until the new one arrives. A chunk still on its way is painted again when it
   * arrives, as its job was sent with the prop as it was.
   */
  refresh(p: Prop, before?: VariantMeta, from?: Vec2): void {
    const keys = new Set<number>();
    const now = this.paintsInto(p, p.variant);
    if ((before && before !== p.variant) || from) {
      // Where it painted before: its old variant, at its old place (a moved chest).
      const pos = p.pos;
      if (from) p.pos = from;
      const old = this.paintsInto(p, before ?? p.variant);
      p.pos = pos;
      for (const [list, ks] of old) {
        for (const key of ks) {
          const b = this.buckets.get(key);
          if (b) b[list] = b[list].filter((o) => o !== p);
          keys.add(key);
        }
      }
      // Back in at its depth, so the shadows still overlap as they did.
      const depth = p.pos.x + p.pos.y;
      for (const [list, ks] of now) {
        for (const key of ks) {
          const l = this.bucket(key)[list];
          const at = l.findIndex((o) => o.pos.x + o.pos.y > depth);
          l.splice(at < 0 ? l.length : at, 0, p);
        }
      }
    }
    for (const [, ks] of now) for (const key of ks) keys.add(key);
    for (const key of keys) this.repaintKey(key);
  }

  /** Paints again the chunks of a prop that has been taken away. */
  forget(p: Prop): void {
    for (const [list, keys] of this.paintsInto(p, p.variant)) {
      for (const key of keys) {
        const b = this.buckets.get(key);
        if (b) b[list] = b[list].filter((o) => o !== p);
        this.repaintKey(key);
      }
    }
  }

  /** Paints a chunk again soon, a few a frame (in draw). */
  protected queueRepaint(key: number): void {
    if (this.chunks.has(key)) this.toRepaint.add(key);
  }

  /** Paints a chunk again if it is held: now if it has arrived, else when it does. */
  protected repaintKey(key: number): void {
    const chunk = this.chunks.get(key);
    if (!chunk) return;
    if (chunk.canvas) this.repaint(key, chunk);
    else chunk.stale = true;
  }

  /** Paints a chunk that has arrived again; the old picture stays up until the new one comes. */
  private repaint(key: number, chunk: Chunk): void {
    chunk.stale = false;
    const seq = ++chunk.seq;
    void this.request(key).then((reply) => {
      if (!reply.pixels || this.chunks.get(key) !== chunk || chunk.seq !== seq) return;
      chunk.canvas = this.finish(reply.pixels);
      chunk.spots = this.worldSpots(reply.spots!);
      chunk.small = null;
      chunk.smallScale = 0;
    });
  }

  /** Sends a chunk's job to the workers: its field window and what it bakes. */
  private request(key: number): Promise<Reply> {
    const [c, r] = this.place(key);
    return pool!.paint(this.gen, c * CHUNK, r * CHUNK, this.window(c, r), this.bakeList(key, c * CHUNK, r * CHUNK), this.ground);
  }

  private evict(): void {
    if (this.chunks.size <= MAX_CHUNKS) return;
    const done = [...this.chunks.entries()].filter(([, c]) => c.canvas).sort((a, b) => a[1].used - b[1].used);
    for (const [key] of done.slice(0, this.chunks.size - MAX_CHUNKS)) this.chunks.delete(key);
  }

  /** Spots as the painter gives them (from the canvas's own origin), moved to the world's. */
  private worldSpots(spots: Float32Array): Float32Array {
    for (let k = 0; k < spots.length; k += SPOT_STRIDE) {
      spots[k] += this.shiftX;
      spots[k + 1] += this.shiftY;
    }
    return spots;
  }

  /** The painted pixels, props baked in, as a canvas. */
  private finish(pixels: Uint8ClampedArray): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = CHUNK;
    canvas.height = CHUNK;
    canvas.getContext("2d")!.putImageData(new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>, CHUNK, CHUNK), 0, 0);
    return canvas;
  }

  // -------------------------------------------------------------------- props

  /** The chunks a rectangle anchored at a prop's ground point touches. */
  private chunksUnder(p: Prop, rect: { w: number; h: number }, anchor: [number, number]): number[] {
    const at = this.canvasOf(p);
    const x = at.x - anchor[0];
    const y = at.y - anchor[1];
    const keys: number[] = [];
    for (let r = Math.floor(y / CHUNK); r <= Math.floor((y + rect.h) / CHUNK); r++) {
      for (let c = Math.floor(x / CHUNK); c <= Math.floor((x + rect.w) / CHUNK); c++) {
        if (this.keyable(c, r)) keys.push(this.key(c, r));
      }
    }
    return keys;
  }

  /** What a prop paints into the ground, as a variant: its lists and the chunks of each. */
  private paintsInto(p: Prop, v: VariantMeta): [keyof PropBuckets, number[]][] {
    if (p.asset.meta.deck) return [["decks", this.chunksUnder(p, v, v.anchor)]];
    if (p.asset.meta.decor) {
      const out: [keyof PropBuckets, number[]][] = [["decor", this.chunksUnder(p, v, v.anchor)]];
      if (v.shadow) out.push(["decorShadows", this.chunksUnder(p, v.shadow, v.shadow.anchor)]);
      return out;
    }
    return v.shadow ? [["shadows", this.chunksUnder(p, v.shadow, v.shadow.anchor)]] : [];
  }

  private bucket(key: number): PropBuckets {
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { decks: [], decorShadows: [], decor: [], shadows: [] };
      this.buckets.set(key, bucket);
    }
    return bucket;
  }

  /** Sorts decks, decoration and shadows into the chunks their pixels touch, each list in
   *  depth order (with any props there already). Returns the chunks touched. */
  protected bucketProps(props: Prop[]): Set<number> {
    const steps = this.bucketing(props);
    let step = steps.next();
    while (!step.done) step = steps.next();
    return step.value;
  }

  /** bucketProps a batch at a time, yielding between batches. */
  protected *bucketing(props: Prop[], batch = BUCKET_BATCH): Generator<void, Set<number>> {
    const before = new Set(this.buckets.keys());
    const touched = new Set<number>();
    const depth = (a: Prop, b: Prop) => a.pos.x + a.pos.y - (b.pos.x + b.pos.y);
    const sorted = [...props].sort(depth);
    yield;
    for (let at = 0; at < sorted.length; at += batch) {
      yield;
      for (const p of sorted.slice(at, at + batch)) {
        for (const [list, keys] of this.paintsInto(p, p.variant)) {
          for (const key of keys) {
            touched.add(key);
            this.bucket(key)[list].push(p);
          }
        }
      }
    }
    // Chunks that held another region's props already: merged into depth order.
    for (const key of touched) {
      const b = this.buckets.get(key);
      if (!b || !before.has(key)) continue;
      for (const list of [b.decks, b.decorShadows, b.decor, b.shadows]) list.sort(depth);
    }
    return touched;
  }

  /** Takes props out of the chunks they paint into. */
  protected unbucketProps(props: Prop[]): void {
    const gone = new Set(props);
    for (const [key, b] of this.buckets) {
      b.decks = b.decks.filter((p) => !gone.has(p));
      b.decorShadows = b.decorShadows.filter((p) => !gone.has(p));
      b.decor = b.decor.filter((p) => !gone.has(p));
      b.shadows = b.shadows.filter((p) => !gone.has(p));
      if (!b.decks.length && !b.decorShadows.length && !b.decor.length && !b.shadows.length) this.buckets.delete(key);
    }
  }

  /**
   * What a chunk bakes (bake.ts), in order: decks, decoration shadows, decoration, then the
   * shadows of standing props, which fall across decks and decoration too. Standing props are
   * drawn each frame, sorted with characters. A deck's own shadow lies under it, so it is not
   * drawn.
   */
  private bakeList(key: number, left: number, top: number): BakeList {
    const b = this.buckets.get(key);
    const ops: number[] = [];
    const ends: [number, number, number, number] = [0, 0, 0, 0];
    const put = (p: Prop, r: FrameRect & { anchor: [number, number] }, shadow: boolean) => {
      const s = this.canvasOf(p);
      ops.push(sprites.id(p.asset, r, shadow), Math.round(s.x - r.anchor[0]) - left, Math.round(s.y - r.anchor[1]) - top);
    };
    if (b) {
      for (const p of b.decks) put(p, p.variant, false);
      ends[0] = ops.length;
      for (const p of b.decorShadows) if (!this.hidden(p)) put(p, p.variant.shadow!, true);
      ends[1] = ops.length;
      for (const p of b.decor) if (!this.hidden(p)) put(p, p.variant, false);
      ends[2] = ops.length;
      for (const p of b.shadows) put(p, p.variant.shadow!, true);
      ends[3] = ops.length;
    }
    return { ops: Int32Array.from(ops), ends, shadowOpacity: this.shadowOpacity };
  }
}

/** One map's ground, painted on a canvas of its own: an interior's, and the compiler's
 *  previews and overview. */
export class Terrain extends ChunkedGround {
  readonly width: number;
  readonly height: number;
  private readonly columns: number;
  private readonly rows: number;
  private readonly setup: PaintSetup;
  /** This map's numbers in the world palette. */
  private readonly remap: Remap;
  private readonly shade: Float32Array;

  constructor(
    private readonly map: GameMap,
    ground: Ground | null,
    props: Prop[],
    shadowOpacity: number,
    /** World position of the map's (0, 0) (its region's origin). */
    private readonly origin: Vec2 = { x: 0, y: 0 },
  ) {
    super(ground, shadowOpacity);
    const n = map.size;
    // The ground is laid out in the map's coordinates; views and props come in world metres
    // and are moved by the region's origin (where it lands on the screen at zoom 1).
    const shift = worldToScreen(origin.x, origin.y);
    this.shiftX = shift.x;
    this.shiftY = shift.y;
    // Pad around the map so the darkened outside extends past the map diamond.
    const pad = 6 * HALF_W;
    this.width = Math.ceil(2 * n * HALF_W + pad * 2);
    this.height = Math.ceil(n * HALF_W + pad * 2);
    this.originX = n * HALF_W + pad;
    this.originY = pad;
    this.columns = Math.ceil(this.width / CHUNK);
    this.rows = Math.ceil(this.height / CHUNK);

    this.shade = hillShade(map.fields.relief, map.fields.n, ground?.light ?? DEFAULT_LIGHT);
    this.remap = palette.place(map);
    this.setup = { size: n, originX: this.originX, originY: this.originY, origin: placedAt(map.data), interior: !!map.data.interior, blocks: !!map.data.sewer };
    this.gen = pool!.setup(this.setup, ground);
    this.bucketProps(props);
  }

  resume(): void {
    this.gen = pool!.setup(this.setup, this.ground);
  }

  protected key(c: number, r: number): number {
    return r * this.columns + c;
  }

  protected place(key: number): [number, number] {
    return [key % this.columns, Math.floor(key / this.columns)];
  }

  protected wanted(c: number, r: number): boolean {
    return c >= 0 && r >= 0 && c < this.columns && r < this.rows;
  }

  protected canvasOf(p: Prop): Vec2 {
    const at = worldToScreen(p.pos.x - this.origin.x, p.pos.y - this.origin.y);
    return { x: at.x + this.originX, y: at.y + this.originY };
  }

  protected window(c: number, r: number): FieldWindow {
    const f = this.map.fields;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const w = screenToWorld((c + dx) * CHUNK - this.originX, (r + dy) * CHUNK - this.originY);
      x0 = Math.min(x0, w.x);
      y0 = Math.min(y0, w.y);
      x1 = Math.max(x1, w.x);
      y1 = Math.max(y1, w.y);
    }
    const i0 = Math.max(0, Math.min(f.n - 2, Math.floor(x0 * RES) - WINDOW_PAD));
    const j0 = Math.max(0, Math.min(f.n - 2, Math.floor(y0 * RES) - WINDOW_PAD));
    const i1 = Math.max(i0 + 1, Math.min(f.n - 1, Math.ceil(x1 * RES) + WINDOW_PAD));
    const j1 = Math.max(j0 + 1, Math.min(f.n - 1, Math.ceil(y1 * RES) + WINDOW_PAD));
    const w = i1 - i0 + 1;
    const h = j1 - j0 + 1;
    const cut = <T extends Float32Array | Uint8Array | Uint16Array>(src: Float32Array | Uint8Array, into?: T): T => {
      const out = into ?? new (src.constructor as new (n: number) => T)(w * h);
      for (let j = 0; j < h; j++) out.set(src.subarray((j0 + j) * f.n + i0, (j0 + j) * f.n + i0 + w), j * w);
      return out;
    };
    const win: FieldWindow = {
      i0, j0, w, h,
      water: cut(f.water),
      depth: cut(f.depth),
      flowX: cut(f.flowX),
      flowY: cut(f.flowY),
      shade: cut(this.shade),
      ground: cut(f.ground),
      road: cut(f.road),
      rut: cut(f.rut),
      waterId: cut(f.waterId, new Uint16Array(w * h)),
      blocked: cut(f.blocked),
    };
    toWorld(win, this.remap);
    return win;
  }

  /** A painter on this thread over the whole map's fields (in the world palette). */
  private painterForWhole(): { whole: FieldWindow; painter: Painter } {
    const f = this.map.fields;
    const whole: FieldWindow = {
      i0: 0, j0: 0, w: f.n, h: f.n,
      water: f.water, depth: f.depth, flowX: f.flowX, flowY: f.flowY, shade: this.shade,
      ground: f.ground.slice(), road: f.road.slice(), rut: f.rut, waterId: Uint16Array.from(f.waterId), blocked: f.blocked,
    };
    toWorld(whole, this.remap);
    return { whole, painter: new Painter(this.setup, palette.palette(this.ground)) };
  }

  /**
   * The map's ground painted small for the overworld, on the overworld's own pixel grid: one
   * pixel per `step` zoom-1 world screen pixels, pixel (i, j) of the world's grid at `left + i`,
   * `top + j` (whole numbers, measured from the world's (0, 0) at 0). Pixels whose centre is
   * outside the map are left transparent, so the maps laid side by side fill every pixel once
   * with no seam.
   */
  overworldPiece(step: number): { canvas: HTMLCanvasElement; left: number; top: number } {
    const at = worldToScreen(this.setup.origin[0], this.setup.origin[1]);
    // The map's canvas pixel (px, py) is world screen pixel (at.x - originX + px, ...).
    const x0 = (at.x - this.originX) / step;
    const y0 = (at.y - this.originY) / step;
    const left = Math.floor(x0);
    const top = Math.floor(y0);
    const w = Math.ceil(this.width / step) + 1;
    const h = Math.ceil(this.height / step) + 1;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(w, h);
    const { whole, painter } = this.painterForWhole();
    const size = this.setup.size;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // The centre of the world grid's pixel, in this map's canvas pixels and its metres.
        const px = (left + x + 0.5 - x0) * step;
        const py = (top + y + 0.5 - y0) * step;
        const a = (px - this.originX) / HALF_W;
        const b = (py - this.originY) / HALF_H;
        const mx = (a + b) / 2;
        const my = (b - a) / 2;
        if (mx < 0 || my < 0 || mx > size || my > size) continue;
        // colourAt takes a pixel's corner and adds half a pixel: the exact centre, so it
        // agrees that the point is inside the map.
        const col = painter.colourAt(px - 0.5, py - 0.5, whole);
        const o = (y * w + x) * 4;
        img.data[o] = col[0];
        img.data[o + 1] = col[1];
        img.data[o + 2] = col[2];
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return { canvas, left, top };
  }

  /**
   * The whole map painted small, one pixel per `step` zoom-1 pixels, with standing props
   * drawn over it, for the compiler's previews. Painted on this thread.
   * Returns the canvas and where the map's own (0, 0) lands on it.
   */
  overview(step: number, standing: Prop[]): { canvas: HTMLCanvasElement; originX: number; originY: number } {
    const w = Math.ceil(this.width / step);
    const h = Math.ceil(this.height / step);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(w, h);
    const { whole, painter } = this.painterForWhole();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = painter.colourAt(Math.floor((x + 0.5) * step), Math.floor((y + 0.5) * step), whole);
        const o = (y * w + x) * 4;
        img.data[o] = col[0];
        img.data[o + 1] = col[1];
        img.data[o + 2] = col[2];
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";  // (an ImageBitmap is shrunk roughly without it)
    const sorted = [...standing].sort((a, b) => a.pos.x + a.pos.y - (b.pos.x + b.pos.y));
    for (const p of sorted) {
      const v = p.variant;
      const at = this.canvasOf(p);
      const from = pictureOf(p.asset, v)!;
      ctx.drawImage(from.image, from.x, from.y, v.w, v.h, (at.x - v.anchor[0]) / step, (at.y - v.anchor[1]) / step, v.w / step, v.h / step);
    }
    return { canvas, originX: this.originX / step, originY: this.originY / step };
  }
}

/** A placed region as the world's ground knows it. */
interface Placed {
  region: Region;
  remap: Remap;
  props: Prop[];
}

/** Chunk columns and rows are offset by this in a WorldTerrain key, so negative ones fit. */
const KEY_OFFSET = 1 << 14;

/**
 * The world's ground outdoors: one chunk grid over the world's screen (a chunk is the same
 * picture whichever region the player is in), each chunk's window filled sample by sample
 * from whichever placed region holds it, in the world palette's numbers, so a chunk across a
 * seam is painted from both maps in one pass. Outside every placed region is BEYOND. Placing
 * or dropping a region paints again the chunks by it. Hill shade is worked out per window
 * from the relief, so it runs on across seams too.
 */
export class WorldTerrain extends ChunkedGround {
  private readonly setup: PaintSetup = { size: 0, originX: 0, originY: 0, origin: [0, 0], interior: false, world: true };
  private readonly regions: Placed[] = [];
  /** Regions being added (adding), their props going in. */
  private readonly coming = new Set<Region>();
  private readonly light: [number, number, number];

  constructor(ground: Ground | null, shadowOpacity: number) {
    super(ground, shadowOpacity);
    this.light = ground?.light ?? DEFAULT_LIGHT;
    this.gen = pool!.setup(this.setup, ground);
  }

  resume(): void {
    this.gen = pool!.setup(this.setup, this.ground);
  }

  /** Is a region's ground here? */
  has(region: Region): boolean {
    return this.regions.some((p) => p.region === region);
  }

  /** Adds a placed region's ground and props. The chunks by it already painted are painted
   *  again (its ground was beyond, and its neighbours' edges look into it). */
  add(region: Region): void {
    const steps = this.adding(region);
    while (!steps.next().done);
  }

  /** add, a step at a time (each a batch of props), yielding between them. The region's ground
   *  shows once all its props are in. */
  *adding(region: Region): Generator<void, void> {
    if (this.has(region) || this.coming.has(region)) return;
    this.coming.add(region);
    const remap = palette.place(region.map);
    const touched = yield* this.bucketing(region.props);
    yield;
    this.coming.delete(region);
    this.regions.push({ region, remap, props: region.props });
    for (const key of this.chunks.keys()) if (touched.has(key) || this.near(key, region)) this.queueRepaint(key);
  }

  /** Lets go of a region's ground and props; the chunks by it are dropped (it is far). */
  remove(region: Region): void {
    const at = this.regions.findIndex((p) => p.region === region);
    if (at < 0) {
      if (this.coming.delete(region)) this.unbucketProps(region.props);
      return;
    }
    const [gone] = this.regions.splice(at, 1);
    this.unbucketProps(gone.props);
    for (const key of [...this.chunks.keys()]) if (this.near(key, region)) this.chunks.delete(key);
  }

  protected key(c: number, r: number): number {
    return (r + KEY_OFFSET) * 2 * KEY_OFFSET + (c + KEY_OFFSET);
  }

  protected place(key: number): [number, number] {
    return [(key % (2 * KEY_OFFSET)) - KEY_OFFSET, Math.floor(key / (2 * KEY_OFFSET)) - KEY_OFFSET];
  }

  protected canvasOf(p: Prop): Vec2 {
    return worldToScreen(p.pos.x, p.pos.y);
  }

  /** A chunk's ground in world metres: the box round its four corners. */
  private extent(c: number, r: number): { x0: number; y0: number; x1: number; y1: number } {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const w = screenToWorld((c + dx) * CHUNK, (r + dy) * CHUNK);
      x0 = Math.min(x0, w.x);
      y0 = Math.min(y0, w.y);
      x1 = Math.max(x1, w.x);
      y1 = Math.max(y1, w.y);
    }
    return { x0, y0, x1, y1 };
  }

  /** Does a chunk's ground (with the window's margin) reach a region? */
  private near(key: number, region: Region): boolean {
    const [c, r] = this.place(key);
    return overlaps(this.extent(c, r), region.box, WINDOW_PAD / RES + 1);
  }

  protected wanted(c: number, r: number): boolean {
    const e = this.extent(c, r);
    return this.regions.some((p) => overlaps(e, p.region.box, 0));
  }

  protected keyable(): boolean {
    return true;
  }

  protected window(c: number, r: number): FieldWindow {
    const e = this.extent(c, r);
    const i0 = Math.floor(e.x0 * RES) - WINDOW_PAD;
    const j0 = Math.floor(e.y0 * RES) - WINDOW_PAD;
    const w = Math.ceil(e.x1 * RES) + WINDOW_PAD - i0 + 1;
    const h = Math.ceil(e.y1 * RES) + WINDOW_PAD - j0 + 1;
    const pad = WINDOW_PAD / RES + 1;
    const near = this.regions.filter((p) => overlaps(e, p.region.box, pad));
    const len = w * h;
    const win: FieldWindow = {
      i0, j0, w, h,
      water: new Float32Array(len).fill(99),
      depth: new Float32Array(len),
      flowX: new Float32Array(len),
      flowY: new Float32Array(len),
      shade: new Float32Array(len),
      ground: new Uint8Array(len),
      road: new Uint8Array(len).fill(NO_ROAD),
      rut: new Uint8Array(len).fill(255),
      waterId: new Uint16Array(len).fill(WORLD_NO_WATER),
      blocked: new Uint8Array(len),
      rects: new Float32Array(near.flatMap((p) => [p.region.box.x0, p.region.box.y0, p.region.box.x1, p.region.box.y1])),
    };
    const relief = new Float32Array(len);
    // Each region copies the runs of samples it holds, row by row (a sample on a shared line is
    // copied by both, which hold it alike).
    const held = new Uint8Array(len);
    for (const p of near) {
      const reg = p.region;
      const f = reg.map.fields;
      const n = f.n;
      const oi = reg.origin.x * RES;
      const oj = reg.origin.y * RES;
      const material = p.remap.material;
      const water = p.remap.water;
      const ja = Math.max(0, oj - j0);
      const jb = Math.min(h - 1, oj + n - 1 - j0);
      const ia = Math.max(0, oi - i0);
      const ib = Math.min(w - 1, oi + n - 1 - i0);
      if (ja > jb || ia > ib) continue;
      const run = ib - ia + 1;
      for (let j = ja; j <= jb; j++) {
        const k0 = (j0 + j - oj) * n - oi + i0 + ia;
        const o0 = j * w + ia;
        win.water.set(f.water.subarray(k0, k0 + run), o0);
        win.depth.set(f.depth.subarray(k0, k0 + run), o0);
        win.flowX.set(f.flowX.subarray(k0, k0 + run), o0);
        win.flowY.set(f.flowY.subarray(k0, k0 + run), o0);
        win.rut.set(f.rut.subarray(k0, k0 + run), o0);
        win.blocked.set(f.blocked.subarray(k0, k0 + run), o0);
        relief.set(f.relief.subarray(k0, k0 + run), o0);
        held.fill(1, o0, o0 + run);
        for (let i = 0; i < run; i++) {
          win.ground[o0 + i] = material[f.ground[k0 + i]];
          win.road[o0 + i] = material[f.road[k0 + i]];
          win.waterId[o0 + i] = water[f.waterId[k0 + i]];
        }
      }
    }
    // Samples no region holds: the nearest region's edge sample stands in (as a map's own
    // window clamps at its edge), so ragged-edge lookups by an edge read what is there.
    if (near.length) {
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const o = j * w + i;
          if (held[o]) continue;
          const X = (i0 + i) / RES;
          const Y = (j0 + j) / RES;
          let best = near[0];
          let bestD = Infinity;
          for (const p of near) {
            const d = p.region.distance(X, Y);
            if (d < bestD) {
              bestD = d;
              best = p;
            }
          }
          const reg = best.region;
          const f = reg.map.fields;
          const li = Math.min(f.n - 1, Math.max(0, i0 + i - reg.origin.x * RES));
          const lj = Math.min(f.n - 1, Math.max(0, j0 + j - reg.origin.y * RES));
          const k = lj * f.n + li;
          win.water[o] = f.water[k];
          win.depth[o] = f.depth[k];
          win.flowX[o] = f.flowX[k];
          win.flowY[o] = f.flowY[k];
          win.ground[o] = best.remap.material[f.ground[k]];
          win.road[o] = best.remap.material[f.road[k]];
          win.rut[o] = f.rut[k];
          win.waterId[o] = best.remap.water[f.waterId[k]];
          win.blocked[o] = f.blocked[k];
          relief[o] = f.relief[k];
        }
      }
    }
    win.shade = hillShade(relief, w, this.light, h);
    return win;
  }
}

function overlaps(a: { x0: number; y0: number; x1: number; y1: number }, b: { x0: number; y0: number; x1: number; y1: number }, pad: number): boolean {
  return a.x1 >= b.x0 - pad && a.x0 <= b.x1 + pad && a.y1 >= b.y0 - pad && a.y0 <= b.y1 + pad;
}

const DEFAULT_LIGHT: [number, number, number] = [-0.14, 0.71, 0.8];

/** Hill shading from the relief's slope: the band shift per field sample, over a grid of
 *  relief samples `w` wide (and `h` high, square if not given). */
function hillShade(relief: Float32Array, w: number, light: [number, number, number], h = w): Float32Array {
  const shade = new Float32Array(w * h);
  const lightLen = Math.hypot(light[0], light[1]) || 1;
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const k = j * w + i;
      // A slope that faces the light (the ground drops toward it) is lit more: the surface
      // normal (-hx, -hy, 1) leans toward the light.
      const hx = ((relief[k + 1] - relief[k - 1]) * RES) / 2;
      const hy = ((relief[k + w] - relief[k - w]) * RES) / 2;
      shade[k] = (-(hx * light[0] + hy * light[1]) / lightLen) * HILL_SHADE;
    }
  }
  return shade;
}
