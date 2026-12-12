// The book's map of the island (the overworld image the compiler paints): zoom and pan, names,
// quest marks, and travel by clicking a place. Game holds it as `islandMap`.

import { screenToWorld, worldToScreen, type Vec2 } from "./iso";
import { questMarks } from "./questmarks";
import type { Game } from "./game";

/** How far the book's map zooms in, from the whole island. */
const MAP_ZOOM_MAX = 8;
/** A name on the book's map, and the zoom from which it shows (IslandMap.mapNames). */
interface MapName {
  name: string;
  at: [number, number];
  kind: "town" | "feature" | "water" | "country" | "house";
  angle?: number;
  from: number;
}

export class IslandMap {
  constructor(private readonly g: Game) {}

  /** A place the book's map is showing (a quest's, from its link): world metres, and its name. */
  mapFocus: { at: [number, number]; caption: string } | null = null;
  /** How the book's map is zoomed (1: the whole island fits) and the point of the island
   *  picture (its pixels) at the middle of the view. */
  mapView = { zoom: 1, cx: 0, cy: 0 };
  /** The book map's names, made once (mapNames). */
  private mapNameList: MapName[] | null = null;
  overworld: HTMLImageElement | null = null;
  /** Where the overworld image is drawn on a canvas (the book's map): its top-left corner and
   *  scale, in the canvas's pixels. */
  private overworldLayout(c: HTMLCanvasElement): { x0: number; y0: number; fit: number } | null {
    const img = this.overworld;
    if (!img) return null;
    const v = this.mapView;
    const fit = Math.min((c.width * 0.97) / img.width, (c.height * 0.97) / img.height) * v.zoom;
    // The middle kept where the island still fills the view (or centred, where it doesn't).
    const keep = (at: number, size: number, view: number) => {
      const half = view / 2 / fit;
      return size <= 2 * half ? size / 2 : Math.max(half, Math.min(size - half, at));
    };
    if (!v.cx && !v.cy) {
      v.cx = img.width / 2;
      v.cy = img.height / 2;
    }
    v.cx = keep(v.cx, img.width, c.width);
    v.cy = keep(v.cy, img.height, c.height);
    return { x0: c.width / 2 - v.cx * fit, y0: c.height / 2 - v.cy * fit, fit };
  }

  /** Zooms the book's map by a factor, keeping the island point under the pointer (CSS
   *  pixels on its canvas; null: the middle) where it is. */
  mapZoom(by: number, at: { x: number; y: number } | null): void {
    const c = this.g.book.mapCanvas;
    const before = this.overworldLayout(c);
    if (!before) return;
    const v = this.mapView;
    const zoom = Math.max(1, Math.min(MAP_ZOOM_MAX, v.zoom * by));
    if (zoom === v.zoom) return;
    const px = at ? at.x * this.g.dpr : c.width / 2;
    const py = at ? at.y * this.g.dpr : c.height / 2;
    // The island point under the pointer, before and after.
    const ix = (px - before.x0) / before.fit;
    const iy = (py - before.y0) / before.fit;
    const fit = (before.fit * zoom) / v.zoom;
    v.zoom = zoom;
    v.cx = ix - (px - c.width / 2) / fit;
    v.cy = iy - (py - c.height / 2) / fit;
  }

  /** The book's map dragged by so many CSS pixels. */
  mapPan(dx: number, dy: number): void {
    const lay = this.overworldLayout(this.g.book.mapCanvas);
    if (!lay) return;
    this.mapView.cx -= (dx * this.g.dpr) / lay.fit;
    this.mapView.cy -= (dy * this.g.dpr) / lay.fit;
  }

  /** The book's map zoomed to `zoom`, looking at a world point (metres). */
  mapLookAt(at: [number, number], zoom: number): void {
    const ow = this.g.world.index.overworld;
    const s = worldToScreen(at[0], at[1]);
    this.mapView = { zoom: Math.min(MAP_ZOOM_MAX, zoom), cx: s.x / ow.step + ow.originX, cy: s.y / ow.step + ow.originY };
  }

  /** The names on the book's map, most wanted first, and from what zoom each shows: the towns,
   *  the island's features and waters (world.toml [[label]]), then each stretch of country
   *  (an outdoor map), then the houses, shops and halls at their doors. */
  private mapNames(): MapName[] {
    if (this.mapNameList) return this.mapNameList;
    const ow = this.g.world.index.overworld;
    const out: MapName[] = [];
    for (const l of ow.labels ?? []) {
      out.push({ name: l.name, at: l.at, kind: l.kind, angle: l.angle, from: l.kind === "town" ? 1 : l.kind === "water" ? 1.4 : 1.2 });
    }
    const named = new Set(out.map((n) => n.name.toLowerCase()));
    for (const m of Object.values(this.g.world.index.maps)) {
      // Not the parts of a stretch ("Rushmere Fen, west"): its own name says enough.
      if (named.has(m.name.toLowerCase()) || m.name.includes(",")) continue;
      named.add(m.name.toLowerCase());
      out.push({ name: m.name, at: [m.origin[0] + m.size / 2, m.origin[1] + m.size / 2], kind: "country", from: 2.2 });
    }
    const places = this.g.world.index.places ?? {};
    for (const [id, m] of Object.entries(this.g.world.index.maps)) {
      for (const link of places[id]?.links ?? []) {
        const room = places[link.to];
        if (!room?.interior) continue;
        out.push({ name: room.name, at: [m.origin[0] + link.at[0], m.origin[1] + link.at[1]], kind: "house", from: 4 });
      }
    }
    return (this.mapNameList = out);
  }

  /** The outdoor map and point (its own metres) under a cursor on the overworld, or null. */
  private overworldPick(c: HTMLCanvasElement, cssX: number, cssY: number): { map: string; name: string; at: Vec2; world: Vec2 } | null {
    const lay = this.overworldLayout(c);
    if (!lay) return null;
    const ow = this.g.world.index.overworld;
    const sx = ((cssX * this.g.dpr - lay.x0) / lay.fit - ow.originX) * ow.step;
    const sy = ((cssY * this.g.dpr - lay.y0) / lay.fit - ow.originY) * ow.step;
    const w = screenToWorld(sx, sy);
    for (const [id, m] of Object.entries(this.g.world.index.maps)) {
      const x = w.x - m.origin[0];
      const y = w.y - m.origin[1];
      if (x >= 0 && y >= 0 && x <= m.size && y <= m.size) return { map: id, name: m.name, at: { x, y }, world: w };
    }
    return null;
  }

  /** The book's map: the island, where the player is (indoors, at the way out), where quests
   *  lead, a place asked for (mapFocus), and where a click would take the player. */
  drawMap(): void {
    const c = this.g.book.mapCanvas;
    const w = Math.max(1, Math.round(c.clientWidth * this.g.dpr));
    const h = Math.max(1, Math.round(c.clientHeight * this.g.dpr));
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d")!;
    const img = this.overworld;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const lay = this.overworldLayout(c);
    if (!img || !lay) return;
    const mouse = this.g.book.mapMouse;
    const ow = this.g.world.index.overworld;
    const { x0, y0, fit } = lay;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, x0, y0, img.width * fit, img.height * fit);
    ctx.imageSmoothingEnabled = false;
    const toCanvas = (wx: number, wy: number) => {
      const s = worldToScreen(wx, wy);
      return { x: x0 + (s.x / ow.step + ow.originX) * fit, y: y0 + (s.y / ow.step + ow.originY) * fit };
    };
    // Where a click would take you.
    const hover = mouse && this.canTravel ? this.overworldPick(c, mouse.x, mouse.y) : null;
    if (hover) {
      const s = worldToScreen(hover.world.x, hover.world.y);
      const hx = x0 + (s.x / ow.step + ow.originX) * fit;
      const hy = y0 + (s.y / ow.step + ow.originY) * fit;
      ctx.strokeStyle = "#f3ead0";
      ctx.lineWidth = 2 * this.g.dpr;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 8 * this.g.dpr, 4 * this.g.dpr, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    this.drawQuestMarks(ctx, lay, mouse ? mouse.x * this.g.dpr : -1e9, mouse ? mouse.y * this.g.dpr : -1e9);
    // A place asked for (a quest's, from its link): a ring that draws the eye, and its name.
    const focus = this.mapFocus;
    if (focus) {
      const { x: fx, y: fy } = toCanvas(focus.at[0], focus.at[1]);
      const d = this.g.dpr;
      const r = (14 + Math.sin(this.g.time * 4) * 3) * d;
      ctx.strokeStyle = "#9fe0ff";
      ctx.lineWidth = 2.5 * d;
      ctx.beginPath();
      ctx.ellipse(fx, fy, r, r / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1 * d;
      ctx.beginPath();
      ctx.ellipse(fx, fy, r * 1.8, r * 0.9, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (focus.caption) {
        ctx.font = `bold ${13 * d}px serif`;
        ctx.textAlign = "center";
        this.g.outlinedText(focus.caption, fx, fy - r - 6 * d, "#cfefff", ctx);
      }
    }
    // The names: the more zoomed in, the more of them (mapNames), most wanted first, and none
    // drawn over another. A river's name runs along it, just above the water.
    ctx.textAlign = "center";
    const d = this.g.dpr;
    const taken: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const STYLE: Record<MapName["kind"], [font: string, color: string]> = {
      town: [`bold ${15 * d}px serif`, "#f3ead0"], feature: [`italic ${13 * d}px serif`, "#cfd8c0"],
      water: [`italic ${12 * d}px serif`, "#a8cdea"], country: [`italic ${11 * d}px serif`, "#e0d4b0"],
      house: [`${10 * d}px serif`, "#f0e2b8"],
    };
    for (const l of this.mapNames()) {
      if (this.mapView.zoom < l.from) continue;
      const { x, y } = toCanvas(l.at[0], l.at[1]);
      const [font, color] = STYLE[l.kind];
      ctx.font = font;
      const half = ctx.measureText(l.name).width / 2 + 3 * d;
      const box = l.angle
        ? { x0: x - half * 0.8, y0: y - half * 0.6, x1: x + half * 0.8, y1: y + half * 0.6 }
        : { x0: x - half, y0: y - 12 * d, x1: x + half, y1: y + 4 * d };
      if (box.x1 < 0 || box.y1 < 0 || box.x0 > c.width || box.y0 > c.height) continue;
      if (taken.some((t) => t.x0 < box.x1 && box.x0 < t.x1 && t.y0 < box.y1 && box.y0 < t.y1)) continue;
      taken.push(box);
      if (l.kind === "house") {
        ctx.fillStyle = "#1a1208";
        ctx.fillRect(x - 2 * d, y - 2 * d, 4 * d, 4 * d);
        ctx.fillStyle = "#e8c860";
        ctx.fillRect(x - 1.2 * d, y - 1.2 * d, 2.4 * d, 2.4 * d);
        this.g.outlinedText(l.name, x, y - 5 * d, color, ctx);
      } else if (l.kind === "water") {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((l.angle ?? 0) * Math.PI) / 180);
        this.g.outlinedText(l.name, 0, l.angle ? -4 * d : 0, color, ctx);
        ctx.restore();
      } else this.g.outlinedText(l.name, x, y, color, ctx);
    }
    // The player, at their world position (indoors, at the way they came in): drawn over the
    // names, so a town's name never hides them, with a dark ring to stand out from the land.
    const here = this.g.world.index.maps[this.g.region.data.id];
    const at = here && !this.g.region.data.interior ? this.g.player.pos : this.g.outside;
    if (at) {
      const { x: px, y: py } = toCanvas(at.x, at.y);
      const d = this.g.dpr;
      const pulse = (5 + Math.sin(this.g.time * 5) * 1.5) * d;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.beginPath();
      ctx.arc(px, py, pulse + 3 * d, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd75e";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 1.5 * d;
      ctx.beginPath();
      ctx.arc(px, py, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Where a click would go, named.
    if (hover && mouse) {
      ctx.font = `bold ${12 * this.g.dpr}px monospace`;
      ctx.textAlign = "left";
      this.g.outlinedText(`${this.g.travelWand ? "Go" : "Travel"} to ${hover.name}`, mouse.x * this.g.dpr + 14 * this.g.dpr, mouse.y * this.g.dpr + 4 * this.g.dpr, "#ffe7a0", ctx);
    }
  }

  /** Where the quests under way want the player next (questmarks.ts): a gold mark at each,
   *  with what is wanted there and the quest's name when the pointer is near. */
  private drawQuestMarks(ctx: CanvasRenderingContext2D, lay: { x0: number; y0: number; fit: number }, mx: number, my: number): void {
    const ow = this.g.world.index.overworld;
    const origins = Object.fromEntries(Object.entries(this.g.world.index.maps).map(([id, m]) => [id, m.origin])) as Record<string, [number, number]>;
    const marks = questMarks(this.g.people, this.g.hero, this.g.world.index.places ?? {}, origins, (id) => this.g.party.has(id));
    const d = this.g.dpr;
    const bob = Math.sin(this.g.time * 3) * 2 * d;
    let near: { x: number; y: number; text: string[] } | null = null;
    const seen = new Map<string, string[]>();
    for (const m of marks) {
      const s = worldToScreen(m.x, m.y);
      const x = lay.x0 + (s.x / ow.step + ow.originX) * lay.fit;
      const y = lay.y0 + (s.y / ow.step + ow.originY) * lay.fit;
      const key = `${Math.round(x / (6 * d))},${Math.round(y / (6 * d))}`;
      const lines = seen.get(key);
      const line = `${m.title}: ${m.what}`;
      if (lines) {
        if (!lines.includes(line)) lines.push(line);
        continue;
      }
      seen.set(key, [line]);
      // A gold flag on a short staff, its foot at the spot.
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(x, y, 5 * d, 2.5 * d, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1a1208";
      ctx.lineWidth = 2 * d;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 26 * d + bob);
      ctx.stroke();
      ctx.fillStyle = "#ffcf4a";
      ctx.beginPath();
      ctx.moveTo(x, y - 26 * d + bob);
      ctx.lineTo(x + 16 * d, y - 20 * d + bob);
      ctx.lineTo(x, y - 14 * d + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (Math.hypot(mx - x, my - y + 14 * d) < 18 * d) near = { x, y, text: seen.get(key)! };
    }
    if (near) {
      ctx.font = `bold ${12 * d}px monospace`;
      ctx.textAlign = "center";
      near.text.forEach((t, i) => this.g.outlinedText(t, near!.x, near!.y - 32 * d - (near!.text.length - 1 - i) * 15 * d, "#ffe7a0", ctx));
    }
  }

  /** Whether a click on the map travels: always in development, otherwise only by a wand of
   *  travel (Game.travelBy). */
  get canTravel(): boolean {
    return import.meta.env.DEV || !!this.g.travelWand;
  }

  /** A click on the book's map: travel to the place under it (in development, or by a wand of
   *  travel, which spends a charge). */
  mapClick(cssX: number, cssY: number): void {
    if (this.g.transition || !this.g.player?.alive || !this.canTravel) return;
    const to = this.overworldPick(this.g.book.mapCanvas, cssX, cssY);
    if (!to) return;
    const wand = this.g.travelWand;
    if (wand && !this.g.hero.spendTravel(wand)) return;
    this.g.closeBook();
    this.g.mouseHeld = false;
    this.g.changeMap(to.map, to.at);
  }
}
