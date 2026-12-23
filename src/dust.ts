// Chips and dust: small square specks thrown up where a pick strikes stone or the ground slides.
// Only to look at: nothing here is saved, or touches anyone.

import type { Vec2 } from "./iso";

interface Speck {
  x: number;
  y: number;
  /** Height, and speeds, metres and metres a second. */
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  life: number;
  colour: string;
  size: number;
  /** Dust hangs and spreads; chips fall. */
  soft: boolean;
}

const GRAVITY = 9;
const MOST = 400;

export class Dust {
  private specks: Speck[] = [];

  /** Chips off a rock at `at`, thrown toward `to` (whoever strikes it). */
  chips(at: Vec2, to: Vec2, colours: string[]): void {
    const d = Math.hypot(to.x - at.x, to.y - at.y) || 1;
    const ux = (to.x - at.x) / d;
    const uy = (to.y - at.y) / d;
    for (let i = 0; i < 9; i++) {
      const side = (Math.random() - 0.5) * 2.4;
      const out = 0.6 + Math.random() * 1.6;
      this.add({
        x: at.x + ux * 0.5, y: at.y + uy * 0.5, z: 0.45 + Math.random() * 0.25, vx: ux * out - uy * side, vy: uy * out + ux * side,
        vz: 1 + Math.random() * 2, t: 0, life: 0.45 + Math.random() * 0.3, colour: colours[i % colours.length], size: Math.random() < 0.3 ? 2 : 1, soft: false,
      });
    }
    this.cloud(at, colours, 3, 0.35);
  }

  /** A cloud of dust over the ground round a point. */
  cloud(at: Vec2, colours: string[], count = 14, spread = 0.8): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * spread;
      this.add({
        x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r, z: Math.random() * 0.7, vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5,
        vz: 0.25 + Math.random() * 0.5, t: 0, life: 0.7 + Math.random() * 0.9, colour: colours[i % colours.length], size: 3 + Math.random() * 3, soft: true,
      });
    }
  }

  private add(s: Speck): void {
    if (this.specks.length < MOST) this.specks.push(s);
  }

  update(dt: number): void {
    if (!this.specks.length) return;
    for (const s of this.specks) {
      s.t += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z = Math.max(0, s.z + s.vz * dt);
      if (!s.soft) s.vz -= GRAVITY * dt;
      if (!s.soft && s.z === 0) s.vx = s.vy = 0;
    }
    this.specks = this.specks.filter((s) => s.t < s.life);
  }

  /** `place`: a ground point on the canvas; `up`: canvas pixels to a metre of height; `s`: zoom. */
  draw(ctx: CanvasRenderingContext2D, place: (x: number, y: number) => Vec2, up: number, s: number): void {
    for (const p of this.specks) {
      const at = place(p.x, p.y);
      const left = 1 - p.t / p.life;
      ctx.globalAlpha = p.soft ? 0.4 * left : Math.min(1, left * 2);
      ctx.fillStyle = p.colour;
      const w = Math.max(1, Math.round(p.size * (p.soft ? 1.6 - 0.6 * left : 1) * s));
      ctx.fillRect(Math.round(at.x - w / 2), Math.round(at.y - p.z * up - w / 2), w, w);
    }
    ctx.globalAlpha = 1;
  }
}
