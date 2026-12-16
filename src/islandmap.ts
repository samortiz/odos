// The map of the island (the overworld image the compiler paints): zoom and pan, and names. The book
// shows it with quest marks, and travel by clicking a place; the desk with a schedule's route
// (company/planpages.ts). Game holds it as `islandMap`.

import { screenToWorld, worldToScreen, type Vec2 } from "./iso";
import { names } from "./company/ledger";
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

/** How a map is zoomed (1: the whole island fits), and the point of the island picture (its pixels) at
 *  the middle of the view. */
export interface MapView {
  zoom: number;
  cx: number;
  cy: number;
}

/** Where the island picture is on a canvas: its top-left corner and scale, in the canvas's pixels. */
interface Layout {
  x0: number;
  y0: number;
  fit: number;
}

/** Draws something on a map: `toCanvas` says where on its canvas a world point is. */
type MapLayer = (ctx: CanvasRenderingContext2D, toCanvas: (wx: number, wy: number) => Vec2, dpr: number) => void;

/** A place under a pointer on the map: the outdoor map and the point, in its own metres and the world's. */
export interface MapPick {
  map: string;
  name: string;
  at: Vec2;
  world: Vec2;
}

/** Makes a canvas with the map on it answer the mouse: dragged, the map moves under the pointer (and
 *  the click that ends the drag goes nowhere); the wheel zooms. Points are CSS pixels on the canvas. */
export function mapControls(c: HTMLCanvasElement, to: {
  pan(dx: number, dy: number): void;
  zoom(by: number, at: Vec2): void;
  click(x: number, y: number): void;
  hover(at: Vec2 | null): void;
}): void {
  let drag: { x: number; y: number; moved: boolean } | null = null;
  let dragged = false;
  c.addEventListener("mousedown", (e) => {
    dragged = false;
    if (e.button === 0) drag = { x: e.clientX, y: e.clientY, moved: false };
  });
  window.addEventListener("mousemove", (e) => {
    if (!drag || !(e.buttons & 1)) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    to.pan(dx, dy);
  });
  window.addEventListener("mouseup", () => {
    dragged = !!drag?.moved;
    drag = null;
  });
  c.addEventListener("mousemove", (e) => to.hover(drag?.moved ? null : { x: e.offsetX, y: e.offsetY }));
  c.addEventListener("mouseleave", () => to.hover(null));
  c.addEventListener("click", (e) => {
    if (!dragged) to.click(e.offsetX, e.offsetY);
    dragged = false;
  });
  c.addEventListener("wheel", (e) => {
    e.preventDefault();
    to.zoom(e.deltaY < 0 ? 1.25 : 1 / 1.25, { x: e.offsetX, y: e.offsetY });
  }, { passive: false });
}

export class IslandMap {
  constructor(private readonly g: Game) {}

  /** A place the book's map is showing (a quest's, from its link): world metres, and its name. */
  mapFocus: { at: [number, number]; caption: string } | null = null;
  /** How the book's map is zoomed, and where it looks. */
  mapView: MapView = { zoom: 1, cx: 0, cy: 0 };
  /** The book map's names, made once (mapNames). */
  private mapNameList: MapName[] | null = null;
  overworld: HTMLImageElement | null = null;
  /** Where the overworld image is drawn on a canvas, for a view of it (kept within the island). */
  private overworldLayout(c: HTMLCanvasElement, v: MapView): Layout | null {
    const img = this.overworld;
    if (!img) return null;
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

  /** Zooms a map (the book's, unless another is given) by a factor, keeping the island point under
   *  the pointer (CSS pixels on its canvas; null: the middle) where it is. */
  mapZoom(by: number, at: { x: number; y: number } | null, c = this.g.book.mapCanvas, v = this.mapView): void {
    const before = this.overworldLayout(c, v);
    if (!before) return;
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

  /** A map dragged by so many CSS pixels. */
  mapPan(dx: number, dy: number, c = this.g.book.mapCanvas, v = this.mapView): void {
    const lay = this.overworldLayout(c, v);
    if (!lay) return;
    v.cx -= (dx * this.g.dpr) / lay.fit;
    v.cy -= (dy * this.g.dpr) / lay.fit;
  }

  /** A map zoomed to `zoom`, looking at a world point (metres). */
  mapLookAt(at: [number, number], zoom: number, v = this.mapView): void {
    const ow = this.g.world.index.overworld;
    const s = worldToScreen(at[0], at[1]);
    v.zoom = Math.max(1, Math.min(MAP_ZOOM_MAX, zoom));
    v.cx = s.x / ow.step + ow.originX;
    v.cy = s.y / ow.step + ow.originY;
  }

  /** A map looking at all of some world points, as close as that can be. */
  mapFit(points: [number, number][], c: HTMLCanvasElement, v: MapView): void {
    const img = this.overworld;
    if (!img || !points.length) return;
    const ow = this.g.world.index.overworld;
    const at = points.map(([x, y]) => worldToScreen(x, y));
    const [xs, ys] = [at.map((s) => s.x / ow.step), at.map((s) => s.y / ow.step)];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const whole = Math.min((c.clientWidth * 0.97) / img.width, (c.clientHeight * 0.97) / img.height);
    const room = 0.75 * Math.min(c.clientWidth / Math.max(40, x1 - x0), c.clientHeight / Math.max(30, y1 - y0));
    v.zoom = Math.max(1, Math.min(MAP_ZOOM_MAX, room / whole));
    v.cx = (x0 + x1) / 2 + ow.originX;
    v.cy = (y0 + y1) / 2 + ow.originY;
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
  overworldPick(c: HTMLCanvasElement, cssX: number, cssY: number, v = this.mapView): MapPick | null {
    const lay = this.overworldLayout(c, v);
    if (!lay) return null;
    const ow = this.g.world.index.overworld;
    const sx = ((cssX * this.g.dpr - lay.x0) / lay.fit - ow.originX) * ow.step;
    const sy = ((cssY * this.g.dpr - lay.y0) / lay.fit - ow.originY) * ow.step;
    return this.placeAt(screenToWorld(sx, sy));
  }

  /** The outdoor map a world point is on, and the point in its own metres; null off the island. */
  placeAt(w: Vec2): MapPick | null {
    for (const [id, m] of Object.entries(this.g.world.index.maps)) {
      const x = w.x - m.origin[0];
      const y = w.y - m.origin[1];
      if (x >= 0 && y >= 0 && x <= m.size && y <= m.size) return { map: id, name: m.name, at: { x, y }, world: w };
    }
    return null;
  }

  /** The island picture on a canvas, for a view of it. Returns what more is drawn with: the canvas's
   *  pen, where the picture is, and where a world point is on the canvas. */
  private drawLand(c: HTMLCanvasElement, v: MapView): { ctx: CanvasRenderingContext2D; lay: Layout; toCanvas: (wx: number, wy: number) => Vec2 } | null {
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
    const lay = this.overworldLayout(c, v);
    if (!img || !lay) return null;
    const ow = this.g.world.index.overworld;
    const { x0, y0, fit } = lay;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, x0, y0, img.width * fit, img.height * fit);
    ctx.imageSmoothingEnabled = false;
    const toCanvas = (wx: number, wy: number) => {
      const s = worldToScreen(wx, wy);
      return { x: x0 + (s.x / ow.step + ow.originX) * fit, y: y0 + (s.y / ow.step + ow.originY) * fit };
    };
    return { ctx, lay, toCanvas };
  }

  /** The island on a canvas, with its names, and something drawn under them and something over. */
  drawWith(c: HTMLCanvasElement, v: MapView, under: MapLayer, over: MapLayer): void {
    const land = this.drawLand(c, v);
    if (!land) return;
    under(land.ctx, land.toCanvas, this.g.dpr);
    this.drawNames(land.ctx, v.zoom, land.toCanvas);
    over(land.ctx, land.toCanvas, this.g.dpr);
  }

  /** The book's map: the island, where the player is (indoors, at the way out), where quests
   *  lead, a place asked for (mapFocus), and where a click would take the player. */
  drawMap(): void {
    const c = this.g.book.mapCanvas;
    const land = this.drawLand(c, this.mapView);
    if (!land) return;
    const { ctx, lay, toCanvas } = land;
    const mouse = this.g.book.mapMouse;
    // Where a click would take you.
    const hover = mouse && this.canTravel ? this.overworldPick(c, mouse.x, mouse.y) : null;
    if (hover) {
      const { x: hx, y: hy } = toCanvas(hover.world.x, hover.world.y);
      ctx.strokeStyle = "#f3ead0";
      ctx.lineWidth = 2 * this.g.dpr;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 8 * this.g.dpr, 4 * this.g.dpr, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    this.drawOutings(ctx, lay, mouse ? mouse.x * this.g.dpr : -1e9, mouse ? mouse.y * this.g.dpr : -1e9);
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
    this.drawNames(ctx, this.mapView.zoom, toCanvas);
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

  /** The names: the more zoomed in, the more of them (mapNames), most wanted first, and none drawn
   *  over another. A river's name runs along it, just above the water. */
  private drawNames(ctx: CanvasRenderingContext2D, zoom: number, toCanvas: (wx: number, wy: number) => Vec2): void {
    const c = ctx.canvas;
    ctx.textAlign = "center";
    const d = this.g.dpr;
    const taken: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const STYLE: Record<MapName["kind"], [font: string, color: string]> = {
      town: [`bold ${15 * d}px serif`, "#f3ead0"], feature: [`italic ${13 * d}px serif`, "#cfd8c0"],
      water: [`italic ${12 * d}px serif`, "#a8cdea"], country: [`italic ${11 * d}px serif`, "#e0d4b0"],
      house: [`${10 * d}px serif`, "#f0e2b8"],
    };
    for (const l of this.mapNames()) {
      if (zoom < l.from) continue;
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
  }

  /** The company's people who are out, where they are now: a round blue badge for those together, with their names and
   *  what they are doing when the pointer is near. */
  private drawOutings(ctx: CanvasRenderingContext2D, lay: Layout, mx: number, my: number): void {
    const { world, people, ledger } = this.g;
    const ow = world.index.overworld;
    const d = this.g.dpr;
    const near: string[] = [];
    let by = { x: 0, y: 0 };
    for (const c of Object.values(people.company.outings)) {
      const at = this.g.live.spot(c);
      if (!at) continue;
      const [ox, oy] = world.index.maps[at.map].origin;
      const s = worldToScreen(ox + at.at[0], oy + at.at[1]);
      const x = lay.x0 + (s.x / ow.step + ow.originX) * lay.fit;
      const y = lay.y0 + (s.y / ow.step + ow.originY) * lay.fit;
      ctx.lineWidth = 2 * d;
      ctx.strokeStyle = "#1a1208";
      ctx.fillStyle = c.fight ? "#d8573f" : "#6fa8dc";
      ctx.beginPath();
      ctx.arc(x, y, 6 * d, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // A head and shoulders in it.
      ctx.fillStyle = "#fff6dc";
      ctx.beginPath();
      ctx.arc(x, y - 1.6 * d, 1.8 * d, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y + 3.6 * d, 3 * d, Math.PI, Math.PI * 2);
      ctx.fill();
      if (Math.hypot(mx - x, my - y) >= 12 * d) continue;
      if (!near.length) by = { x, y };
      near.push(`${names(c.out)}: ${ledger.status(c, people.clock).text}`);
    }
    if (!near.length) return;
    ctx.font = `bold ${12 * d}px monospace`;
    ctx.textAlign = "center";
    near.forEach((t, i) => this.g.outlinedText(t, by.x, by.y - 14 * d - (near.length - 1 - i) * 15 * d, "#bfe0ff", ctx));
  }

  /** Where the quests under way want the player next (questmarks.ts): a gold mark at each,
   *  with what is wanted there and the quest's name when the pointer is near. */
  private drawQuestMarks(ctx: CanvasRenderingContext2D, lay: Layout, mx: number, my: number): void {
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
