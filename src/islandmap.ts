// The map of the island (the overworld image the compiler paints): zoom and pan, and names. The book
// shows it with quest marks, and travel by clicking a place; the desk with a schedule's route
// (company/planpages.ts). Game holds it as `islandMap`.

import { HALF_H, HALF_W, screenToWorld, worldToScreen, type Vec2 } from "./iso";
import { names } from "./company/ledger";
import { CELL, SIGHT, type Explored } from "./explored";
import { questMarks, type QuestMark } from "./questmarks";
import type { Game } from "./game";
import type { Pin } from "./journal";

/** How far the book's map zooms in, from the whole island. */
const MAP_ZOOM_MAX = 8;
/** Metres a pixel of the fog's mask (IslandMap.fogMask) covers. */
const FOG_STEP = 2;
/** How far the fog's soft edge reaches past an explored cell's middle, in metres: it is clear
 *  out to a third of that, and fades to black over the rest. */
const FOG_FADE = 20;
/** How far past the ground explored the map may be looked at, in metres (the fog's fade). */
const VIEW_MARGIN = SIGHT;
/** Room round a quest mark or a place asked for, in the island picture's pixels, that the map may
 *  be looked at even in the dark, so the mark is not at the very edge. */
const MARK_ROOM = 120;
/** How tall a pin stands on the map, in CSS pixels. */
const PIN_TALL = 15;

/** A rectangle of the island picture, in its pixels. */
interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The fog's mask: a canvas of the world (FOG_STEP metres a pixel, from world point wx0, wy0),
 *  black where not explored; `painted`: how much of the explored log is cleared on it. */
interface Fog {
  canvas: HTMLCanvasElement;
  explored: Explored;
  painted: number;
  wx0: number;
  wy0: number;
}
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
  /** A right click. */
  mark?(x: number, y: number): void;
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
  c.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    to.mark?.(e.offsetX, e.offsetY);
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
  /** The quest marks the book's map shows (drawMap), kept for how far it may be looked about. */
  private marks: QuestMark[] = [];
  private fog: Fog | null = null;
  /** The explored ground's bounds on the island picture, for the explored log at a length. */
  private exploredBox: { explored: Explored; length: number; box: Bounds | null } | null = null;

  /** A world point (metres) on the island picture, in its pixels. */
  private toImage(x: number, y: number): Vec2 {
    const ow = this.g.world.index.overworld;
    const s = worldToScreen(x, y);
    return { x: s.x / ow.step + ow.originX, y: s.y / ow.step + ow.originY };
  }

  /** Whether a world point has been explored, so the map shows it. */
  known(x: number, y: number): boolean {
    return this.g.people.journal.explored.has(x, y);
  }

  /** Shows outdoor maps on the island map, as if explored (a map read, data/charts.ts, or drawn by someone in
   *  talk). False if all of them were known. */
  unveil(ids: string[]): boolean {
    const j = this.g.people.journal;
    if (this.unveiled(ids)) return false;
    for (const id of ids) {
      const m = this.g.world.index.maps[id];
      if (!m) continue;
      if (!j.explored.seenSquare(m.origin[0], m.origin[1], m.size, "any") && !j.charted.includes(id)) j.charted.push(id);
      j.explored.seeSquare(m.origin[0], m.origin[1], m.size);
    }
    this.g.people.save();
    return true;
  }

  unveiled(ids: string[]): boolean {
    return ids.every((id) => {
      const m = this.g.world.index.maps[id];
      return !m || this.g.people.journal.explored.seenSquare(m.origin[0], m.origin[1], m.size, "all");
    });
  }

  /** The player's pin at a point of the book's map (CSS pixels), or a new one for there, not yet put in; null off
   *  the picture. */
  pinAt(cssX: number, cssY: number): Pin | null {
    const lay = this.overworldLayout(this.g.book.mapCanvas, this.mapView);
    if (!lay || !this.overworld) return null;
    const [px, py] = [cssX * this.g.dpr, cssY * this.g.dpr];
    const old = this.pinNear(lay, px, py);
    if (old) return old;
    const [ix, iy] = [(px - lay.x0) / lay.fit, (py - lay.y0) / lay.fit];
    if (ix < 0 || iy < 0 || ix > this.overworld.width || iy > this.overworld.height) return null;
    const ow = this.g.world.index.overworld;
    const w = screenToWorld((ix - ow.originX) * ow.step, (iy - ow.originY) * ow.step);
    return { x: Math.round(w.x * 10) / 10, y: Math.round(w.y * 10) / 10, name: "" };
  }

  /** Puts a pin in the map under a name, or renames it; null takes it out. */
  setPin(pin: Pin, name: string | null): void {
    const j = this.g.people.journal;
    if (name === null) j.pins = j.pins.filter((p) => p !== pin);
    else {
      pin.name = name;
      if (!j.pins.includes(pin)) j.pins.push(pin);
    }
    this.g.people.save();
  }

  /** The pin whose head or foot is under a point of the canvas. */
  private pinNear(lay: Layout, px: number, py: number): Pin | null {
    const d = this.g.dpr;
    let best: Pin | null = null;
    let least = 11 * d;
    for (const p of this.g.people.journal.pins) {
      const s = this.toImage(p.x, p.y);
      const [x, y] = [lay.x0 + s.x * lay.fit, lay.y0 + s.y * lay.fit];
      const off = Math.min(Math.hypot(px - x, py - y), Math.hypot(px - x, py - (y - PIN_TALL * d)));
      if (off >= least) continue;
      least = off;
      best = p;
    }
    return best;
  }

  /** The player's pins, with their names. */
  private drawPins(ctx: CanvasRenderingContext2D, lay: Layout, mouse: Vec2 | null): void {
    const d = this.g.dpr;
    const lit = mouse && this.pinNear(lay, mouse.x * d, mouse.y * d);
    ctx.textAlign = "center";
    for (const p of this.g.people.journal.pins) {
      const s = this.toImage(p.x, p.y);
      const [x, y] = [lay.x0 + s.x * lay.fit, lay.y0 + s.y * lay.fit];
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(x, y, 3.5 * d, 1.8 * d, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e8e0d0";
      ctx.lineWidth = 2 * d;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - PIN_TALL * d);
      ctx.stroke();
      ctx.fillStyle = p === lit ? "#ff8a6a" : "#d8452f";
      ctx.strokeStyle = "#1a1208";
      ctx.lineWidth = 1.5 * d;
      ctx.beginPath();
      ctx.arc(x, y - PIN_TALL * d, 5 * d, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!p.name) continue;
      ctx.font = `bold ${12 * d}px serif`;
      this.g.outlinedText(p.name, x, y - (PIN_TALL + 9) * d, p === lit ? "#fff0e0" : "#ffc9b8", ctx);
    }
  }

  /** What part of the island picture a view may show: the ground explored, with the fade round
   *  it, and on the book's map the quest marks, the player's pins and a place asked for (in the dark or not). */
  private viewBounds(v: MapView): Bounds | null {
    // In development the book's map may be looked at anywhere, to travel into the dark (overworldPick).
    if (import.meta.env.DEV && v === this.mapView && this.overworld) return { x0: 0, y0: 0, x1: this.overworld.width, y1: this.overworld.height };
    const ex = this.g.people.journal.explored;
    if (this.exploredBox?.explored !== ex || this.exploredBox.length !== ex.log.length) {
      let box: Bounds | null = null;
      for (let i = 0; i < ex.log.length; i += 2) box = grow(box, this.toImage((ex.log[i] + 0.5) * CELL, (ex.log[i + 1] + 0.5) * CELL));
      if (box) {
        const ow = this.g.world.index.overworld;
        const [px, py] = [(VIEW_MARGIN * 2 * HALF_W) / ow.step, (VIEW_MARGIN * 2 * HALF_H) / ow.step];
        box = { x0: box.x0 - px, y0: box.y0 - py, x1: box.x1 + px, y1: box.y1 + py };
      }
      this.exploredBox = { explored: ex, length: ex.log.length, box };
    }
    let box = this.exploredBox.box;
    if (v === this.mapView) {
      for (const m of this.marks) box = grow(box, this.toImage(m.x, m.y), MARK_ROOM);
      for (const p of this.g.people.journal.pins) box = grow(box, this.toImage(p.x, p.y), MARK_ROOM);
      if (this.mapFocus) box = grow(box, this.toImage(this.mapFocus.at[0], this.mapFocus.at[1]), MARK_ROOM);
    }
    return box;
  }

  /** How a view fits on a canvas: the scale that shows the whole island picture (zoom 1), the
   *  part it may show, and the least zoom (that part filling the canvas). */
  private limits(c: HTMLCanvasElement, v: MapView): { whole: number; box: Bounds; least: number } | null {
    const img = this.overworld;
    if (!img) return null;
    const whole = Math.min((c.width * 0.97) / img.width, (c.height * 0.97) / img.height);
    const found = this.viewBounds(v);
    const box = found
      ? { x0: Math.max(0, found.x0), y0: Math.max(0, found.y0), x1: Math.min(img.width, found.x1), y1: Math.min(img.height, found.y1) }
      : { x0: img.width / 2, y0: img.height / 2, x1: img.width / 2, y1: img.height / 2 };
    const fits = Math.min((c.width * 0.97) / Math.max(1, box.x1 - box.x0), (c.height * 0.97) / Math.max(1, box.y1 - box.y0));
    return { whole, box, least: Math.max(1, Math.min(MAP_ZOOM_MAX, fits / whole)) };
  }

  /** Where the overworld image is drawn on a canvas, for a view of it: zoomed out no further, and
   *  moved no further, than the ground explored allows (viewBounds). */
  private overworldLayout(c: HTMLCanvasElement, v: MapView): Layout | null {
    const lim = this.limits(c, v);
    if (!lim) return null;
    const { box } = lim;
    v.zoom = Math.max(lim.least, Math.min(MAP_ZOOM_MAX, v.zoom));
    const fit = lim.whole * v.zoom;
    // The middle kept where what may be shown still fills the view (or centred, where it doesn't);
    // on the book's map it may always be the player, so the map can open on them (lookAtPlayer).
    const me = v === this.mapView ? this.playerAt() : null;
    const mine = me ? this.toImage(me.x, me.y) : null;
    const keep = (at: number, lo: number, hi: number, view: number, own?: number) => {
      const half = view / 2 / fit;
      let [a, b] = hi - lo <= 2 * half ? [(lo + hi) / 2, (lo + hi) / 2] : [lo + half, hi - half];
      if (own !== undefined) [a, b] = [Math.min(a, own), Math.max(b, own)];
      return Math.max(a, Math.min(b, at));
    };
    if (!v.cx && !v.cy) {
      v.cx = (box.x0 + box.x1) / 2;
      v.cy = (box.y0 + box.y1) / 2;
    }
    v.cx = keep(v.cx, box.x0, box.x1, c.width, mine?.x);
    v.cy = keep(v.cy, box.y0, box.y1, c.height, mine?.y);
    return { x0: c.width / 2 - v.cx * fit, y0: c.height / 2 - v.cy * fit, fit };
  }

  /** The fog's mask, brought up to date with the ground explored: each explored cell clears a
   *  soft round patch, so the edge of the dark is smooth and fades in. */
  private fogMask(): Fog | null {
    const img = this.overworld;
    if (!img) return null;
    const ex = this.g.people.journal.explored;
    let f = this.fog;
    if (!f || f.explored !== ex) {
      // The world square that holds the whole island picture.
      const ow = this.g.world.index.overworld;
      const corners = [[0, 0], [img.width, 0], [0, img.height], [img.width, img.height]]
        .map(([ix, iy]) => screenToWorld((ix - ow.originX) * ow.step, (iy - ow.originY) * ow.step));
      const [wx0, wx1] = [Math.min(...corners.map((p) => p.x)) - FOG_FADE, Math.max(...corners.map((p) => p.x)) + FOG_FADE];
      const [wy0, wy1] = [Math.min(...corners.map((p) => p.y)) - FOG_FADE, Math.max(...corners.map((p) => p.y)) + FOG_FADE];
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil((wx1 - wx0) / FOG_STEP);
      canvas.height = Math.ceil((wy1 - wy0) / FOG_STEP);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      f = this.fog = { canvas, explored: ex, painted: 0, wx0, wy0 };
    }
    if (f.painted < ex.log.length) {
      const ctx = f.canvas.getContext("2d")!;
      const dot = fogDot();
      const r = dot.width / 2;
      ctx.globalCompositeOperation = "destination-out";
      for (let i = f.painted; i < ex.log.length; i += 2) {
        const x = ((ex.log[i] + 0.5) * CELL - f.wx0) / FOG_STEP;
        const y = ((ex.log[i + 1] + 0.5) * CELL - f.wy0) / FOG_STEP;
        ctx.drawImage(dot, x - r, y - r);
      }
      ctx.globalCompositeOperation = "source-over";
      f.painted = ex.log.length;
    }
    return f;
  }

  /** The dark over what is not explored, on a pen set to draw in the island picture's pixels. */
  drawFog(ctx: CanvasRenderingContext2D): void {
    const f = this.fogMask();
    if (!f) return;
    const ow = this.g.world.index.overworld;
    const [a, b] = [(FOG_STEP * HALF_W) / ow.step, (FOG_STEP * HALF_H) / ow.step];
    ctx.save();
    // A pixel of the mask is FOG_STEP metres of the world, laid on the picture as the iso view lays it.
    ctx.transform(a, b, -a, b, ((f.wx0 - f.wy0) * HALF_W) / ow.step + ow.originX, ((f.wx0 + f.wy0) * HALF_H) / ow.step + ow.originY);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(f.canvas, 0, 0);
    ctx.restore();
  }

  /** Zooms a map (the book's, unless another is given) by a factor, keeping the island point under
   *  the pointer (CSS pixels on its canvas; null: the middle) where it is. */
  mapZoom(by: number, at: { x: number; y: number } | null, c = this.g.book.mapCanvas, v = this.mapView): void {
    const before = this.overworldLayout(c, v);
    const lim = this.limits(c, v);
    if (!before || !lim) return;
    const zoom = Math.max(lim.least, Math.min(MAP_ZOOM_MAX, v.zoom * by));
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

  /** Where the player is on the island, in world metres: indoors, at the way they came in. */
  playerAt(): Vec2 | null {
    const here = this.g.world.index.maps[this.g.region.data.id];
    return here && !this.g.region.data.interior ? this.g.player?.pos ?? null : this.g.outside;
  }

  /** The book's map looking at the player, as zoomed as it was. */
  lookAtPlayer(): void {
    const at = this.playerAt();
    if (at) this.mapLookAt([at.x, at.y], this.mapView.zoom);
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
    const w = screenToWorld(sx, sy);
    // (In development, a place in the dark too: travel goes anywhere.)
    return (import.meta.env.DEV && v === this.mapView) || this.known(w.x, w.y) ? this.placeAt(w) : null;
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
    // Black all round, the island over it, and the dark over what is not explored.
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, x0, y0, img.width * fit, img.height * fit);
    ctx.setTransform(fit, 0, 0, fit, x0, y0);
    this.drawFog(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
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
    const origins = Object.fromEntries(Object.entries(this.g.world.index.maps).map(([id, m]) => [id, m.origin])) as Record<string, [number, number]>;
    this.marks = questMarks(this.g.people, this.g.hero, this.g.world.index.places ?? {}, origins, (id) => this.g.party.has(id));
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
    this.drawPins(ctx, lay, mouse);
    // The player, at their world position (indoors, at the way they came in): drawn over the
    // names, so a town's name never hides them, with a dark ring to stand out from the land.
    const at = this.playerAt();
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
      this.g.outlinedText(this.unvisited(hover) ? `You have never been to ${hover.name}` : `${this.g.travelWand ? "Go" : "Travel"} to ${hover.name}`, mouse.x * this.g.dpr + 14 * this.g.dpr, mouse.y * this.g.dpr + 4 * this.g.dpr, "#ffe7a0", ctx);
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
      if (zoom < l.from || !this.known(l.at[0], l.at[1])) continue;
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

  /** Where the quests under way want the player next (questmarks.ts, found by drawMap): a gold
   *  mark at each, explored or not, with what is wanted there and the quest's name when the
   *  pointer is near. */
  private drawQuestMarks(ctx: CanvasRenderingContext2D, lay: Layout, mx: number, my: number): void {
    const ow = this.g.world.index.overworld;
    const marks = this.marks;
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

  /** Known only from a map, which a wand of travel does not go by (in development, travel goes anywhere). */
  private unvisited(to: MapPick): boolean {
    return !!this.g.travelWand && this.g.people.journal.charted.includes(to.map);
  }

  /** A click on the book's map: travel to the place under it (in development, or by a wand of
   *  travel, which spends a charge). */
  mapClick(cssX: number, cssY: number): void {
    if (this.g.transition || !this.g.player?.alive || !this.canTravel) return;
    const to = this.overworldPick(this.g.book.mapCanvas, cssX, cssY);
    if (!to) return;
    if (this.unvisited(to)) {
      this.g.note({ text: `The wand only goes where you have been, and you have never been to ${to.name}` });
      return;
    }
    const wand = this.g.travelWand;
    if (wand && !this.g.hero.spendTravel(wand)) return;
    this.g.closeBook();
    this.g.mouseHeld = false;
    this.g.changeMap(to.map, to.at);
  }
}

/** A rectangle grown to hold a point, and `pad` around it. */
function grow(box: Bounds | null, p: Vec2, pad = 0): Bounds {
  const [x0, y0, x1, y1] = [p.x - pad, p.y - pad, p.x + pad, p.y + pad];
  return box ? { x0: Math.min(box.x0, x0), y0: Math.min(box.y0, y0), x1: Math.max(box.x1, x1), y1: Math.max(box.y1, y1) } : { x0, y0, x1, y1 };
}

let dotCanvas: HTMLCanvasElement | null = null;
/** The patch an explored cell clears from the fog (FOG_FADE metres round, in mask pixels): clear
 *  in the middle, fading out smoothly to its rim. */
function fogDot(): HTMLCanvasElement {
  if (dotCanvas) return dotCanvas;
  const r = Math.ceil(FOG_FADE / FOG_STEP);
  const c = document.createElement("canvas");
  c.width = c.height = 2 * r;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    // Fully clear to a third of the way out, then an ease to nothing at the rim.
    const k = t <= 1 / 3 ? 1 : 1 - (t - 1 / 3) / (2 / 3);
    g.addColorStop(t, `rgba(0,0,0,${(k * k * (3 - 2 * k)).toFixed(3)})`);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2 * r, 2 * r);
  return (dotCanvas = c);
}
