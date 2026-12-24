// A character on the map: player or NPC. Controllers (keyboard/mouse or AI)
// only set *intent* — moveDir, wantRun, tryAttack() — and the character turns
// that into animation-state events, movement and attacks.

import { Animator } from "./animator";
import type { SpriteSheet } from "./assets";
import type { Ailment, AltAttack, AttackDef, CharacterDef, ChargeDef, MonsterSpell } from "./defs";
import { FACINGS, facingFor, facingVector, type Vec2 } from "./iso";

/** A bow's states while crouched (the explorer's sheet: crouch_bow, crouch_bow_walk,
 *  crouch_shoot): drawn, carried and loosed low, for hunting. In place of the bow's guard and
 *  shot (data/weapons.ts, WEAPONS.bow), and of the armed walk; drawing while crouched brings the bow
 *  straight up into the crouched guard. */
export const STALK: Record<string, string> = {
  guard: "crouch_bow", guard_bow: "crouch_bow", walk_armed: "crouch_bow_walk",
  swing: "crouch_shoot", shoot: "crouch_shoot", draw: "crouch_bow",
};

/** monster: hunts the player. neutral: animals and townsfolk, which only fight back when hurt. */
export type Faction = "player" | "monster" | "neutral";

/** Seconds a character takes to fade in when it appears. */
const FADE_IN = 0.4;
/** Seconds a body lies after death before it has faded away (the last three it fades). */
export const CORPSE_SECS = 150;

/** Animation states in which a bird is off the ground: no collisions, no blows reach it. */
const AIRBORNE = new Set(["take_off", "fly", "land"]);

/** What a character needs from the world while updating. */
/** Seconds blocked before a body stops its walk or run and stands. */
const STUCK_STAND = 0.15;

/**
 * A horse the character rides: the horse's own animation, drawn under a rider animation (the
 * rider sheet: the explorer seated), the two kept on the same frame. Mounted, walking and
 * running move at the horse's speeds, and the character cannot fight, crouch or draw.
 */
export interface Mount {
  horse: Animator;
  rider: Animator;
  /** Ground speed at a walk and at a gallop, m/s. */
  speed: { walk: number; run: number };
  /** The speed each horse clip's legs are drawn for at its normal rate, m/s. */
  stride: { walk: number; run: number };
  /** The horse's own playback tuning per clip (its def's animSpeed). */
  tune: { walk: number; run: number };
  /** Body radius while mounted, metres. */
  radius: number;
}

/** The rider sheet's state for each of the horse's. */
const RIDER_STATE: Record<string, string> = { idle: "ride", walk: "ride_walk", run: "ride_run" };
/** How far a steered body may drift to the side of the line it was asked to walk, metres. */
const STEER_DRIFT = 0.3;

/** Water deeper than this, metres, is swum by a swimmer rather than waded. */
const SWIM_DEPTH = 0.15;

/** How fast the run carried into a swing fades (per second) once it is no longer asked to
 *  move: from the explorer's armed run (about 4.5 m/s) it carries on about 0.75 m. */
const SWING_CARRY_FADE = 6;

/** A bite on the run (`runAt`): carried at this many times its running pace until the blow
 *  lands, then at its running pace to the clip's end. */
export const RUN_BITE_PACE = 1.5;

/** An ailment in force: seconds left, its power (defs.ts, Ailment), who gave it (for credit
 *  when it kills), and the time to its next tick (poison, bleed). */
export interface Affliction {
  seconds: number;
  power: number;
  from: Character | null;
  tick: number;
}

/** Slowing never takes more than this share of a body's speed. */
const MAX_SLOW = 0.9;
/** A filth fever takes this share of speed. */
const FEVER_SLOW = 0.15;
/** How fast a dodge roll throws the body aside, m/s (it slows quickly: about a metre). */
const DODGE_SPEED = 9;

/** What a character moves and fights in (the game). */
export interface Surroundings {
  moveBody(c: Character, dx: number, dy: number): void;
  /** Water depth at a point, metres (0 on land and on decks). */
  waterDepth(p: Vec2): number;
  /** Walking speed at a point as a share of normal (wading, mud, roads). */
  groundSpeed(p: Vec2): number;
  resolveAttack(attacker: Character): void;
  /** A tick of an ailment that hurts (poison, bleed): `damage` to `c`. */
  ailing(c: Character, ailment: Ailment, damage: number, from: Character | null): void;
  /** A charge ended against something solid: `c` is dazed. */
  dazed(c: Character): void;
}

/** A charge under way (defs.ts, ChargeDef). */
export interface Charging {
  def: ChargeDef;
  dir: Vec2;
  /** Metres it may still run. */
  left: number;
  /** Who it has already struck on this charge. */
  struck: Set<Character>;
}

/** How much stronger than its kind a creature is, for the level it lives at (wilds.ts, mightOn). */
export interface Might {
  level: number;
  hp: number;
  damage: number;
  xp: number;
}

export class Character {
  /** Stronger than its kind (deep in the sewers): its HP is raised already; the game multiplies its blows. */
  might?: Might;
  readonly anim: Animator;
  hp: number;
  /** Starts at the def's; the player's follows the character sheet (rpg.ts). */
  maxHp: number;
  /** How far others notice it while sneaking, as a share (the player's Stealth skill). */
  sneakScale = 1;
  /** How far others notice it at all, as a share (the player's potion of shadows). */
  veil = 1;
  /** No ground slows it (gear that lets the wearer stride through water and bog, gear.ts). */
  wades = false;
  alive = true;

  /** Desired movement direction (unit vector or zero), set by the controller. */
  moveDir: Vec2 = { x: 0, y: 0 };
  /** Move exactly along moveDir instead of steering along the facings (the last step onto a
   *  clicked point, where zigzagging would overshoot it). */
  precise = false;
  /** Steering: how far the body has drifted to the side of the wanted line, metres, and the
   *  facing it is moving along. */
  private drift = 0;
  private steerFrom: Vec2 = { x: 0, y: 0 };
  private steerAlong = -1;
  /** Seconds the body has been trying to move but getting nowhere (against a wall). While
   *  stuck it stands still instead of running on the spot; the game drops a stuck path. */
  stuckTime = 0;
  wantRun = true;
  /** Sneaking: crouched, slow and quiet (sheets with crouch states; the player presses C). */
  crouched = false;
  /** While stalking with a bow (STALK in place of its states): the weapon's own states. */
  private stalkFrom: Record<string, string> | null = null;
  /** Continuous aim direction used for the attack cone; the sprite shows the nearest diagonal. */
  aimDir: Vec2 = { x: 1, y: 0 };

  /** Knockback velocity (m/s), decays quickly. */
  private push: Vec2 = { x: 0, y: 0 };
  /** The share of its speed it carries into a swing (and the draw before it): kept up, the
   *  way it is asked to go, for as long as it is asked to move, so a swing never slows a run;
   *  else along the aim and fading (SWING_CARRY_FADE). 0 stops it dead. The game sets it for
   *  the player. */
  momentum = 0;
  /** Its own stride or slide last frame (m/s), without knockback. */
  private vel: Vec2 = { x: 0, y: 0 };
  /** The way and speed a swing carries it on (momentum), m/s. */
  private carry: Vec2 = { x: 0, y: 0 };
  /** The speed it keeps up through a swing while asked to move, m/s on open ground. */
  private onward = 0;
  private wasSwinging = false;
  private pendingAttack = false;
  /** Asked before an attack starts: false refuses it (the player's bow with no arrows). */
  mayAttack: (() => boolean) | null = null;
  /** Seconds until this character can be damaged again. */
  invuln = 0;
  /** Seconds until the next attack may start (AI pacing). */
  cooldown = 0;
  /** Seconds until a weapon that looses at once (AttackDef.atOnce) may loose again. */
  private reload = 0;
  /** Ailments in force (defs.ts, Ailment), each with its time left. */
  ailments: Partial<Record<Ailment, Affliction>> = {};
  /** Seconds since this character last dealt or took damage. */
  sinceCombat = 999;
  /** Seconds since death. */
  deadTime = 0;
  /** Seconds since this character appeared (it fades in). */
  age = 0;
  /** Out of sight in its den (ai.ts): not drawn, touched, or hit, though its brain runs on. */
  hidden = false;
  /** A lurker's (defs.ts, lurks): how far it is sunk out of sight, 0 surfaced to 1 under, and
   *  where its brain wants it. It rises quickly and sinks slowly. */
  lurk = 0;
  lurkWant = 0;
  /** Where a creature of the deep is swimming, m/s (defs.ts, deep), whatever its clip. */
  glide: Vec2 = { x: 0, y: 0 };
  /** Seconds it stays faded from sight after a blow (defs.ts, blinks): it can't be struck. */
  blink = 0;
  armed = false;
  /** Its attack: the def's, or for the player the weapon in hand's (data/weapons.ts, WEAPONS); a
   *  monster's second attack while it is using that (`tryAlt`). */
  attack: AttackDef;
  /** Using its second attack: `attack` goes back to the def's when it ends. */
  private usingAlt = false;
  /** A leap's length still to cover in the air, metres, and its whole length (AttackDef.leap). */
  private leapLeft = 0;
  private leapAll = 0;
  /** A bite on the run (`runAt`): whom it springs at. */
  private runBite: Character | null = null;
  /** Its charge, while it is charging. */
  charging: Charging | null = null;
  /** The spell it is casting (MonsterSpell) and on whom, until the cast's hit frame. */
  casting: { spell: MonsterSpell; on: Character | null } | null = null;
  /** Seconds its regeneration is stopped for (defs.ts, regen: burned). */
  regenPause = 0;
  /** Seconds it has run without a rest (defs.ts, sprint). */
  private runTime = 0;

  constructor(
    public def: CharacterDef,
    sheet: SpriteSheet,
    public faction: Faction,
    public pos: Vec2,
  ) {
    this.anim = new Animator(sheet, def.animSpeed);
    this.hp = def.maxHp;
    this.attack = def.attack;
    this.maxHp = def.maxHp;
    this.anim.facing = FACINGS[Math.floor(Math.random() * FACINGS.length)];
    this.aimDir = facingVector(this.anim.facing);
    // A lurker starts out sunk where it lies in wait.
    if (def.lurks) this.lurk = this.lurkWant = 1;
    if (def.deep) {
      this.lurk = 1;
      this.anim.set("lurk");
    }
  }

  /** Gives it an ailment for `seconds` at `power`. Another of the same kind keeps whichever
   *  is longer and whichever is stronger. */
  afflict(ailment: Ailment, seconds: number, power = 0, from: Character | null = null): void {
    if (!this.alive || seconds <= 0) return;
    const a = this.ailments[ailment];
    if (a) {
      a.seconds = Math.max(a.seconds, seconds);
      a.power = Math.max(a.power, power);
      if (from) a.from = from;
    } else this.ailments[ailment] = { seconds, power, from, tick: 1 };
  }

  /** Ends ailments; returns those it had. */
  cure(...which: Ailment[]): Ailment[] {
    const had = which.filter((a) => this.ailments[a]);
    for (const a of had) delete this.ailments[a];
    return had;
  }

  /** The ailments in force. */
  get ailing(): Ailment[] {
    return Object.keys(this.ailments) as Ailment[];
  }

  /** Seconds it is held to the spot (the Binding spell, a frost shard): it may still strike,
   *  not move. Setting it holds it at least that long (the `root` ailment). */
  get rooted(): number {
    return this.ailments.root?.seconds ?? 0;
  }

  set rooted(seconds: number) {
    this.afflict("root", seconds);
  }

  /** Dazed: it can neither move nor strike. */
  get stunned(): boolean {
    return !!this.ailments.stun;
  }

  /** Stepping out, or dawdling, to keep with others on the road (ai.ts, WorkerBrain): a share of its speed. */
  hurry = 1;

  /** Its speed as a share of normal (1, or less while slowed or fevered). */
  get pace(): number {
    const slow = Math.max(this.ailments.slow?.power ?? 0, this.ailments.fever ? FEVER_SLOW : 0);
    return this.hurry * (1 - Math.min(MAX_SLOW, slow));
  }

  /** Opacity: fading in when it appears, fading out a while after death. */
  get opacity(): number {
    if (this.anim.undressed) return 0;
    if (!this.alive) return Math.max(0, Math.min(1, (CORPSE_SECS - this.deadTime) / 3));
    // Blinked out after a blow: a faint shimmer, coming back over its last half second.
    const blink = this.blink > 0 ? Math.max(0.12, 1 - this.blink / 0.5) : 1;
    return Math.min(1, this.age / FADE_IN, blink);
  }

  /** The horse ridden, if any (see Mount). */
  mount: Mount | null = null;

  get radius() {
    return this.mount ? this.mount.radius : this.def.radius;
  }

  /** In a state where locomotion is allowed (idle/walk/run/guard…). */
  get canMove(): boolean {
    return this.alive && (this.anim.accepts("walk") || this.anim.accepts("stop"));
  }

  get isAttacking(): boolean {
    return this.anim.is(this.attack.state) || this.runAttacking;
  }

  /** Attacking on the run: a sheet's `run_attack` (an archer loosing as it runs), which the
   *  run state goes to on `attack`. The body keeps running along its aim meanwhile. */
  get runAttacking(): boolean {
    return this.anim.state === `run_${this.attack.state}`;
  }

  /** In the swim state (a swimmer in deep water). */
  get swimming(): boolean {
    return this.alive && this.anim.state === "swim";
  }

  /** Crouched and creeping: animals notice it, and monsters aggro, from half as far. Stalking
   *  with a bow ready counts too. */
  get sneaking(): boolean {
    const stance = this.anim.def.stance;
    return this.alive && (stance === "sneaking" || stance === "stalking");
  }

  /** Running (not walking or sneaking): animals notice it, and monsters aggro, from further. */
  get running(): boolean {
    return this.alive && this.anim.state.startsWith("run");
  }

  /** Off the ground (a bird taking off, flying, or landing; a flying monster in one of its
   *  air states, defs.ts FlyerDef): it passes over everything. */
  get flying(): boolean {
    if (!this.alive) return false;
    const f = this.def.flyer;
    return f ? f.air.includes(this.anim.state) : AIRBORNE.has(this.anim.state);
  }

  /** Up out of reach of blades: a bird in the air, or a flying monster in one of its high
   *  states. Arrows and spells still reach it (a bird only if aimed at it). */
  get high(): boolean {
    if (!this.alive) return false;
    const f = this.def.flyer;
    return f ? f.high.includes(this.anim.state) : AIRBORNE.has(this.anim.state);
  }

  /** In a state that moves the body (walk, trot, run…), which "stop" returns to standing.
   *  Other loops, such as grazing, are left alone when there is nowhere to go. */
  private get moving(): boolean {
    const s = this.anim.state;
    return s in this.anim.sheet.meta.move_speed_world_units_per_s || s.startsWith("walk") || s.startsWith("run");
  }

  /** While the game is paused (in a conversation): it stops where it stands and only its
   *  animation plays on; nothing else of it (ailments, cooldowns, mending) goes on. */
  holdStill(dt: number): void {
    if (this.moving && !this.mount) this.anim.send("stop");
    this.anim.update(dt);
  }

  /** Faces a world direction immediately (also sets the attack aim). */
  face(dir: Vec2): void {
    const len = Math.hypot(dir.x, dir.y);
    if (len < 1e-6) return;
    this.aimDir = { x: dir.x / len, y: dir.y / len };
    this.anim.facing = facingFor(dir.x, dir.y, this.anim.facing);
  }

  /**
   * Starts an attack if the current state allows it. Characters that must
   * draw a weapon first (the explorer) draw, then swing automatically.
   */
  tryAttack(dir?: Vec2): boolean {
    if (!this.alive || this.mount || this.stunned) return false;
    if (this.attack.atOnce && this.reload > 0) return false;
    if (this.mayAttack && !this.mayAttack()) return false;
    if (this.anim.accepts("attack")) {
      if (dir) this.face(dir);
      if (this.attack.atOnce) this.loose();
      else this.anim.send("attack");
      this.pendingAttack = false;
      return true;
    }
    if (this.anim.accepts("draw")) {
      if (dir) this.face(dir);
      this.anim.send("draw");
      this.pendingAttack = true;
      // Drawing to strike is combat: otherwise the idle auto-sheathe puts the sword away
      // again before the queued swing can start.
      this.sinceCombat = 0;
      return true;
    }
    // Asked while a weapon that looses at once is still being drawn: it shoots when it is out.
    if (this.attack.atOnce && this.anim.state === "draw" && !this.pendingAttack) {
      if (dir) this.face(dir);
      this.pendingAttack = true;
      this.sinceCombat = 0;
      return true;
    }
    return false;
  }

  /** Looses at once (AttackDef.atOnce), the weapon being in hand: the arrow or bolt goes on
   *  this very update, and the clip plays on from its release. The next waits as long as a
   *  whole clip. */
  private loose(): void {
    this.anim.setAt(this.attack.state, this.attack.hitFrame);
    this.reload = this.anim.duration();
  }

  /** Its attack just started out of a run: it springs on at `at` along its aim (up to `far`
   *  metres) until the blow lands, stopping once in reach, so a bite catches a foe who runs.
   *  Its aim is fixed, so a foe who steps aside is still missed. */
  runAt(at: Character): void {
    this.runBite = at;
  }

  /** How fast it moves just now, m/s. */
  get speed(): number {
    return Math.hypot(this.vel.x, this.vel.y);
  }

  /** Its velocity just now, m/s. */
  get velocity(): Vec2 {
    return { ...this.vel };
  }

  /** Its running pace on ground of `ground` (world.groundSpeed), m/s. */
  runPace(ground = 1): number {
    const speeds = this.anim.sheet.meta.move_speed_world_units_per_s;
    return (speeds.run ?? speeds.walk ?? 1) * (this.def.animSpeed.run ?? 1) * ground * this.pace;
  }

  /** Starts its second attack (defs.ts, AltAttack) if the current state allows it. A leap
   *  covers `leap` metres in the air. */
  tryAlt(alt: AltAttack, dir?: Vec2, leap = 0): boolean {
    if (!this.alive || this.mount || this.stunned || !this.anim.accepts(alt.state)) return false;
    if (dir) this.face(dir);
    this.attack = alt;
    this.usingAlt = true;
    this.anim.send(alt.state);
    this.pendingAttack = false;
    this.leapLeft = this.leapAll = alt.leap ? Math.max(0, leap) : 0;
    return true;
  }

  /** Starts casting a spell (its sheet's `cast` state): it takes effect on the hit frame
   *  (Surroundings.resolveAttack sees `casting`). */
  tryCast(spell: MonsterSpell, on: Character | null, dir?: Vec2): boolean {
    if (!this.alive || this.stunned || !this.anim.accepts("cast")) return false;
    if (dir) this.face(dir);
    const frames = this.anim.sheet.meta.animations[`cast_${this.anim.facing}`]?.frames.length ?? 10;
    this.attack = { state: "cast", hitFrame: Math.round(frames * 0.6), range: 0, arc: 0, damage: [0, 0], cooldown: 0.6, knockback: 0 };
    this.usingAlt = true;
    this.casting = { spell, on };
    this.anim.send("cast");
    this.pendingAttack = false;
    return true;
  }

  /** Lowers its head and charges along `dir` (a unit vector), if its sheet can. */
  tryCharge(def: ChargeDef, dir: Vec2): boolean {
    if (!this.alive || this.stunned || this.rooted > 0 || !this.anim.accepts("charge")) return false;
    this.face(dir);
    this.anim.send("charge");
    this.pendingAttack = false;
    this.charging = { def, dir: { ...dir }, left: def.length, struck: new Set() };
    return true;
  }

  /** Ends a charge (`stop`), dazed for `daze` seconds if it ran into something. */
  endCharge(daze = 0): void {
    if (!this.charging) return;
    this.charging = null;
    if (this.anim.state === "charge") this.anim.send("stop");
    if (daze > 0 && this.alive) this.afflict("stun", daze);
  }

  /** Rolls aside along `dir` (a unit vector), if its sheet can (a `dodge` state). */
  dodge(dir: Vec2): boolean {
    if (!this.alive || this.stunned || this.rooted > 0 || !this.anim.accepts("dodge")) return false;
    this.face(dir);
    this.anim.send("dodge");
    this.pendingAttack = false;
    this.push = { x: dir.x * DODGE_SPEED, y: dir.y * DODGE_SPEED };
    return true;
  }

  toggleWeapon(): void {
    if (this.mount) return;
    if (this.anim.accepts("sheathe")) this.anim.send("sheathe");
    else if (this.anim.accepts("draw")) {
      this.anim.send("draw");
      // Drawing is readying for a fight: without this, the idle auto-sheathe (out of combat
      // for a while) would put the weapon straight back once the draw ends.
      this.sinceCombat = 0;
    }
  }

  /** Nothing kills them: a child who works for the player (live.ts). */
  spared = false;

  /** Takes harm off their HP. */
  lose(damage: number): void {
    this.hp = Math.max(this.spared ? Math.min(1, this.hp) : 0, this.hp - damage);
  }

  /** Applies damage. Returns true if the hit landed. */
  takeHit(damage: number, from: Character, knockback: number): boolean {
    if (!this.alive || this.invuln > 0) return false;
    this.lose(damage);
    this.invuln = 0.25;
    this.sinceCombat = 0;
    const dx = this.pos.x - from.pos.x;
    const dy = this.pos.y - from.pos.y;
    const d = Math.hypot(dx, dy) || 1;
    this.push = { x: (dx / d) * knockback, y: (dy / d) * knockback };
    if (this.hp <= 0) {
      this.die();
    } else {
      // States without a "hurt" transition (mid-attack) have hyper-armour:
      // they take damage but aren't interrupted.
      if (this.anim.send("hurt")) this.pendingAttack = false;
    }
    return true;
  }

  die(): void {
    // Killed on the wing, it falls (its `death_flying` state), whatever state it was in.
    const aloft = this.flying && this.anim.hasState("death_flying");
    this.alive = false;
    this.charging = null;
    this.casting = null;
    this.ailments = {};
    this.pendingAttack = false;
    this.moveDir = { x: 0, y: 0 };
    const viaTable = aloft ? "death_flying" : this.anim.def.on["die"];
    const state =
      viaTable ?? (this.armed && this.anim.hasState("death_armed") ? "death_armed" : "death");
    this.anim.set(state);
  }

  update(dt: number, world: Surroundings): void {
    this.invuln = Math.max(0, this.invuln - dt);
    this.blink = Math.max(0, this.blink - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.reload = Math.max(0, this.reload - dt);
    this.sinceCombat += dt;
    if (!this.alive) this.deadTime += dt;
    this.age += dt;
    // Water puts out a fire.
    if (this.ailments.burn && world.waterDepth(this.pos) > 0.1) delete this.ailments.burn;
    this.tickAilments(dt, world);
    if (this.rooted > 0 || this.stunned) this.moveDir = { x: 0, y: 0 };
    // A troll knits its wounds even in a fight, unless burned (defs.ts, regen).
    this.regenPause = Math.max(0, this.regenPause - dt);
    const regen = this.def.regen;
    if (regen && this.alive && this.regenPause <= 0 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + regen.perSecond * dt);
    if (this.charging && (this.stunned || this.rooted > 0 || !this.alive || this.anim.state !== "charge")) this.endCharge();

    if (this.pendingAttack && !this.stunned && this.anim.accepts("attack")) {
      if (this.attack.atOnce) this.loose();
      else this.anim.send("attack");
      this.pendingAttack = false;
    }

    let dx = 0;
    let dy = 0;
    const moving = this.moveDir.x !== 0 || this.moveDir.y !== 0;
    // A swimmer swims in deep water and steps back to its feet on land.
    const inWater = this.def.animal?.swims && world.waterDepth(this.pos) > SWIM_DEPTH && this.anim.hasState("swim");
    if (inWater && this.anim.state !== "swim") this.anim.send("swim");
    else if (!inWater && this.anim.state === "swim") this.anim.send("leave");
    this.stalk();
    // A lurker sinks out of sight and surfaces (defs.ts, lurks), playing its sunk state.
    const lurks = this.def.lurks;
    if (lurks) {
      const rate = this.lurkWant > this.lurk ? 0.6 : 2.5;
      this.lurk += Math.max(-rate * dt, Math.min(rate * dt, this.lurkWant - this.lurk));
      if (!this.alive) this.lurk = 0;
      if (lurks.state) {
        if (this.lurk > 0.5 && this.anim.accepts(lurks.state)) this.anim.send(lurks.state);
        else if (this.lurkWant < 0.5 && this.anim.state === lurks.state) this.anim.send("stop");
      }
    }
    // One of the deep is as far under as its clip has it (defs.ts, deep).
    if (this.def.deep) {
      const t = Math.min(1, this.anim.time / this.anim.duration());
      const state = this.anim.state;
      this.lurk = state === "lurk" ? 1 : state === "surface" ? 1 - t : state === "sink" ? t : 0;
    }
    // Crouch or stand when asked, wherever the sheet allows it (not with the sword drawn).
    if (this.crouched && this.anim.accepts("crouch")) this.anim.send("crouch");
    else if (!this.crouched && this.anim.accepts("stand") && !this.anim.state.startsWith("sit")) this.anim.send("stand");
    if (this.charging) {
      // Charging: straight along its line at its run speed and more, never turning.
      const ch = this.charging;
      const speeds = this.anim.sheet.meta.move_speed_world_units_per_s;
      const base = (speeds.run ?? speeds.charge ?? 3) * (this.def.animSpeed.run ?? 1);
      const step = Math.min(ch.left, base * ch.def.speed * this.pace * dt);
      ch.left -= step;
      dx = ch.dir.x * step;
      dy = ch.dir.y * step;
      this.face(ch.dir);
    } else if (this.mount && this.alive) {
      // Riding: the horse walks or gallops (run) where the character is asked to go.
      const m = this.mount;
      let state = "idle";
      if (moving) {
        const mode = this.wantRun ? "run" : "walk";
        // Pressing against something, it stands rather than paw at it.
        if (this.stuckTime <= STUCK_STAND) state = mode;
        const along = this.precise ? this.moveDir : this.steer(this.moveDir);
        this.face(along);
        const speed = m.speed[mode] * world.groundSpeed(this.pos) * this.pace;
        dx = along.x * speed * dt;
        dy = along.y * speed * dt;
        this.drift += (-this.moveDir.y * dx + this.moveDir.x * dy);
        // The legs play at the rate that suits the speed (the horse's tuning aside).
        m.horse.groundRate = speed / (m.stride[mode] * m.tune[mode]);
      }
      if (m.horse.state !== state) m.horse.set(state);
      const riding = RIDER_STATE[state];
      if (m.rider.state !== riding && m.rider.hasState(riding)) m.rider.set(riding);
      m.horse.facing = m.rider.facing = this.anim.facing;
      m.horse.update(dt);
      m.rider.frame = m.horse.frame % m.rider.anim.frames.length;
    } else if (this.def.deep) {
      // Swimming, whatever it is doing (dead, it washes in: Game.washIn).
      const still = this.alive && (this.rooted > 0 || this.stunned);
      dx = still ? 0 : this.glide.x * this.pace * dt;
      dy = still ? 0 : this.glide.y * this.pace * dt;
    } else if (this.alive && this.runAttacking) {
      // Shooting on the run: carried on along its aim at its running pace (the clip's legs
      // keep the stride).
      const speeds = this.anim.sheet.meta.move_speed_world_units_per_s;
      const speed = (speeds.run ?? 0) * (this.def.animSpeed.run ?? 1) * world.groundSpeed(this.pos) * this.pace;
      dx = this.aimDir.x * speed * dt;
      dy = this.aimDir.y * speed * dt;
    } else if (this.canMove) {
      if (moving) {
        const mode = this.swimming ? "swim"
          : this.wantRun && !this.crouched && this.anim.hasState("run") ? "run" : "walk";
        this.anim.send(this.stuckTime > STUCK_STAND ? "stop" : mode);
        // The sheets are drawn in eight facings, with each foot locked to the ground for
        // movement straight along its facing. Moving at any other angle would slide the feet
        // sideways, so the body moves along the facing either side of the wanted direction,
        // switching when it has drifted STEER_DRIFT off the line: feet stay planted, and the
        // path wanders at most that far from the one asked for.
        const along = this.precise ? this.moveDir : this.steer(this.moveDir);
        this.face(along);
        // Slowed, the legs play slower too, so the feet stay planted.
        // A floater drifts over bog and water at an even pace.
        const paces = this.def.paces;
        const ground = paces ? (world.waterDepth(this.pos) > 0.05 ? paces.water : paces.land)
          : this.swimming || this.def.floats ? 1 : this.wades ? Math.max(1, world.groundSpeed(this.pos)) : world.groundSpeed(this.pos);
        this.anim.groundRate = ground * this.pace * (this.def.stride ?? 1);
        // A sprinter tires: past its burst it runs at a share of its speed (defs.ts, sprint).
        const sprint = this.def.sprint;
        if (sprint && mode === "run") {
          this.runTime += dt;
          if (this.runTime > sprint.seconds) this.anim.groundRate *= sprint.tired;
        }
        const speed = this.moveSpeed();
        dx = along.x * speed * dt;
        dy = along.y * speed * dt;
        this.drift += (-this.moveDir.y * dx + this.moveDir.x * dy);
      } else if (this.moving) {
        this.anim.send("stop");
      }
    } else if (this.alive && this.anim.state === "fly" && moving) {
      // Flying: straight along the wanted line at the flight clip's speed; the wings do not
      // need the feet's eight-facing steering.
      this.face(this.moveDir);
      this.anim.groundRate = this.pace;
      const speed = this.moveSpeed();
      dx = this.moveDir.x * speed * dt;
      dy = this.moveDir.y * speed * dt;
    }

    // Swinging out of a run, it is carried on through the blow (momentum).
    const swinging = this.isAttacking || this.pendingAttack;
    if (swinging && !this.wasSwinging && this.momentum > 0) {
      const along = Math.max(0, this.vel.x * this.aimDir.x + this.vel.y * this.aimDir.y) * this.momentum;
      this.carry = { x: this.aimDir.x * along, y: this.aimDir.y * along };
      this.onward = (this.speed * this.momentum) / Math.max(0.1, world.groundSpeed(this.pos));
    } else if (!swinging || this.rooted > 0) {
      this.carry = { x: 0, y: 0 };
      this.onward = 0;
    }
    this.wasSwinging = swinging;
    if (this.onward > 0 && moving) {
      // Still asked to move: on at full speed, the way it is asked to go.
      const speed = this.onward * world.groundSpeed(this.pos);
      this.carry = { x: this.moveDir.x * speed, y: this.moveDir.y * speed };
      dx += this.carry.x * dt;
      dy += this.carry.y * dt;
    } else if (this.carry.x !== 0 || this.carry.y !== 0) {
      dx += this.carry.x * dt;
      dy += this.carry.y * dt;
      const fade = Math.exp(-SWING_CARRY_FADE * dt);
      this.carry.x *= fade;
      this.carry.y *= fade;
    }
    if (dt > 0) this.vel = { x: dx / dt, y: dy / dt };

    if (this.def.sprint && !this.running) this.runTime = Math.max(0, this.runTime - dt);
    // A leap: carried along its aim while in the air (AttackDef.leap).
    const leap = this.isAttacking ? this.attack.leap : undefined;
    if (leap && this.leapLeft > 0) {
      const t = this.anim.time / this.anim.duration();
      if (t >= leap.air[0]) {
        const step = Math.min(this.leapLeft, (this.leapAll * dt) / ((leap.air[1] - leap.air[0]) * this.anim.duration()));
        this.leapLeft -= step;
        dx += this.aimDir.x * step;
        dy += this.aimDir.y * step;
      }
    }
    // A bite on the run (runAt): on along its aim while it bites, faster until the blow lands
    // and at a run after it, never closer than the bite's reach.
    const rb = this.runBite;
    if (rb && (!this.alive || !this.isAttacking)) this.runBite = null;
    else if (rb) {
      const ahead = (rb.pos.x - this.pos.x) * this.aimDir.x + (rb.pos.y - this.pos.y) * this.aimDir.y;
      const gap = ahead - (this.attack.range * 0.5 + this.radius + rb.radius);
      const burst = this.anim.frame < this.attack.hitFrame ? RUN_BITE_PACE : 1;
      const step = Math.min(gap, this.runPace(world.groundSpeed(this.pos)) * burst * dt);
      if (step > 0) {
        dx += this.aimDir.x * step;
        dy += this.aimDir.y * step;
      }
    }
    const tried = Math.hypot(dx, dy);
    const before = { ...this.pos };
    dx += this.push.x * dt;
    dy += this.push.y * dt;
    const decay = Math.exp(-10 * dt);
    this.push.x *= decay;
    this.push.y *= decay;
    if (dx !== 0 || dy !== 0) world.moveBody(this, dx, dy);
    // Trying to walk but hardly moving: blocked.
    if (tried > 0 && Math.hypot(this.pos.x - before.x, this.pos.y - before.y) < tried * 0.25) this.stuckTime += dt;
    else this.stuckTime = 0;
    // A charge ends at the end of its run, or against something solid: dazed.
    if (this.charging) {
      if (this.stuckTime > 0.05) {
        this.endCharge(this.charging.def.daze);
        world.dazed(this);
      } else if (this.charging.left <= 0) this.endCharge();
    }

    const wasAttacking = this.isAttacking;
    this.anim.update(dt);
    if (this.isAttacking && this.anim.reached(this.attack.hitFrame)) {
      world.resolveAttack(this);
    }
    if (wasAttacking && !this.isAttacking) {
      this.cooldown = this.attack.cooldown;
      // Carried through the blow, it is back in its stride at once, with no pause on guard.
      if (this.onward > 0 && moving) this.anim.send(this.wantRun ? "run" : "walk");
      if (this.usingAlt) {
        this.attack = this.def.attack;
        this.usingAlt = false;
        this.casting = null;
        this.leapLeft = 0;
      }
    }

    const stance = this.anim.def.stance;
    if (stance === "combat" || stance === "stalking") this.armed = true;
    else if (stance === "exploring") this.armed = false;
  }

  /** With a bow, crouched (and a sheet that has the states): its guard, armed walk and shot
   *  play crouched (STALK), so it is drawn, carried and loosed without standing up; standing
   *  again, the bow's own states come back. The weapon's states are kept to put back. */
  private stalk(): void {
    if (this.stalkFrom && this.anim.alias !== STALK) this.stalkFrom = null;  // the weapon changed
    const base = this.stalkFrom ?? this.anim.alias;
    const want = this.crouched && this.alive && !this.mount && base.guard === "guard_bow" && this.anim.hasState("crouch_bow");
    if (want && !this.stalkFrom) {
      this.stalkFrom = base;
      this.anim.alias = STALK;
      // A guard or armed walk under way goes down into its crouched one.
      const low = this.anim.state === "guard_bow" ? "crouch_bow" : this.anim.state === "walk_armed" ? "crouch_bow_walk" : null;
      if (low) this.anim.set(low);
    } else if (!want && this.stalkFrom) {
      this.anim.alias = this.stalkFrom;
      this.stalkFrom = null;
      // Standing up: the crouched states' own "stand" takes them back to the bow's guard.
    }
  }

  /** Counts down its ailments, and hurts it each second it is poisoned or bleeding. */
  private tickAilments(dt: number, world: Surroundings): void {
    for (const name of Object.keys(this.ailments) as Ailment[]) {
      const a = this.ailments[name]!;
      const left = Math.min(dt, a.seconds);
      a.seconds -= dt;
      if (name === "poison" || name === "bleed" || name === "burn") {
        a.tick -= left;
        while (a.tick <= 1e-6 && this.alive) {
          a.tick += 1;
          world.ailing(this, name, Math.max(1, Math.round(a.power)), a.from);
        }
      }
      if (a.seconds <= 0) delete this.ailments[name];
      if (!this.alive) return;
    }
  }

  /** The facing direction to move along for a wanted direction (see update). */
  private steer(want: Vec2): Vec2 {
    const step = Math.PI / 4;
    const k = Math.atan2(want.y, want.x) / step;
    const lo = Math.floor(k);
    const frac = k - lo;
    const unit = (i: number) => ({ x: Math.cos(i * step), y: Math.sin(i * step) });
    // Within a few degrees of a facing: just use it.
    if (frac < 0.07 || frac > 0.93) {
      this.drift = 0;
      this.steerAlong = Math.round(k);
      return unit(this.steerAlong);
    }
    // A new wanted direction starts a new line.
    if (Math.abs(this.steerFrom.x * want.y - this.steerFrom.y * want.x) > 0.14 || this.steerFrom.x * want.x + this.steerFrom.y * want.y < 0) {
      this.drift = 0;
      this.steerFrom = { ...want };
      this.steerAlong = frac < 0.5 ? lo : lo + 1;
    }
    // Facing lo lies clockwise of the wanted line (drifts negative), lo + 1 counter-clockwise.
    if (this.steerAlong !== lo && this.steerAlong !== lo + 1) this.steerAlong = frac < 0.5 ? lo : lo + 1;
    if (this.drift < -STEER_DRIFT) this.steerAlong = lo + 1;
    else if (this.drift > STEER_DRIFT) this.steerAlong = lo;
    return unit(this.steerAlong);
  }

  /** Ground speed of the current locomotion state, matched to its animation rate. */
  private moveSpeed(): number {
    const speeds = this.anim.sheet.meta.move_speed_world_units_per_s;
    const s = this.anim.state;
    const base = speeds[s] ?? (s.startsWith("run") ? speeds.run : speeds.walk) ?? speeds.walk ?? 1;
    // A long stride (a leech) goes further per beat of its clip than the sheet's own pace.
    const stride = this.def.stride && s in speeds ? this.def.stride : 1;
    return (base * this.anim.playbackRate(s)) / stride;
  }
}
