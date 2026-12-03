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
// When a chunk arrives, props are painted into it on the main thread (they need the atlas
// images): decks (docks and bridge floors), decoration (grass tufts, stones, lily pads), and
// every cast shadow, through one mask per layer so overlapping shadows darken only once.

import { HALF_W, type Vec2, screenToWorld, worldToScreen } from "./iso";
import type { Ground, Swatch, VariantMeta } from "./landscape";
import type { GameMap } from "./map";
import { BORDER_GROUND, BORDER_KINDS, GROUND_SWATCHES, RES } from "./mapdata";
import { type FieldWindow, HILL_SHADE, type PaintSetup, type PaintSwatch, Painter, type RGB } from "./paint";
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
}

interface PropBuckets {
  decks: Prop[];
  decorShadows: Prop[];
  decor: Prop[];
  shadows: Prop[];
}

type Reply = { gen: number; key: number; pixels: Uint8ClampedArray | null; spots: Float32Array | null };

/** The paint workers, shared by every map. A map sends its setup and gets a generation. */
class PaintPool {
  private readonly workers: Worker[] = [];
  private gen = 0;
  private next = 0;
  private readonly waiting = new Map<string, (r: Reply) => void>();

  constructor() {
    const count = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
    for (let i = 0; i < count; i++) {
      const w = new Worker(new URL("./paint.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<Reply>) => {
        const id = `${e.data.gen}:${e.data.key}`;
        this.waiting.get(id)?.(e.data);
        this.waiting.delete(id);
      };
      this.workers.push(w);
    }
  }

  setup(setup: PaintSetup): number {
    this.gen++;
    for (const w of this.workers) w.postMessage({ type: "setup", gen: this.gen, setup });
    return this.gen;
  }

  paint(gen: number, key: number, left: number, top: number, win: FieldWindow): Promise<Reply> {
    const w = this.workers[this.next++ % this.workers.length];
    return new Promise((resolve) => {
      this.waiting.set(`${gen}:${key}`, resolve);
      w.postMessage({ type: "chunk", gen, key, left, top, size: CHUNK, win });
    });
  }
}

let pool: PaintPool | null = null;

export class Terrain {
  /** Canvas pixel position of world origin (0, 0), as for the whole painted area. */
  readonly originX: number;
  readonly originY: number;
  readonly width: number;
  readonly height: number;
  private readonly chunks = new Map<number, Chunk>();
  private readonly columns: number;
  private readonly rows: number;
  private readonly setup: PaintSetup;
  private gen: number;
  private readonly shade: Float32Array;
  private readonly buckets = new Map<number, PropBuckets>();
  private readonly mask: HTMLCanvasElement;
  private pending = 0;
  private tick = 0;
  /** Decoration left out of the ground for now: a plant that has been gathered (forage.ts).
   *  After it changes, `refresh` the prop. */
  hidden: (p: Prop) => boolean = () => false;

  constructor(
    private readonly map: GameMap,
    ground: Ground | null,
    props: Prop[],
    private readonly shadowOpacity: number,
  ) {
    const n = map.size;
    // Pad around the map so the darkened outside extends past the map diamond.
    const pad = 6 * HALF_W;
    this.width = Math.ceil(2 * n * HALF_W + pad * 2);
    this.height = Math.ceil(n * HALF_W + pad * 2);
    this.originX = n * HALF_W + pad;
    this.originY = pad;
    this.columns = Math.ceil(this.width / CHUNK);
    this.rows = Math.ceil(this.height / CHUNK);

    this.shade = hillShade(map, ground?.light ?? [-0.14, 0.71, 0.8]);
    this.setup = paintSetup(map, ground, this.originX, this.originY);
    pool ??= new PaintPool();
    this.gen = pool.setup(this.setup);

    this.bucketProps(props);
    this.mask = document.createElement("canvas");
    this.mask.width = CHUNK;
    this.mask.height = CHUNK;
  }

  /** Makes this the map the paint workers paint again, after another map was shown (a map
   *  kept while the player was indoors). Chunks already painted are kept; any still on their
   *  way when it was left are dropped by the workers and asked for again. */
  resume(): void {
    this.gen = pool!.setup(this.setup);
  }

  // ------------------------------------------------------------------ drawing

  /**
   * Draws the ground under a view: (left, top) is the view's top-left in zoom-1 screen
   * pixels relative to the world origin, w x h its size there, s the zoom. Chunks not yet
   * painted are requested and left empty.
   */
  draw(ctx: CanvasRenderingContext2D, left: number, top: number, w: number, h: number, s: number): void {
    this.tick++;
    const { c0, r0, c1, r1 } = this.span(left, top, w, h);
    const x0 = left + this.originX;
    const y0 = top + this.originY;
    let rescales = RESCALES_PER_FRAME;
    const smoothing = ctx.imageSmoothingEnabled;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const chunk = this.chunk(c, r);
        if (!chunk.canvas) continue;
        const dx = Math.round((c * CHUNK - x0) * s);
        const dy = Math.round((r * CHUNK - y0) * s);
        const size = Math.round(((c + 1) * CHUNK - x0) * s) - dx; // edges meet without gaps
        const sizeY = Math.round(((r + 1) * CHUNK - y0) * s) - dy;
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
    // Ask for the ring around the view ahead of need, so walking rarely waits.
    for (let r = r0 - 1; r <= r1 + 1; r++) {
      for (let c = c0 - 1; c <= c1 + 1; c++) {
        if (c < 0 || r < 0 || c >= this.columns || r >= this.rows) continue;
        if (this.pending >= MAX_PENDING) break;
        if (!this.chunks.has(r * this.columns + c)) this.chunk(c, r);
      }
    }
    this.evict();
  }

  /** Resolves when every chunk under a view (same arguments as draw) has been painted. */
  async ready(left: number, top: number, w: number, h: number): Promise<void> {
    const { c0, r0, c1, r1 } = this.span(left, top, w, h);
    const waits: Promise<void>[] = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) waits.push(this.chunk(c, r).arrived);
    await Promise.all(waits);
  }

  /** Overlay spots in the chunks a view covers (same arguments as draw), SPOT_STRIDE numbers each. */
  *spots(left: number, top: number, w: number, h: number): Generator<Float32Array> {
    const { c0, r0, c1, r1 } = this.span(left, top, w, h);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const chunk = this.chunks.get(r * this.columns + c);
        if (chunk?.canvas) yield chunk.spots;
      }
    }
  }

  private span(left: number, top: number, w: number, h: number) {
    const x0 = left + this.originX;
    const y0 = top + this.originY;
    return {
      c0: Math.max(0, Math.floor(x0 / CHUNK)),
      r0: Math.max(0, Math.floor(y0 / CHUNK)),
      c1: Math.min(this.columns - 1, Math.floor((x0 + w) / CHUNK)),
      r1: Math.min(this.rows - 1, Math.floor((y0 + h) / CHUNK)),
    };
  }

  /** A chunk, requested from the workers if it is new. */
  private chunk(c: number, r: number): Chunk {
    const key = r * this.columns + c;
    let chunk = this.chunks.get(key);
    if (!chunk) {
      const made: Chunk = { canvas: null, small: null, smallScale: 0, spots: new Float32Array(0), used: this.tick, arrived: Promise.resolve() };
      this.pending++;
      made.arrived = pool!.paint(this.gen, key, c * CHUNK, r * CHUNK, this.window(c, r)).then((reply) => {
        this.pending--;
        if (!reply.pixels || !reply.spots) {
          this.chunks.delete(key);
          return;
        }
        made.canvas = this.finish(key, c, r, reply.pixels);
        made.spots = reply.spots;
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
   * stays up until the new one arrives. A chunk still on its way is left alone: it is finished
   * with the prop as it is by then.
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
    for (const key of keys) {
      const chunk = this.chunks.get(key);
      if (!chunk?.canvas) continue;
      const c = key % this.columns;
      const r = Math.floor(key / this.columns);
      void pool!.paint(this.gen, key, c * CHUNK, r * CHUNK, this.window(c, r)).then((reply) => {
        if (!reply.pixels || this.chunks.get(key) !== chunk) return;
        chunk.canvas = this.finish(key, c, r, reply.pixels);
        chunk.small = null;
        chunk.smallScale = 0;
      });
    }
  }

  private evict(): void {
    if (this.chunks.size <= MAX_CHUNKS) return;
    const done = [...this.chunks.entries()].filter(([, c]) => c.canvas).sort((a, b) => a[1].used - b[1].used);
    for (const [key] of done.slice(0, this.chunks.size - MAX_CHUNKS)) this.chunks.delete(key);
  }

  // ----------------------------------------------------------------- painting

  /** The field samples under a chunk, with a margin, copied out for its job. */
  private window(c: number, r: number): FieldWindow {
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
    const cut = <T extends Float32Array | Uint8Array>(src: T): T => {
      const out = new (src.constructor as new (n: number) => T)(w * h);
      for (let j = 0; j < h; j++) out.set(src.subarray((j0 + j) * f.n + i0, (j0 + j) * f.n + i0 + w), j * w);
      return out;
    };
    return {
      i0, j0, w, h,
      water: cut(f.water),
      depth: cut(f.depth),
      flowX: cut(f.flowX),
      flowY: cut(f.flowY),
      shade: cut(this.shade),
      ground: cut(f.ground),
      road: cut(f.road),
      rut: cut(f.rut),
      waterId: cut(f.waterId),
      blocked: cut(f.blocked),
    };
  }

  /** The painted pixels as a canvas, with decks, decoration and shadows painted in. */
  private finish(key: number, c: number, r: number, pixels: Uint8ClampedArray): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = CHUNK;
    canvas.height = CHUNK;
    const ctx = canvas.getContext("2d")!;
    ctx.putImageData(new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>, CHUNK, CHUNK), 0, 0);
    this.bakeProps(ctx, key, c * CHUNK, r * CHUNK);
    return canvas;
  }

  /**
   * The whole map painted small, one pixel per `step` zoom-1 pixels, with standing props
   * drawn over it, for the compiler's previews and the overworld. Painted on this thread.
   * Returns the canvas and where the world origin lands on it.
   */
  overview(step: number, standing: Prop[]): { canvas: HTMLCanvasElement; originX: number; originY: number } {
    const w = Math.ceil(this.width / step);
    const h = Math.ceil(this.height / step);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(w, h);
    const f = this.map.fields;
    const whole: FieldWindow = {
      i0: 0, j0: 0, w: f.n, h: f.n,
      water: f.water, depth: f.depth, flowX: f.flowX, flowY: f.flowY, shade: this.shade,
      ground: f.ground, road: f.road, rut: f.rut, waterId: f.waterId, blocked: f.blocked,
    };
    const painter = new Painter(this.setup);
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
    const sorted = [...standing].sort((a, b) => a.pos.x + a.pos.y - (b.pos.x + b.pos.y));
    for (const p of sorted) {
      const v = p.variant;
      const at = worldToScreen(p.pos.x, p.pos.y);
      ctx.drawImage(
        p.asset.image, v.x, v.y, v.w, v.h,
        (at.x + this.originX - v.anchor[0]) / step, (at.y + this.originY - v.anchor[1]) / step,
        v.w / step, v.h / step,
      );
    }
    return { canvas, originX: this.originX / step, originY: this.originY / step };
  }

  // -------------------------------------------------------------------- props

  /** The chunks a rectangle anchored at a prop's ground point touches. */
  private chunksUnder(p: Prop, rect: { w: number; h: number }, anchor: [number, number]): number[] {
    const at = worldToScreen(p.pos.x, p.pos.y);
    const x = at.x + this.originX - anchor[0];
    const y = at.y + this.originY - anchor[1];
    const keys: number[] = [];
    for (let r = Math.floor(y / CHUNK); r <= Math.floor((y + rect.h) / CHUNK); r++) {
      for (let c = Math.floor(x / CHUNK); c <= Math.floor((x + rect.w) / CHUNK); c++) {
        if (c >= 0 && r >= 0 && c < this.columns && r < this.rows) keys.push(r * this.columns + c);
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

  /** Sorts decks, decoration and shadows into the chunks their pixels touch. */
  private bucketProps(props: Prop[]): void {
    const byDepth = [...props].sort((a, b) => a.pos.x + a.pos.y - (b.pos.x + b.pos.y));
    for (const p of byDepth) {
      for (const [list, keys] of this.paintsInto(p, p.variant)) for (const key of keys) this.bucket(key)[list].push(p);
    }
  }

  /**
   * Order: decks, decoration shadows, decoration, then the shadows of standing props, which
   * fall across decks and decoration too. Standing props are drawn each frame, sorted with
   * characters. A deck's own shadow lies under it, so it is not drawn.
   */
  private bakeProps(ctx: CanvasRenderingContext2D, key: number, left: number, top: number): void {
    const bucket = this.buckets.get(key);
    if (!bucket) return;
    const at = (p: Prop, anchor: [number, number]) => {
      const s = worldToScreen(p.pos.x, p.pos.y);
      return {
        x: Math.round(s.x + this.originX - anchor[0]) - left,
        y: Math.round(s.y + this.originY - anchor[1]) - top,
      };
    };
    const sprite = (p: Prop) => {
      const v = p.variant;
      const q = at(p, v.anchor);
      ctx.drawImage(p.asset.image, v.x, v.y, v.w, v.h, q.x, q.y, v.w, v.h);
    };
    const mctx = this.mask.getContext("2d")!;
    const shadows = (list: Prop[]) => {
      if (!list.length) return;
      mctx.clearRect(0, 0, CHUNK, CHUNK);
      for (const p of list) {
        const sh = p.variant.shadow!;
        const q = at(p, sh.anchor);
        mctx.drawImage(p.asset.image, sh.x, sh.y, sh.w, sh.h, q.x, q.y, sh.w, sh.h);
      }
      ctx.globalAlpha = this.shadowOpacity;
      ctx.drawImage(this.mask, 0, 0);
      ctx.globalAlpha = 1;
    };
    bucket.decks.forEach(sprite);
    shadows(bucket.decorShadows.filter((p) => !this.hidden(p)));
    bucket.decor.filter((p) => !this.hidden(p)).forEach(sprite);
    shadows(bucket.shadows);
  }
}

/** Hill shading from the relief's slope: the band shift per field sample. */
function hillShade(map: GameMap, light: [number, number, number]): Float32Array {
  const relief = map.fields.relief;
  const fn = map.fields.n;
  const shade = new Float32Array(fn * fn);
  const lightLen = Math.hypot(light[0], light[1]) || 1;
  for (let j = 1; j < fn - 1; j++) {
    for (let i = 1; i < fn - 1; i++) {
      const k = j * fn + i;
      // A slope that faces the light (the ground drops toward it) is lit more: the surface
      // normal (-hx, -hy, 1) leans toward the light.
      const hx = ((relief[k + 1] - relief[k - 1]) * RES) / 2;
      const hy = ((relief[k + fn] - relief[k - fn]) * RES) / 2;
      shade[k] = (-(hx * light[0] + hy * light[1]) / lightLen) * HILL_SHADE;
    }
  }
  return shade;
}

/** Everything a worker needs to paint this map, besides each chunk's field window. */
function paintSetup(map: GameMap, ground: Ground | null, originX: number, originY: number): PaintSetup {
  const swatch = (id: string, swap?: Record<string, string>): PaintSwatch | null => {
    const sw: Swatch | undefined = ground?.swatches[id];
    if (!ground || !sw) return null;
    return { w: sw.w, h: sw.h, index: sw.index, colours: sw.slots.map((name) => ground.ramps[swap?.[name] ?? name]) };
  };
  const ramp = (key: keyof typeof WATER_RAMPS) => ground?.ramps[WATER_RAMPS[key]] ?? WATER_FALLBACK[key];
  const materials = map.data.materials;
  return {
    seed: map.seed,
    size: map.size,
    originX,
    originY,
    materials: materials.map((name) => swatch(GROUND_SWATCHES[name])),
    wetSand: swatch(GROUND_SWATCHES.sand, { sand: "wet_sand" }),
    sandIndex: materials.indexOf("sand"),
    voidIndex: materials.indexOf("void"),
    interior: !!map.data.interior,
    borders: [null, ...BORDER_KINDS.map((k) => swatch(GROUND_SWATCHES[BORDER_GROUND[k]]))],
    banks: [
      ...map.data.rivers.map((w) => ({ material: w.bank, width: w.bankWidth, murky: false })),
      ...map.data.lakes.map((w) => ({ material: w.bank, width: w.bankWidth, murky: false })),
      ...map.data.swamps.map((w) => ({ material: w.bank, width: w.bankWidth, murky: true })),
    ],
    water: { shallow: ramp("shallow"), open: ramp("open"), deep: ramp("deep"), foam: ramp("foam"), murky: ramp("murky") },
  };
}
