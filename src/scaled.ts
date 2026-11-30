// Zoomed out, sprites are drawn smaller than their pixels and need smoothing, or every other
// pixel drops out and dithering turns into a hatched weave. Smooth (high-quality) downscaling
// every frame is costly, and for canvas sources (no cached mipmaps) very costly. So each
// sprite is resampled once per zoom into pages of a cache, and the frame draws those copies
// at about 1:1 with smoothing off.

/** A resampled sprite: where it sits on a page. */
export interface Scaled {
  page: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

const PAGE = 2048;
/** Space between sprites on a page, so no neighbour bleeds in. */
const GAP = 2;
/** Pages kept before the cache starts over (each is 16 MB). */
const MAX_PAGES = 12;

export class ScaledCache {
  private scale = 0;
  private pages: HTMLCanvasElement[] = [];
  private ctx: CanvasRenderingContext2D | null = null;
  private x = 0;
  private y = 0;
  private rowH = 0;
  private readonly entries = new Map<CanvasImageSource, Map<number, Scaled | null>>();
  /** Sprites still allowed to be resampled this frame, so a zoom change does not stall. */
  private budget = 0;

  /** Call once a frame, with the zoom. A new zoom drops every copy. */
  begin(scale: number, budget = 400): void {
    if (scale !== this.scale) this.clear(scale);
    this.budget = budget;
  }

  /**
   * The copy of a source rectangle at the current zoom, made now if the frame's budget
   * allows; null when it must be drawn from the source this time.
   */
  get(src: CanvasImageSource, sx: number, sy: number, sw: number, sh: number): Scaled | null {
    let bySrc = this.entries.get(src);
    if (!bySrc) this.entries.set(src, (bySrc = new Map()));
    const key = sy * 65536 + sx;
    const have = bySrc.get(key);
    if (have !== undefined) return have;
    if (this.budget <= 0) return null;
    this.budget--;
    const w = Math.max(1, Math.ceil(sw * this.scale));
    const h = Math.max(1, Math.ceil(sh * this.scale));
    if (w + GAP > PAGE || h + GAP > PAGE) {
      bySrc.set(key, null); // too big for a page: always drawn from the source
      return null;
    }
    if (this.x + w + GAP > PAGE) {
      this.x = 0;
      this.y += this.rowH;
      this.rowH = 0;
    }
    if (!this.ctx || this.y + h + GAP > PAGE) {
      if (this.pages.length >= MAX_PAGES) {
        this.clear(this.scale);
        return this.get(src, sx, sy, sw, sh);
      }
      this.newPage();
    }
    const ctx = this.ctx!;
    ctx.drawImage(src, sx, sy, sw, sh, this.x, this.y, w, h);
    const made: Scaled = { page: this.pages[this.pages.length - 1], x: this.x, y: this.y, w, h };
    bySrc.set(key, made);
    this.x += w + GAP;
    this.rowH = Math.max(this.rowH, h + GAP);
    return made;
  }

  private newPage(): void {
    const page = document.createElement("canvas");
    page.width = PAGE;
    page.height = PAGE;
    this.ctx = page.getContext("2d")!;
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = "high";
    this.pages.push(page);
    this.x = 0;
    this.y = 0;
    this.rowH = 0;
  }

  private clear(scale: number): void {
    this.scale = scale;
    this.pages = [];
    this.ctx = null;
    this.entries.clear();
  }
}

/** One canvas resampled to w x h with high-quality smoothing. */
export function downscale(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = Math.max(1, w);
  out.height = Math.max(1, h);
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return out;
}
