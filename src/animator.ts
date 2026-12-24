// Plays a character's animations, driven by the state machine that ships in
// each sprite sheet's JSON. Gameplay code sends events ("walk", "attack",
// "hurt"…); the sheet decides which state that leads to. One-shot states
// advance to their `next` state when they finish.

import { type AnimationDef, type SpriteSheet, type StateDef, drawFrames } from "./assets";
import type { Facing } from "./iso";

export class Animator {
  state: string;
  facing: Facing = "se";
  /** Seconds since the current state started. */
  time = 0;
  frame = 0;
  /** Frame index at the start of the last update, for detecting crossings. */
  private prevFrame = -1;
  /** True once a non-looping state has played its last frame. */
  finished = false;
  /** Frames played so far in this state, as a fraction: it advances at each update's own
   *  rate, so a change of rate (slower in water) never makes the frame jump. */
  private phase = 0;
  /** How fast the ground lets a body move here, as a share of normal (wading, mud, roads).
   *  Locomotion states play at this share too, so feet stay planted as the body slows. */
  groundRate = 1;
  /** Gear sheets drawn over the sheet, in order, with the same frame (the player's worn
   *  gear; see SheetMeta.layers). */
  layers: SpriteSheet[] = [];
  /** Its first gear sheets (hair among them) are still loading: it is not drawn until they are in, or it
   *  would be seen bald and bare for a moment. */
  undressed = false;
  /** States played in place of others: with an axe, "swing" plays "chop" (data/weapons.ts, WEAPONS).
   *  Whatever leads to a state, an event, `next`, or set(), leads to its alias. */
  alias: Record<string, string> = {};

  constructor(
    /** Swapped for a recoloured copy when the player's gear changes (same frames). */
    public sheet: SpriteSheet,
    /** Per-state playback speed multipliers (gameplay tuning). */
    private readonly speed: Record<string, number> = {},
  ) {
    this.state = sheet.meta.state_machine.initial;
  }

  get def(): StateDef {
    return this.sheet.meta.state_machine.states[this.state];
  }

  get anim(): AnimationDef {
    return this.animFor(this.state);
  }

  private animFor(state: string): AnimationDef {
    const a = this.sheet.meta.animations[`${state}_${this.facing}`];
    if (!a) throw new Error(`Missing animation ${state}_${this.facing}`);
    return a;
  }

  /** Seconds from the start of `state` until `frame` shows (after speed tuning and ground). */
  timeTo(frame: number, state = this.state): number {
    return frame / (this.animFor(state).fps * this.playbackRate(state));
  }

  hasState(state: string): boolean {
    return state in this.sheet.meta.state_machine.states;
  }

  /** Can this event be handled from the current state? */
  accepts(event: string): boolean {
    return event in this.def.on;
  }

  /** In this state, or the state played in its place. */
  is(state: string): boolean {
    return this.state === (this.alias[state] ?? state);
  }

  /** Sends an event through the state machine. Returns true if it changed state. */
  send(event: string): boolean {
    const on = this.def.on[event];
    if (!on) return false;
    const target = this.alias[on] ?? on;
    if (target !== this.state) this.set(target);
    return true;
  }

  /** Jumps straight to a state, bypassing the transition table. */
  set(state: string): void {
    this.state = this.alias[state] ?? state;
    this.time = 0;
    this.phase = 0;
    this.frame = 0;
    this.prevFrame = -1;
    this.finished = false;
  }

  /** Jumps to a state just short of `frame`, so the next update reaches it (`reached`). */
  setAt(state: string, frame: number): void {
    this.set(state);
    this.phase = frame;
    this.time = this.timeTo(frame);
    this.frame = Math.max(0, frame - 1);
  }

  /** Further per-state multipliers that change in play (a weapon skill quickens the attack). */
  boost: Record<string, number> = {};

  playbackRate(state = this.state): number {
    const tuned = (this.speed[state] ?? 1) * (this.boost[state] ?? 1);
    return state in this.sheet.meta.move_speed_world_units_per_s ? tuned * this.groundRate : tuned;
  }

  /** Duration of the current state's animation in seconds (after speed tuning and ground). */
  duration(state = this.state): number {
    const a = this.animFor(state);
    return a.frames.length / (a.fps * this.playbackRate(state));
  }

  update(dt: number): void {
    this.prevFrame = this.frame;
    if (this.finished) return;
    this.time += dt;
    const a = this.anim;
    this.phase += dt * a.fps * this.playbackRate();
    const f = Math.floor(this.phase);
    if (this.def.loop || a.loop) {
      this.frame = f % a.frames.length;
    } else if (f >= a.frames.length) {
      this.frame = a.frames.length - 1;
      const next = this.def.next;
      if (next) this.set(next);
      else this.finished = true;
    } else {
      this.frame = f;
    }
  }

  /** True on the update in which `frame` was first reached in this state. */
  reached(frame: number): boolean {
    return this.frame >= frame && this.prevFrame < frame;
  }

  /** Where the frame showing lies about the anchor (the feet), sprite pixels, y down: a flying
   *  creature's is well above it. */
  picture(): { left: number; top: number; right: number; bottom: number } {
    const f = this.anim.frames[Math.min(this.frame, this.anim.frames.length - 1)];
    const [ax, ay] = this.sheet.meta.anchor;
    const left = (f.ox ?? 0) - ax;
    const top = (f.oy ?? 0) - ay;
    return { left, top, right: left + f.w, bottom: top + f.h };
  }

  /** How far above the feet the picture's middle is, sprite pixels: in a loop, its average (steady
   *  while wings beat). */
  middle(): number {
    const a = this.anim;
    const frames = a.loop ? a.frames : [a.frames[Math.min(this.frame, a.frames.length - 1)]];
    const sum = frames.reduce((n, f) => n + (f.oy ?? 0) + f.h / 2, 0);
    return this.sheet.meta.anchor[1] - sum / frames.length;
  }

  /** How far above the feet the clip's frames reach at most, sprite pixels (steady while wings
   *  beat). */
  reachUp(): number {
    return this.sheet.meta.anchor[1] - Math.min(...this.anim.frames.map((f) => f.oy ?? 0));
  }

  draw(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    scale: number,
  ): void {
    const key = `${this.state}_${this.facing}`;
    if (this.undressed) return;
    drawFrames(ctx, this.layers.length ? [this.sheet, ...this.layers] : [this.sheet], key, this.frame, sx, sy, scale);
  }
}
