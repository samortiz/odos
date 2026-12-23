/**
 * Time of day: the clock, the light it gives, and the light map drawn over the world.
 *
 * The clock counts game hours from midnight before day 1 (`People.clock`, saved with what
 * people remember). A whole day takes DAY_SECONDS of play; it stops while the game is
 * paused (menu, almanac, map, loading).
 *
 * Night is not drawn with night art. The world is drawn as by day, then multiplied by a
 * light map: the sky's colour (ambient) everywhere, with warm pools added where something
 * gives light (a hearth, a lit doorway). Multiplying by the sky darkens and tints every
 * sprite alike; the pools show the sprites' own colours again near a light.
 */

import { WEEKDAYS } from "./data/calendar";

/** Seconds of play in one day (24 game hours): 25 s an hour. */
export const DAY_SECONDS = 600;
/** The hour a new game starts at. */
export const START_HOUR = 8;
/** A bed can be slept in from this hour until WAKE_HOUR, and sleep lasts until WAKE_HOUR. */
export const BED_HOUR = 19;
export const WAKE_HOUR = 6;

export type Rgb = [number, number, number];

/** The sky through the day: hour, and the colour the world is multiplied by. Full day is
 *  white (no change); night is a moonlit blue, dark but still readable. */
const SKY: [hour: number, rgb: Rgb][] = [
  [0, [78, 92, 148]],
  [4.5, [78, 92, 148]],
  [5.5, [150, 130, 165]],   // first light, violet
  [6.5, [240, 180, 160]],   // dawn, rose
  [7.5, [255, 255, 255]],
  [17, [255, 255, 255]],
  [18.5, [255, 214, 165]],  // late afternoon, golden
  [19.5, [236, 172, 140]],  // sunset
  [20.5, [130, 110, 158]],  // dusk
  [21.5, [78, 92, 148]],
  [24, [78, 92, 148]],
];

/** Indoors the sky shows only through the door and the shutters: by day a room is as it is
 *  drawn, by night it falls to this, and the hearth lights the rest. */
const INDOOR_NIGHT: Rgb = [110, 96, 104];

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** The hour of the day, 0 to 24, at a clock reading. */
export function hourOf(clock: number): number {
  return ((clock % 24) + 24) % 24;
}

/** The parts of the day, as fishers and foragers speak of them: dawn [5, 8), day [8, 18),
 *  dusk [18, 21), night [21, 5). */
export type DayPart = "dawn" | "day" | "dusk" | "night";
export const DAY_PARTS: DayPart[] = ["dawn", "day", "dusk", "night"];
export function dayPart(hour: number): DayPart {
  return hour >= 5 && hour < 8 ? "dawn" : hour >= 8 && hour < 18 ? "day" : hour >= 18 && hour < 21 ? "dusk" : "night";
}

/** The day number (from 1) at a clock reading. */
export function dayOf(clock: number): number {
  return Math.floor(clock / 24) + 1;
}

/** The day of the week at a clock reading (data/calendar.ts): day 1 is the first. */
export function weekdayOf(clock: number): { name: string; short: string } {
  const n = WEEKDAYS.length;
  return WEEKDAYS[(((dayOf(clock) - 1) % n) + n) % n];
}

/** "Tuesday, day 3": the weekday and the day number. */
export function dateText(clock: number): string {
  return `${weekdayOf(clock).name}, day ${dayOf(clock)}`;
}

/** The sky's colour at an hour. */
export function sky(hour: number): Rgb {
  for (let i = 1; i < SKY.length; i++) {
    const [h1, c1] = SKY[i];
    if (hour > h1) continue;
    const [h0, c0] = SKY[i - 1];
    // Eased, so the light settles into day and night rather than turning at a corner.
    const t = (hour - h0) / (h1 - h0);
    return mix(c0, c1, t * t * (3 - 2 * t));
  }
  return SKY[0][1];
}

/** How dark it is: 0 in full day, 1 at full night. */
export function darkness(hour: number): number {
  const c = sky(hour);
  const lum = (c[0] + c[1] + c[2]) / 3;
  const night = (SKY[0][1][0] + SKY[0][1][1] + SKY[0][1][2]) / 3;
  return Math.max(0, Math.min(1, (255 - lum) / (255 - night)));
}

/** The light everything is multiplied by, outdoors or in. */
export function ambient(hour: number, interior: boolean): Rgb {
  if (!interior) return sky(hour);
  return mix([255, 255, 255], INDOOR_NIGHT, darkness(hour));
}

/** Whether a bed can be slept in at this hour. */
export function bedtime(hour: number): boolean {
  return hour >= BED_HOUR || hour < WAKE_HOUR;
}

/** The clock reading on waking: WAKE_HOUR of the next morning (or this one, before dawn). */
export function wakeClock(clock: number): number {
  const day = Math.floor(clock / 24);
  const today = day * 24 + WAKE_HOUR;
  return clock < today ? today : today + 24;
}

/** "21:45", minutes to the quarter hour (they would race otherwise: a game minute is under
 *  half a second). */
export function timeText(clock: number): string {
  const quarters = Math.floor(hourOf(clock) * 4);
  const hh = Math.floor(quarters / 4);
  const mm = (quarters % 4) * 15;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** "Tuesday, day 3 · 21:45": the whole date and time. */
export function clockText(clock: number): string {
  return `${dateText(clock)} · ${timeText(clock)}`;
}

/** A stretch of game time in a few words: "40 min", "3 h", "3 h 20 min". */
export function hoursText(hours: number): string {
  const min = Math.max(1, Math.ceil(hours * 60 - 1e-6));
  const [h, m] = [Math.floor(min / 60), min % 60];
  return [...(h ? [`${h} h`] : []), ...(m ? [`${m} min`] : [])].join(" ");
}

/** "Tue · 21:45": short, for the HUD. */
export function hudClockText(clock: number): string {
  return `${weekdayOf(clock).short} · ${timeText(clock)}`;
}

/** A light in the world, on the canvas: centre, radius in canvas pixels, colour and
 *  strength (0 to 1). */
export interface Light {
  x: number;
  y: number;
  radius: number;
  rgb: Rgb;
  strength: number;
}

/**
 * The light map: an offscreen canvas the size of the view, filled with the ambient colour,
 * lights added on top, then multiplied over the world. Skipped entirely in full daylight.
 */
export class Lighting {
  private readonly canvas = document.createElement("canvas");
  private readonly ctx = this.canvas.getContext("2d")!;

  draw(target: CanvasRenderingContext2D, ambientRgb: Rgb, lights: Light[]): void {
    const [r, g, b] = ambientRgb.map(Math.round);
    if (r >= 255 && g >= 255 && b >= 255) return;
    const W = target.canvas.width;
    const H = target.canvas.height;
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    const ctx = this.ctx;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, W, H);
    // Lights add to the ambient. Each pool is squashed to the ground's 2:1, but less so, as
    // the light falls on standing things (walls, people) as well as the floor.
    ctx.globalCompositeOperation = "lighter";
    for (const l of lights) {
      if (l.strength <= 0 || l.radius <= 0) continue;
      if (l.x + l.radius < 0 || l.x - l.radius > W || l.y + l.radius < 0 || l.y - l.radius > H) continue;
      const [lr, lg, lb] = l.rgb;
      const k = l.strength;
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, l.radius);
      grad.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${k})`);
      grad.addColorStop(0.45, `rgba(${lr}, ${lg}, ${lb}, ${k * 0.45})`);
      grad.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, 0)`);
      ctx.setTransform(1, 0, 0, 0.7, l.x, l.y);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, l.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    ctx.globalCompositeOperation = "source-over";

    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.globalAlpha = 1;
    target.globalCompositeOperation = "multiply";
    target.drawImage(this.canvas, 0, 0);
    target.restore();
  }
}
