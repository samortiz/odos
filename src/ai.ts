// NPC behaviour: a small state machine layered on top of the character's
// animation state machine.
//
//   idle ⇄ wander  — mill about near home (a pack awake at night roams together, further)
//     ↓ player within aggroRadius (or we got hit)
//   chase          — path towards the player, attack when in reach
//     ↓ player dragged us past leashRadius from home
//   return         — head home, healing; ignores the player for GIVE_UP_COOL s, then takes
//                    up the chase again if they come within aggroRadius (and it is back
//                    within its leash); otherwise it walks home and lets them be
//   hunt           — a predator awake and hungry: stalk prey, run it down, then stay by the kill
//   lure           — a wisp (defs.ts, lures): seen from afar, it keeps ahead of the player,
//                    drifting into bad ground, and turns to fight once they are in it
//
// Flying monsters (defs.ts, FlyerDef) run the same modes in the air (flyUpdate): a bat
// darts in, bites and wheels away before coming again; a wyvern fights on the ground and, as
// its blood runs, takes off to swoop from the sky for a while before it lands again.
//
// Creatures keep hours (defs.ts, Activity): awake, a monster notices the player from further
// and chases further; resting, it hardly stirs and is slow to notice.

import { RUN_BITE_PACE, type Character } from "./character";
import type { Activity, AltAttack, DenHabitat, HuntDef } from "./defs";
import { SPELLS } from "./data/spells";
import type { Vec2 } from "./iso";
import type { World } from "./world";

/** How far away the player is noticed, as a share of the normal radius: sneaking halves
 *  it, running (the opposite of crouching) makes it half again as far, and a potion of
 *  shadows shortens it whatever they do. */
/** How fast a monster mends heading home after a fight, share of max HP a second, unless its
 *  def says (`mends`): from near death to whole in about twenty seconds. */
const MENDS_HOME = 0.05;
const NOTICE_SNEAKING = 0.5;
const NOTICE_RUNNING = 1.5;
function noticeScale(player: Character): number {
  return player.veil * (player.sneaking ? NOTICE_SNEAKING * player.sneakScale : player.running ? NOTICE_RUNNING : 1);
}

type Mode = "idle" | "wander" | "chase" | "return" | "hunt" | "flee" | "lure";

/** What the game needs from any NPC's brain. */
export interface NpcBrain {
  home: Vec2;
  update(dt: number, player: Character, world: World): void;
  /** Called when this NPC is damaged. */
  /** Damaged by `by` (the player, a companion...). */
  provoke(by?: Character): void;
  /** Whom its blows may land on besides the player: its prey, or whatever it is fighting
   *  back against. */
  readonly target?: Character | null;
  /** Hunting just now: prey run from it. */
  readonly hunting?: boolean;
  /** The world beyond the player, given by the game. */
  wild?: Wild | null;
}

/** A brain that can stop to talk: while `listening` is set it stands facing the player. */
export interface Listener {
  listening: { speaking: number } | null;
  /** At ease enough to talk. */
  readonly calm: boolean;
}

export function listens(b: NpcBrain): b is NpcBrain & Listener {
  return "listening" in b;
}

// ------------------------------------------------------------------ the wild

/** What a brain sees beyond the player (the game keeps it up to date): the hour, and the
 *  creatures about (animals and monsters, not people, and none hidden in a den). */
export interface Wild {
  hour: number;
  /** The player carries a light (a Will-o'-Wisp at the shoulder). */
  lit?: boolean;
  creatures(): readonly { c: Character; brain: NpcBrain }[];
  /** The player and the party with them. */
  side(): readonly Character[];
  /** The dens on the live maps (data/creatures.ts, DENS), for cover. */
  dens?(): readonly DenSpot[];
}

/** A den that animals may bolt into (data/creatures.ts, DENS): its mouth, its ground, how many
 *  it holds, and who is in it now. */
export interface DenSpot {
  at: Vec2;
  habitat: DenHabitat;
  room: number;
  inside: Character[];
}

/** Whether a creature of this habit is up and about at an hour (see Activity in defs.ts). */
export function awake(a: Activity | undefined, hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  switch (a ?? "always") {
    case "day":
      return h >= 5.5 && h < 20.5;
    case "night":
      return h >= 19.5 || h < 6.5;
    case "twilight":
      return h < 10 || h >= 16.5;
    default:
      return true;
  }
}

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Seconds a hunter stalks one quarry before giving it up; how near it creeps at a walk
 *  before the rush; how near its kill it must be to eat; and how long it stays by it. */
const STALK_TIME = 30;
/** A day's walker at the end of its way this near its stop is there (sitting or lying down
 *  puts it in place). */
const NEAR_ENOUGH = 1.6;
const RUSH_DIST = 3;
const KILL_NEAR = 6;
const FEED_TIME: [number, number] = [14, 28];

/** A predator's hunt (defs.ts, HuntDef), for monsters and animals alike: when to look for
 *  prey, which to go for, and when to give up or stop to eat. Moving is the brain's job. */
class Hunt {
  prey: Character | null = null;
  /** The kill it is eating, for `feeding` more seconds. */
  kill: Character | null = null;
  feeding = 0;
  private hungry: number;
  private stalked = 0;
  private look = 0;

  constructor(readonly def: HuntDef, private readonly rng: () => number) {
    this.hungry = def.every[0] * rng();
  }

  /** Hungry with nothing in sight: it ranges wider, to find some. */
  get prowling(): boolean {
    return this.hungry <= 0 && !this.prey && this.feeding <= 0;
  }

  /** Where a prowling hunter heads: near the closest prey on its range, wherever it is (it
   *  knows its ground), but not so near that the quarry is put up before the stalk. */
  scent(me: Character, home: Vec2, wild: Wild): Vec2 | null {
    let best: Character | null = null;
    let bestD = Infinity;
    for (const { c } of wild.creatures()) {
      if (!this.def.prey.includes(c.def.sheet) || !this.fair(me, c, home)) continue;
      const d = gap(me.pos, c.pos);
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    }
    if (!best) return null;
    const a = this.rng() * Math.PI * 2;
    const r = this.def.sight * (0.5 + this.rng() * 0.3);
    return { x: best.pos.x + Math.cos(a) * r, y: best.pos.y + Math.sin(a) * r };
  }

  private within([lo, hi]: [number, number]): number {
    return lo + (hi - lo) * this.rng();
  }

  private fair(me: Character, c: Character, home: Vec2): boolean {
    return c.alive && c !== me && !c.flying && !c.hidden && gap(c.pos, home) <= this.def.range;
  }

  /** The prey to go for this frame, if any. `shared` is a packmate's quarry, joined in on. */
  update(dt: number, me: Character, home: Vec2, wild: Wild, shared: Character | null = null): Character | null {
    this.hungry -= dt;
    this.look -= dt;
    if (this.feeding > 0) {
      this.feeding -= dt;
      if (this.feeding <= 0) this.kill = null;
      return null;
    }
    const p = this.prey;
    if (p) {
      this.stalked += dt;
      if (!p.alive) {
        // Down (by this one, a packmate, or anyone): eat if near it, else look again soon.
        this.prey = null;
        if (gap(p.pos, me.pos) < KILL_NEAR) {
          this.kill = p;
          this.feeding = this.within(FEED_TIME);
          this.hungry = this.within(this.def.every);
        } else this.hungry = Math.min(this.hungry, 3);
        return null;
      }
      if (this.stalked > STALK_TIME || !this.fair(me, p, home) || gap(me.pos, p.pos) > this.def.sight * 1.8) {
        this.drop();
        return null;
      }
      return p;
    }
    if (this.look > 0) return null;
    this.look = 0.8 + this.rng() * 0.6;
    if (shared && this.fair(me, shared, home) && gap(me.pos, shared.pos) < this.def.sight * 1.5) return this.chase(shared);
    if (this.hungry > 0) return null;
    let best: Character | null = null;
    let bestD = this.def.sight;
    for (const { c } of wild.creatures()) {
      if (!this.def.prey.includes(c.def.sheet) || !this.fair(me, c, home)) continue;
      const d = gap(me.pos, c.pos);
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    }
    return best ? this.chase(best) : null;
  }

  private chase(c: Character): Character {
    this.prey = c;
    this.stalked = 0;
    return c;
  }

  /** Gives up the chase (it got away, or the hunter was frightened off or set upon). */
  drop(): void {
    if (!this.prey) return;
    this.prey = null;
    this.hungry = Math.max(this.hungry, 8 + this.rng() * 12);
    this.look = 10;
  }
}

/** A monster's or animal's tricks beyond its plain attack (defs.ts): its second attack (a
 *  sting, a stomp, a pounce, a thrown rock), its charge, and its spells, each on its own timer. */
export class Tactics {
  private altWait = 0;
  private chargeWait: number;
  private readonly spellWait: number[];
  /** Its further second attacks (defs.ts, alts), each on its own timer. */
  private readonly altsWait: number[];

  constructor(private readonly me: Character, private readonly rng: () => number) {
    this.chargeWait = 0;
    this.spellWait = (me.def.spells ?? []).map(() => 1 + rng() * 2);
    this.altsWait = (me.def.alts ?? []).map((a) => a.every[0] * (0.3 + rng() * 0.5));
  }

  /** Seconds until an alt attack may come again: sooner when enraged (defs.ts, enrage). */
  private again(a: AltAttack): number {
    const me = this.me;
    const e = me.def.enrage;
    const wait = a.every[0] + this.rng() * (a.every[1] - a.every[0]);
    return e && me.hp < me.maxHp * e.below ? wait / e.faster : wait;
  }

  tick(dt: number): void {
    for (let i = 0; i < this.altsWait.length; i++) this.altsWait[i] -= dt;
    this.altWait -= dt;
    this.chargeWait -= dt;
    for (let i = 0; i < this.spellWait.length; i++) this.spellWait[i] -= dt;
  }

  /** It casts spells with a bolt among them, so it fights from a distance. */
  get caster(): number {
    let range = 0;
    for (const s of this.me.def.spells ?? []) if (SPELLS[s.spell].effect.kind === "bolt") range = Math.max(range, s.range);
    return range;
  }

  /** Uses a trick on `t` if one is ready and fits; `band` is whom a healing spell may mend.
   *  Returns true if it started one. */
  use(t: Character, world: World, band: Character[], crowd: (r: number) => number): boolean {
    const me = this.me;
    if (me.isAttacking || me.charging || !me.alive || me.stunned) return false;
    const def = me.def;
    const to = { x: t.pos.x - me.pos.x, y: t.pos.y - me.pos.y };
    const d = Math.hypot(to.x, to.y);
    const gap = d - me.radius - t.radius;
    const melee = def.attack.range + me.radius + t.radius;
    const clear = () => world.lineClear(me.pos, t.pos, 0.05);
    // Spells: mend the worst hurt of its band, or a bolt at the foe.
    (def.spells ?? []).forEach((s, i) => {
      if (this.spellWait[i] > 0 || me.isAttacking) return;
      const e = SPELLS[s.spell].effect;
      const again = () => (this.spellWait[i] = s.every[0] + this.rng() * (s.every[1] - s.every[0]));
      if (e.kind === "heal") {
        let who: Character | null = null;
        for (const c of [me, ...band]) {
          if (!c.alive || c.hp >= c.maxHp * 0.75) continue;
          if (Math.hypot(c.pos.x - me.pos.x, c.pos.y - me.pos.y) > s.range) continue;
          if (!who || c.hp / c.maxHp < who.hp / who.maxHp) who = c;
        }
        if (who && me.tryCast(s, who, who === me ? to : { x: who.pos.x - me.pos.x, y: who.pos.y - me.pos.y })) again();
      } else if (gap <= s.range && d > melee * 0.9 && clear() && me.tryCast(s, t, to)) again();
    });
    if (me.isAttacking) return true;
    // A charge, from far enough to get going and near enough to aim true.
    const ch = def.charge;
    if (ch && this.chargeWait <= 0 && gap >= ch.from && gap <= ch.to && world.lineClear(me.pos, t.pos, me.radius)) {
      if (me.tryCharge(ch, { x: to.x / d, y: to.y / d })) {
        this.chargeWait = ch.every[0] + this.rng() * (ch.every[1] - ch.every[0]);
        return true;
      }
    }
    // Its further second attacks (a dragon's), each when ready and the foe placed for it.
    const alts = def.alts ?? [];
    for (let i = 0; i < alts.length; i++) {
      if (this.altsWait[i] > 0) continue;
      const a = alts[i];
      if (!this.fits(a, t, d, melee, world, crowd)) continue;
      if (me.tryAlt(a, to, a.leap ? gap - a.range * 0.5 : 0)) {
        this.altsWait[i] = this.again(a);
        return true;
      }
    }
    // Its second attack, when ready and the foe (or, for a crowd-breaker, foes) are placed for it.
    const alt = def.alt;
    if (!alt || this.altWait > 0) return false;
    let fits: boolean;
    let leap = 0;
    // One that leads its foe aims where they will be by the hit frame, and must reach there.
    const aim = alt.leads ? this.led(t, alt) : to;
    const reachTo = Math.hypot(aim.x, aim.y);
    if (alt.leap) {
      fits = gap >= alt.leap.from && gap <= alt.leap.to && world.lineClear(me.pos, t.pos, me.radius);
      leap = gap - alt.range * 0.5;
    } else if (alt.when === "far") {
      fits = d > melee + 1 && reachTo <= (alt.range + me.radius + t.radius) * (alt.leads ? 0.95 : 1) && clear()
        && (!alt.leads || world.lineClear(me.pos, { x: me.pos.x + aim.x, y: me.pos.y + aim.y }, 0.05));
    } else {
      fits = reachTo <= alt.range + me.radius + t.radius && (alt.when !== "crowded" || crowd(alt.range + me.radius) >= 2);
    }
    if (fits && me.tryAlt(alt, aim, leap)) {
      this.altWait = this.again(alt);
      return true;
    }
    return false;
  }

  /** Where `t` will be, from this one, by the time `a` lands if they hold their course
   *  (AttackDef.leads). */
  private led(t: Character, a: AltAttack): Vec2 {
    const me = this.me;
    const v = t.velocity;
    const secs = me.anim.timeTo(a.hitFrame, a.state);
    return { x: t.pos.x + v.x * secs - me.pos.x, y: t.pos.y + v.y * secs - me.pos.y };
  }

  /** Whether the foe is placed for one of its further attacks (alts). */
  private fits(a: AltAttack, t: Character, d: number, melee: number, world: World, crowd: (r: number) => number): boolean {
    const me = this.me;
    const reach = a.range + me.radius + t.radius;
    if (a.leap) {
      const gap = d - me.radius - t.radius;
      return gap >= a.leap.from && gap <= a.leap.to && world.lineClear(me.pos, t.pos, me.radius);
    }
    if (d > reach) return false;
    if (a.when === "far") return d > melee + 1 && world.lineClear(me.pos, t.pos, 0.05);
    if (a.when === "crowded") return crowd(a.range + me.radius) >= 2;
    if (a.breath) return world.lineClear(me.pos, t.pos, 0.05);
    return true;
  }
}

/** Wolves of one spawn roam together at night: one of them picks where the pack heads next,
 *  and what one hunts the rest join in on. */
export interface Pack {
  goal: Vec2 | null;
  /** Seconds before the next goal, counted by whoever chose this one. */
  timer: number;
  owner: NpcBrain | null;
  prey: Character | null;
  /** Everyone in it, so one roused rouses the rest (Brain.rallied). */
  members?: Brain[];
  /** A band that fights as one (an ambush): one roused rouses all, wherever they are; none
   *  gives up the fight while another fights on; and they close in from every side. */
  band?: boolean;
}

/** A blow from further than this many metres beyond both bodies' edges came from a bow or a
 *  spell, not a blade (Brain.provoke). */
const GOADED_FROM = 2.5;
/** Seconds a creature that keeps to the water stays wary after giving a foe up (Brain.shy). */
const SHORE_SHY = 6;

/** A pack member joins a packmate's fight within this many metres of it; when the leader
 *  (a chief) is roused, the whole band comes from this much further. */
const RALLY = 12;
const RALLY_LEADER = 30;
/** A band (Pack.band) fights on while its foe is within this many metres of its home. */
const BAND_LEASH = 60;
/** A band's fighters close in on a point this far out from their foe, each on its own side,
 *  until they are this near, then go straight in. */
const FLANK = 1.6;
const FLANK_NEAR = 3;

/** Seconds a monster hurt by the player keeps after them however far they lead it from home
 *  (its leash is forgotten meanwhile); each new hurt starts it again. */
const ALERTED = 20;

/** Seconds a monster that gave up a chase at its leash ignores the player; after that, one
 *  who comes within its notice again (while it is back inside its leash) is chased anew. */
const GIVE_UP_COOL = 5;

/** How far a monster runs when it breaks off a fight, metres, and for how long at most. */
const FLEE_FAR = 14;
const FLEE_TIME = 7;

/** An archer between shots steps back from a foe nearer than this, metres. */
const ARCHER_SPACE = 3;
/** Room kept from rocks and walls on a straight run, past the body's radius: walkers zigzag
 *  along the eight facings (character.ts, steer) up to STEER_DRIFT, 0.3 m, either side of the
 *  line, so a line that only just clears a boulder runs them into it. */
const STEER_ROOM = 0.3;
/** Pressing against something this long, a chaser finds a way round instead. */
const STUCK_REPATH = 0.3;

/** A biter on the run bites from at most this many metres beyond its reach. */
const RUN_BITE = 2;

/** Its foe is running from it: moving faster than this, m/s. */
const FLEEING = 1;

/** Starts a bite on the run at `t`, `d` off, if `me` is running at it, ready, and near enough
 *  that its spring (Character.runAt) brings it within reach as the blow lands, allowing for
 *  how fast `t` is getting away: true if it has. */
function runBite(me: Character, t: Character, d: number, world: World): boolean {
  const a = me.def.attack;
  if (a.shot || a.leap || a.breath || !me.running || me.cooldown > 0) return false;
  const melee = a.range + me.radius + t.radius;
  if (d > melee + RUN_BITE || d < 1e-3) return false;
  const v = t.velocity;
  const away = Math.max(0, (v.x * (t.pos.x - me.pos.x) + v.y * (t.pos.y - me.pos.y)) / d);
  const closes = (me.runPace() * RUN_BITE_PACE - away) * me.anim.timeTo(a.hitFrame, a.state);
  if (d - closes > melee * 0.85 || !world.lineClear(me.pos, t.pos, me.radius)) return false;
  if (!me.tryAttack({ x: t.pos.x - me.pos.x, y: t.pos.y - me.pos.y })) return false;
  me.runAt(t);
  return true;
}

/** How far a pack roams from home at night, and how long it heads for one place, seconds. */
const ROAM = 24;
const ROAM_TIME: [number, number] = [14, 26];

export class Brain implements NpcBrain {
  mode: Mode = "idle";
  wild: Wild | null = null;
  /** Its pack (wolves of one spawn), if it runs with one. */
  pack: Pack | null = null;
  private timer = 0;
  private path: Vec2[] | null = null;
  private repath = 0;
  /** Seconds before a stuck chaser may look for a way round again. */
  private unstickWait = 0;
  /** Its second attack, charge and spells. */
  readonly tactics: Tactics;
  private readonly hunt: Hunt | null;
  /** Hours its day runs early or late, so a pack does not all wake on the stroke. */
  private readonly lag: number;
  /** An ambusher (defs.ts, lurks.ambush) has struck since it last lay in wait: it may follow. */
  private struck = false;
  /** Struck from afar since it was last home: one that keeps to the water (lurks.shore)
   *  follows its foe onto land anyway. */
  private goaded = false;
  /** Seconds it stays wary after giving a foe up at the shore: meanwhile only one within its
   *  shore distance brings it out again, so it does not shuttle in and out at a bank. */
  private shy = 0;
  /** Seconds since the player last hurt it (lurks.bored). */
  private sinceHurt = 0;
  /** Seconds spent leading the player on (lure mode). */
  private lureTime = 0;
  /** Seconds it still keeps after whoever hurt it, past its leash (ALERTED). */
  private alerted = 0;
  /** Seconds it still lets the player be after giving up a chase at its leash. */
  private letGo = 0;
  /** Heading home because it gave up a chase at its leash (not after fleeing, or at a shore):
   *  past `letGo` it turns on the player again if they come near. */
  private leashed = false;
  /** A lair it lies hidden in while there is nothing to do (a spider's den by its webs),
   *  until roused (`rouse`: something caught in its web) or someone comes right up to it. */
  lair: Vec2 | null = null;
  private roused = false;
  /** A flyer: seconds it keeps off after a strike, and where it wheels to meanwhile. */
  private offFor = 0;
  private offTo: Vec2 | null = null;
  /** A flyer: seconds it scatters from fire. */
  private scared = 0;
  /** A ground flyer (a wyvern): how many of its takeOffAt shares it has flown at, and the
   *  seconds of its flight still to go. */
  private flights = 0;
  private airLeft = 0;
  private swoopWait = 2;
  /** Coming down: on touching the ground it uses its landing attack (a dragon's slam). */
  private landing = false;
  /** Seconds before a flyer jinks to a new heading, and its jink. */
  private jinkIn = 0;
  private jink = 0;

  constructor(
    readonly self: Character,
    public home: Vec2,
    private readonly rng: () => number,
  ) {
    this.timer = 1 + rng() * 3;
    this.hunt = self.def.hunts ? new Hunt(self.def.hunts, rng) : null;
    this.lag = (rng() - 0.5) * 0.8;
    this.tactics = new Tactics(self, rng);
  }

  /** Its spawn's own hours, over its kind's (the midden rats come out only at night, and
   *  are gone by day). */
  hours: { active?: Activity; vanishes?: boolean } = {};

  /** Up and about at this hour (defs.ts, Activity). */
  get up(): boolean {
    return awake(this.hours.active ?? this.self.def.active, (this.wild?.hour ?? 12) - this.lag);
  }

  get hunting(): boolean {
    return this.mode === "hunt";
  }

  get target(): Character | null {
    return this.mode === "hunt" ? (this.hunt?.prey ?? null) : null;
  }

  /** Something is caught in its web: out of its lair it comes. */
  rouse(): void {
    if (this.lair) this.roused = true;
  }

  /** Put straight into its lair (just spawned). */
  settle(): void {
    if (!this.lair) return;
    this.self.pos = { ...this.lair };
    this.self.hidden = true;
  }

  /** A lurker in its lair: stays hidden until roused, until someone comes right up to it, or a
   *  packmate fights; out of it with nothing to do, goes back in. True while it lies hidden. */
  private keepLair(player: Character): boolean {
    const me = this.self;
    const lair = this.lair!;
    if (me.hidden) {
      const near = player.alive && !player.hidden
        && gap(player.pos, lair) < Math.max(2.5, me.def.aggroRadius * 0.6 * noticeScale(player));
      if (!this.roused && !near && !this.rallied(0, 1)) return true;
      me.hidden = false;
      me.age = 0;
      me.pos = { ...lair };
      this.roused = false;
      this.mode = "chase";
      this.alerted = ALERTED;
      this.path = null;
      return false;
    }
    if (this.mode === "idle" && gap(me.pos, lair) < 1 && me.hp >= me.maxHp) {
      me.hidden = true;
      this.path = null;
      return true;
    }
    return false;
  }

  /** Startled by fire near it (a fearful flyer, a bat): it scatters for a few seconds. */
  startle(): void {
    if (!this.self.def.flyer?.fearsFire || !this.self.alive) return;
    if (this.scared <= 0) this.offTo = null;
    this.scared = 3 + this.rng() * 2;
  }

  /** A floater (a wisp) goes over water and bog as over dry ground. */
  private get over(): boolean {
    return !!this.self.def.floats;
  }

  /** Frightened (a Roar): it runs from the player for `seconds`, then goes home. */
  frighten(seconds: number): void {
    if (!this.self.alive) return;
    this.mode = "flee";
    this.timer = seconds;
    this.path = null;
  }

  /** Called when this NPC is damaged, so it fights back even outside aggro range. (Prey
   *  that turns on it, a goat butting back, does not take it off the hunt.) */
  provoke(by?: Character): void {
    if (by && by.faction !== "player") return;
    // Hurt, it knows where the blow came from, seen or not, near or far, and comes for them
    // even if it had given up a chase and was going home.
    if (this.mode !== "flee") {
      if (this.mode !== "chase") this.path = null;
      this.mode = "chase";
    }
    this.alerted = ALERTED;
    this.sinceHurt = 0;
    this.letGo = 0;
    this.leashed = false;
    this.struck = true;  // hurt from afar, an ambusher comes out after whoever did it
    // A blow from further off than any melee reach is an arrow or a bolt.
    if (by && Math.hypot(by.pos.x - this.self.pos.x, by.pos.y - this.self.pos.y) > GOADED_FROM + this.self.radius + by.radius) this.goaded = true;
    this.hunt?.drop();
  }

  update(dt: number, player: Character, world: World): void {
    const me = this.self;
    me.moveDir = { x: 0, y: 0 };
    me.precise = false;
    if (!me.alive) return;

    const def = me.def;
    const up = this.up;
    this.letGo -= dt;
    // Out of its hours one that vanishes (a wisp at dawn) is simply gone, and comes again at
    // its home when they come round (fading in, as anything appearing does).
    // A spawn told to vanish (rats slipping off into the midden at dawn) finishes a fight first.
    if (def.vanishes || (this.hours.vanishes && (me.hidden || (this.mode !== "chase" && this.mode !== "flee")))) {
      if (!up) {
        if (!me.hidden) {
          me.hidden = true;
          me.pos = { ...this.home };
          me.hp = me.maxHp;
          this.mode = "idle";
          this.path = null;
        }
        return;
      }
      if (me.hidden) {
        me.hidden = false;
        me.age = 0;
      }
    }
    if (def.flyer) {
      this.flyUpdate(dt, player, world);
      return;
    }
    if (this.lair && this.keepLair(player)) return;
    // Awake, it notices from further off and chases further; resting, it is slow to stir.
    const aggro = def.aggroRadius * (up ? 1.4 : 0.6) * noticeScale(player);
    const leash = def.leashRadius * (up ? 1.8 : 1);
    const toPlayer = { x: player.pos.x - me.pos.x, y: player.pos.y - me.pos.y };
    const distPlayer = Math.hypot(toPlayer.x, toPlayer.y);
    const distHome = Math.hypot(me.pos.x - this.home.x, me.pos.y - this.home.y);
    this.timer -= dt;
    this.repath -= dt;
    this.unstickWait -= dt;
    this.alerted -= dt;
    this.sinceHurt += dt;
    this.tactics.tick(dt);
    if (this.pack?.owner === this) this.pack.timer -= dt;
    // Badly hurt, one that knows when it is beaten breaks off and runs.
    if (this.mode === "chase" && def.flees && me.hp < me.maxHp * def.flees) {
      this.mode = "flee";
      this.timer = FLEE_TIME;
      this.path = null;
    }

    // An ambusher lying in wait stirs only for a foe within reach of its strike.
    const waiting = def.lurks?.ambush && !this.struck;
    this.shy -= dt;
    const shy = this.shy > 0 && def.lurks?.shore !== undefined;
    const sees = waiting ? distPlayer <= this.strikeReach(player) : shy ? distPlayer < def.lurks!.shore! : distPlayer < aggro;
    if ((this.mode === "idle" || this.mode === "wander" || this.mode === "hunt") && player.alive && ((sees && this.letGo <= 0) || this.rallied(distHome, leash))) {
      this.hunt?.drop();
      this.mode = "chase";
      this.path = null;
    }
    // A lure is seen from afar, and leads on whoever sees it.
    const lure = def.lures;
    if (lure && (this.mode === "idle" || this.mode === "wander") && player.alive && !player.hidden
      && distPlayer < lure.sight * noticeScale(player) && distHome < leash) {
      this.mode = "lure";
      this.lureTime = 0;
      this.path = null;
    }

    switch (this.mode) {
      case "idle":
      case "wander": {
        me.wantRun = false;
        if (up && this.hunt && this.wild) {
          const prey = this.hunt.update(dt, me, this.home, this.wild, this.pack?.prey ?? null);
          if (prey) {
            this.mode = "hunt";
            if (this.pack) this.pack.prey = prey;
            this.path = null;
            break;
          }
          if (this.hunt.kill) {
            this.byKill(this.hunt.kill, world);
            break;
          }
        }
        if (this.mode === "idle") {
          // A lurker keeps still where it lies in wait.
          if (this.timer <= 0 && !def.lurks) this.choose(world, up);
        } else if (!this.follow() || this.timer <= 0) {
          this.mode = "idle";
          this.timer = up ? 1 + this.rng() * 3 : 4 + this.rng() * 8;
        }
        break;
      }

      case "hunt": {
        const prey = this.hunt && this.wild ? this.hunt.update(dt, me, this.home, this.wild) : null;
        if (!prey) {
          this.mode = "idle";
          this.timer = 0.5;
          this.path = null;
          break;
        }
        const d = Math.hypot(prey.pos.x - me.pos.x, prey.pos.y - me.pos.y);
        // Creeps up at a walk, then rushes; once the quarry bolts, runs it down.
        this.pursue(prey, world, d < RUSH_DIST || prey.wantRun);
        break;
      }

      case "chase": {
        if (!player.alive || (distHome > leash && this.alerted <= 0 && !this.banded(player))) {
          this.giveUp(player);
          break;
        }
        // One that keeps to the water lets a foe go once it is out on dry ground and they are
        // a few metres off, unless they have shot at it.
        const shore = def.lurks?.shore;
        const ashore = world.depthAt(me.pos.x, me.pos.y) < 0.05;
        // Left alone a while out on dry ground, it forgets having been shot at (lurks.bored).
        const bored = def.lurks?.bored;
        if (bored && ashore && this.sinceHurt > bored) {
          this.goaded = false;
          this.alerted = 0;
        }
        if (shore && !this.goaded && ashore && distPlayer > shore) {
          // A last snatch from the bank if it is ready (a lurker's grab), else back to the water.
          if (me.isAttacking || this.tactics.use(player, world, [], (r) => this.crowd(r))) break;
          this.mode = "return";
          this.path = null;
          this.shy = SHORE_SHY;
          break;
        }
        // An ambusher strikes from where it lies before it follows.
        if (waiting) {
          this.ambush(player, world, distPlayer);
          break;
        }
        // A stalker creeps up at a walk, unseen, and runs only at the last.
        this.pursue(player, world, def.runWhenChasing && (!def.stalks || distPlayer < def.stalks));
        break;
      }

      case "lure": {
        this.leadOn(dt, player, world, distPlayer, distHome, aggro, leash);
        break;
      }

      case "flee": {
        me.wantRun = true;
        if (!player.alive || distPlayer > FLEE_FAR || this.timer <= 0) {
          this.mode = "return";
          this.path = null;
          break;
        }
        // Straight away from the player, or aside when that is blocked.
        const away = { x: -toPlayer.x / (distPlayer || 1), y: -toPlayer.y / (distPlayer || 1) };
        const tries = [away, { x: -away.y, y: away.x }, { x: away.y, y: -away.x }];
        me.moveDir = tries.find((v) => world.isClear(me.pos.x + v.x, me.pos.y + v.y, me.radius)) ?? away;
        break;
      }

      case "return": {
        // Given up at its leash, once it has cooled it turns again on a foe who comes near.
        if (this.takesUpAgain(player, distHome, sees, leash)) {
          this.pursue(player, world, def.runWhenChasing && (!def.stalks || distPlayer < def.stalks));
          break;
        }
        // Heading home it mends, unless it is one that never does (a golem).
        if (!def.unmending) me.hp = Math.min(me.maxHp, me.hp + me.maxHp * (def.mends ?? MENDS_HOME) * dt);
        me.wantRun = true;
        if (distHome < 0.5) {
          this.leashed = false;
          this.mode = "idle";
          this.timer = 1;
          this.path = null;
          this.struck = false;  // home again: an ambusher lies in wait anew
          this.goaded = false;
          break;
        }
        if (!this.path || this.repath <= 0) {
          this.repath = 1;
          this.path = this.route(this.home, world, false);
        }
        if (!this.follow()) this.repath = 0;
        break;
      }
    }
    // A lurker sinks out of sight once it is still at home, and surfaces for anything else.
    if (def.lurks) me.lurkWant = this.mode === "idle" && distHome < 1.2 ? 1 : 0;
  }

  /** Done with whoever it was after (a child it has beaten, live.ts): home, and not at anyone's heels for a while. */
  letBe(): void {
    if (this.mode !== "chase") return;
    this.mode = "return";
    this.path = null;
    this.alerted = 0;
    this.leashed = false;
    this.letGo = GIVE_UP_COOL;
  }

  /** Gives up the chase at its leash: home, letting the player be for GIVE_UP_COOL s. */
  private giveUp(player: Character): void {
    this.mode = "return";
    this.path = null;
    this.leashed = player.alive;
    this.letGo = GIVE_UP_COOL;
  }

  /** Heading home after giving up at its leash, cooled, and its foe within notice while it is
   *  back inside its leash: it takes up the chase again (true). */
  private takesUpAgain(player: Character, distHome: number, sees: boolean, leash: number): boolean {
    if (!this.leashed || this.letGo > 0 || !player.alive || player.hidden || !sees || distHome >= leash) return false;
    this.leashed = false;
    this.mode = "chase";
    this.path = null;
    return true;
  }

  /** How far off (centre to centre) it can strike `t` from where it is: its longest attack. */
  private strikeReach(t: Character): number {
    const def = this.self.def;
    return Math.max(def.attack.range, def.alt?.range ?? 0) + this.self.radius + t.radius;
  }

  /** An ambusher, risen: it keeps its place and strikes at `t` when it can (its grab from
   *  afar, its lash close in); once it has struck it may follow. If `t` gets back out of reach
   *  first, it gives up and goes back to lying in wait. */
  private ambush(t: Character, world: World, d: number): void {
    const me = this.self;
    if (me.isAttacking) {
      this.struck = true;
      return;
    }
    const reach = this.strikeReach(t);
    if (d > reach * 1.3) {
      this.mode = "return";
      this.path = null;
      return;
    }
    const to = { x: t.pos.x - me.pos.x, y: t.pos.y - me.pos.y };
    me.face(to);
    if (d <= reach && this.tactics.use(t, world, [], (r) => this.crowd(r))) {
      this.struck = true;
      return;
    }
    const melee = me.def.attack.range + me.radius + t.radius;
    if (d <= melee * 0.9) {
      if (me.cooldown <= 0) {
        me.tryAttack(to);
        this.struck = true;
      }
      return;
    }
    // Too near to grab and too far to lash: it closes the last step or two.
    if (d <= reach) this.pursue(t, world, false);
  }

  /** In a band (Pack.band) whose fight goes on: another of it is fighting, and the foe is
   *  not too far from home. */
  private banded(foe: Character): boolean {
    const p = this.pack;
    if (!p?.band || !p.members) return false;
    if (Math.hypot(foe.pos.x - this.home.x, foe.pos.y - this.home.y) > BAND_LEASH) return false;
    return p.members.some((b) => b !== this && b.self.alive && b.mode === "chase");
  }

  /** A packmate near it is fighting the player (or its leader is, from further off); in a
   *  band, any of it anywhere. */
  private rallied(distHome: number, leash: number): boolean {
    if (this.pack?.band) return this.pack.members?.some((b) => b !== this && b.self.alive && b.mode === "chase") ?? false;
    if (!this.pack?.members || distHome > leash) return false;
    const me = this.self;
    return this.pack.members.some((b) => {
      if (b === this || b.mode !== "chase" || !b.self.alive) return false;
      const d = Math.hypot(b.self.pos.x - me.pos.x, b.self.pos.y - me.pos.y);
      return d < (b.self.def.leader ? RALLY_LEADER : RALLY);
    });
  }

  /** The pack's living leader, if it has one and it is not this one. */
  private get leader(): Brain | null {
    const l = this.pack?.members?.find((b) => b.self.def.leader && b.self.alive);
    return l && l !== this ? l : null;
  }

  /** Somewhere to go while idle: by night with the pack, roaming; by day, a step or two
   *  about where it lies up, now and then. A band with a chief keeps close about it. */
  private choose(world: World, up: boolean): void {
    const me = this.self;
    let goal: Vec2;
    const pack = this.pack;
    const leader = this.leader;
    if (this.lair) {
      // Back to its lair, to lie in wait.
      goal = { ...this.lair };
    } else if (leader) {
      const a = this.rng() * Math.PI * 2;
      const r = 1.5 + this.rng() * 2.5;
      goal = { x: leader.self.pos.x + Math.cos(a) * r, y: leader.self.pos.y + Math.sin(a) * r };
    } else if (up && pack) {
      if (!pack.goal || pack.timer <= 0) {
        pack.goal = this.roamGoal(world);
        pack.owner = this;
        pack.timer = ROAM_TIME[0] + this.rng() * (ROAM_TIME[1] - ROAM_TIME[0]);
      }
      const a = this.rng() * Math.PI * 2;
      const r = 1 + this.rng() * 2.5;
      goal = { x: pack.goal.x + Math.cos(a) * r, y: pack.goal.y + Math.sin(a) * r };
    } else {
      const far = Math.hypot(me.pos.x - this.home.x, me.pos.y - this.home.y) > 6;
      if (!up && !far && this.rng() < 0.6) {
        this.timer = 5 + this.rng() * 8;
        return;
      }
      const a = this.rng() * Math.PI * 2;
      const r = up ? 2 + this.rng() * 8 : 0.5 + this.rng() * 1.5;
      goal = { x: this.home.x + Math.cos(a) * r, y: this.home.y + Math.sin(a) * r };
    }
    this.path = world.isClear(goal.x, goal.y, me.radius, true, this.over) ? world.findPath(me.pos, goal, me.radius, this.over, me.def.paces) : null;
    this.mode = this.path ? "wander" : "idle";
    this.timer = this.path ? 20 : 1 + this.rng() * 2;
  }

  /** A clear place within ROAM of home that can be walked to. */
  private roamGoal(world: World): Vec2 {
    const smell = this.hunt?.prowling && this.wild ? this.hunt.scent(this.self, this.home, this.wild) : null;
    if (smell && world.onGround(smell.x, smell.y) && world.isClear(smell.x, smell.y, 0.6)) return smell;
    for (let i = 0; i < 8; i++) {
      const a = this.rng() * Math.PI * 2;
      const roam = this.hunt?.prowling ? Math.max(ROAM, this.hunt.def.range * 0.8) : ROAM;
      const r = roam * (0.3 + this.rng() * 0.7);
      const g = { x: this.home.x + Math.cos(a) * r, y: this.home.y + Math.sin(a) * r };
      if (world.onGround(g.x, g.y) && world.isClear(g.x, g.y, 0.6) && world.findPath(this.self.pos, g, this.self.radius)) return g;
    }
    return { ...this.home };
  }

  /** Stays by its kill while it eats. */
  private byKill(kill: Character, world: World): void {
    const me = this.self;
    const d = Math.hypot(kill.pos.x - me.pos.x, kill.pos.y - me.pos.y);
    this.mode = "idle";
    if (d < 1.1) {
      this.path = null;
      me.face({ x: kill.pos.x - me.pos.x, y: kill.pos.y - me.pos.y });
      return;
    }
    if (!this.path || this.repath <= 0) {
      this.repath = 1;
      this.path = world.lineClear(me.pos, kill.pos, me.radius) ? [{ ...kill.pos }] : world.findPath(me.pos, kill.pos, me.radius);
    }
    this.follow();
  }

  /** Goes for `t` and strikes when in reach. An archer shoots from where it stands once it
   *  has a clear line, and between shots backs off from a foe that comes too close. */
  private pursue(t: Character, world: World, run: boolean): void {
    const me = this.self;
    const to = { x: t.pos.x - me.pos.x, y: t.pos.y - me.pos.y };
    const d = Math.hypot(to.x, to.y);
    if (me.charging) return;
    const shot = me.def.attack.shot;
    const casts = this.tactics.caster;
    if ((shot || casts) && d > 0.01 && d < ARCHER_SPACE && me.cooldown > 0 && !me.isAttacking) {
      const away = { x: me.pos.x - (to.x / d) * 0.8, y: me.pos.y - (to.y / d) * 0.8 };
      if (world.isClear(away.x, away.y, me.radius)) {
        me.wantRun = false;
        me.moveDir = { x: -to.x / d, y: -to.y / d };
        return;
      }
    }
    // Its tricks: a second attack, a charge, a spell.
    const band = (this.pack?.members ?? []).filter((b) => b !== this).map((b) => b.self);
    if (this.tactics.use(t, world, band, (r) => this.crowd(r))) return;
    const melee = me.def.attack.range + me.radius + t.radius;
    // A caster stands off at spell's reach and waits for its spells; one close enough it strikes.
    if (casts && d > melee * 0.9 && d <= casts * 0.8 && world.lineClear(me.pos, t.pos, 0.05)) {
      if (!me.isAttacking) me.face(to);
      return;
    }
    const reach = shot ? shot.range * 0.75 : melee;
    // Biting on the run at a foe running away; not ready to bite, it keeps up with them.
    const fleeing = !shot && t.speed > FLEEING;
    if (fleeing && runBite(me, t, d, world)) return;
    if (d <= reach * 0.9 && (!shot || world.lineClear(me.pos, t.pos, 0.05)) && !fleeing) {
      // In reach: stop, face, and swing when the cooldown allows. Never turn mid-swing:
      // committing to a direction is what makes the wind-up dodgeable.
      if (!me.isAttacking) {
        me.face(to);
        if (me.cooldown <= 0) me.tryAttack(to);
      }
      return;
    }
    me.wantRun = run || !!this.pack?.band || fleeing;
    // An archer with a run_attack clip looses on the run, once in range with a clear line.
    if (shot && me.running && me.cooldown <= 0 && d <= shot.range * 0.95 && me.anim.hasState(`run_${me.attack.state}`)
      && world.lineClear(me.pos, t.pos, 0.05)) {
      me.tryAttack(to);
      return;
    }
    const goal = this.flank(t, d, world) ?? t.pos;
    // Caught on a rock: search a way round now, and walk it exactly (no zigzag) until free.
    const stuck = me.stuckTime > STUCK_REPATH;
    if (stuck && this.unstickWait <= 0) {
      this.unstickWait = 0.6;
      this.path = this.route(goal, world, false);
      this.repath = 0.8;
    } else if (this.repath <= 0 || !this.path) {
      this.repath = 0.4 + this.rng() * 0.2;
      this.path = this.route(goal, world, true);
    }
    if (this.unstickWait > 0) me.precise = true;
    this.follow();
  }

  /** In a band, a melee fighter still some way off makes for its own side of the foe, so they
   *  come at them from every side. */
  private flank(t: Character, d: number, world: World): Vec2 | null {
    const p = this.pack;
    if (!p?.band || !p.members || this.self.def.attack.shot || this.tactics.caster || d < FLANK_NEAR) return null;
    const fighters = p.members.filter((b) => b.self.alive && !b.self.def.attack.shot && !b.tactics.caster);
    const i = fighters.indexOf(this);
    if (i < 0 || fighters.length < 2) return null;
    // From the side it is coming from, turned a little more or less by its place, so the band
    // fans out round the foe rather than queueing up behind one another.
    const a = Math.atan2(this.self.pos.y - t.pos.y, this.self.pos.x - t.pos.x) + ((i % 5) - 2) * 0.55;
    const g = { x: t.pos.x + Math.cos(a) * FLANK, y: t.pos.y + Math.sin(a) * FLANK };
    return world.onGround(g.x, g.y) && world.isClear(g.x, g.y, this.self.radius) ? g : null;
  }

  /** A way to a point that keeps STEER_ROOM clear of rocks and walls where there is room,
   *  and squeezes by at the body's own width where there is not. Straight there when the
   *  line is clear (`direct`), unless it has its own paces in water and on land (a leech),
   *  which always searches, to keep to the water where that is the quicker way round. */
  private route(goal: Vec2, world: World, direct: boolean): Vec2[] | null {
    const me = this.self;
    const wide = me.radius + STEER_ROOM;
    if (direct && !me.def.paces && world.lineClear(me.pos, goal, wide, this.over)) return [{ ...goal }];
    return world.findPath(me.pos, goal, wide, this.over, me.def.paces)
      ?? world.findPath(me.pos, goal, me.radius, this.over, me.def.paces);
  }

  // ---------------------------------------------------------------- flyers

  /** Flies toward a point (straight, over everything), jinking if it is erratic. Sends `fly`
   *  to an always-flying creature (a bat) at rest. Returns the distance left. */
  private flyTo(goal: Vec2, world: World): number {
    const me = this.self;
    const f = me.def.flyer!;
    const to = { x: goal.x - me.pos.x, y: goal.y - me.pos.y };
    const d = Math.hypot(to.x, to.y);
    if (d < 0.25) return d;
    if (f.always && me.anim.state === "idle") me.anim.send("fly");
    if (me.anim.state !== "fly") return d;
    let a = Math.atan2(to.y, to.x);
    if (f.erratic) a += this.jink;
    const dir = { x: Math.cos(a), y: Math.sin(a) };
    if (!world.onGround(me.pos.x + dir.x, me.pos.y + dir.y)) {
      me.moveDir = { x: to.x / d, y: to.y / d };
    } else me.moveDir = dir;
    return d;
  }

  /** Stops flying about: a bat hovers; a wyvern in the air keeps circling. */
  private hover(): void {
    const me = this.self;
    if (me.def.flyer!.always && me.anim.state === "fly") me.anim.send("hover");
  }

  /** A flying monster's turn (see the modes above). */
  private flyUpdate(dt: number, player: Character, world: World): void {
    const me = this.self;
    const def = me.def;
    const f = def.flyer!;
    const up = this.up;
    this.timer -= dt;
    this.repath -= dt;
    this.alerted -= dt;
    this.tactics.tick(dt);
    this.offFor -= dt;
    this.scared -= dt;
    this.swoopWait -= dt;
    this.jinkIn -= dt;
    if (this.jinkIn <= 0) {
      this.jinkIn = 0.25 + this.rng() * 0.4;
      this.jink = (this.rng() * 2 - 1) * (f.erratic ?? 0);
    }
    if (me.isAttacking || me.charging) return;
    const state = me.anim.state;
    if (state === "land") this.landing = true;
    if (state === "take_off" || state === "land") return;  // plays in place
    const toPlayer = { x: player.pos.x - me.pos.x, y: player.pos.y - me.pos.y };
    const dist = Math.hypot(toPlayer.x, toPlayer.y);
    const distHome = Math.hypot(me.pos.x - this.home.x, me.pos.y - this.home.y);
    const aggro = def.aggroRadius * (up ? 1.4 : 0.6) * noticeScale(player);
    const leash = def.leashRadius * (up ? 1.8 : 1);

    // Fire about: scatter away from the player for a while.
    if (this.scared > 0) {
      if (!this.offTo) {
        const a = Math.atan2(-toPlayer.y, -toPlayer.x) + (this.rng() - 0.5);
        this.offTo = { x: me.pos.x + Math.cos(a) * 8, y: me.pos.y + Math.sin(a) * 8 };
      }
      if (this.flyTo(this.offTo, world) < 0.6) this.offTo = null;
      return;
    }
    // Down again: the landing blow (a dragon's slam), at once.
    if (this.landing && !me.flying) {
      this.landing = false;
      if (f.landing && me.tryAlt(f.landing, toPlayer, 0)) return;
    }
    // A wyvern's flights: it takes off as its blood runs (75%, 50%, 25%). Below groundBelow
    // it stays down for good (a dragon at bay).
    if (f.takeOffAt) {
      const atBay = !!f.groundBelow && me.hp < me.maxHp * f.groundBelow;
      if (atBay && me.flying) this.airLeft = 0;
      const next = f.takeOffAt[this.flights];
      if (next !== undefined && !atBay && me.hp < me.maxHp * next && !me.flying && me.anim.accepts("take_off")) {
        this.flights++;
        this.airLeft = f.airTime ?? 15;
        this.swoopWait = 2;
        this.mode = "chase";
        me.anim.send("take_off");
        return;
      }
      if (!me.flying) {
        this.groundFight(dt, player, world, dist, distHome, aggro, leash);
        return;
      }
      this.airLeft -= dt;
      if (this.airLeft <= 0 && state === "fly") {
        // Down again, somewhere it can stand.
        if (world.isClear(me.pos.x, me.pos.y, me.radius)) {
          me.anim.send("land");
          return;
        }
        this.flyTo(player.pos, world);
        return;
      }
      this.wheelAndSwoop(player, world, dist);
      return;
    }
    // Always on the wing (a bat).
    const leaves = f.shunsLight && this.wild?.lit;
    if (this.mode === "chase" && (!player.alive || player.hidden || leaves || (distHome > leash && this.alerted <= 0))) {
      if (player.alive && !player.hidden && !leaves) this.giveUp(player);
      else this.mode = "return";
      this.offTo = null;
    }
    if (this.mode === "return" && !leaves) this.takesUpAgain(player, distHome, dist < aggro, leash);
    if ((this.mode === "idle" || this.mode === "wander") && player.alive && !player.hidden && !leaves && dist < aggro && this.letGo <= 0) {
      this.mode = "chase";
      this.offFor = 0;
    }
    if (this.mode === "chase") {
      if (this.offFor > 0 && this.offTo) {
        // Wheeling away after a bite, before it comes in again.
        if (this.flyTo(this.offTo, world) < 0.6) this.offTo = null;
        return;
      }
      const reach = def.attack.range + me.radius + player.radius;
      if (dist <= reach * 0.9) {
        this.hover();
        me.face(toPlayer);
        if (me.cooldown <= 0 && me.tryAttack(toPlayer)) {
          const climb = f.climb ?? [1, 2];
          this.offFor = climb[0] + this.rng() * (climb[1] - climb[0]);
          const a = Math.atan2(-toPlayer.y, -toPlayer.x) + (this.rng() - 0.5) * 2;
          const r = (f.wheel ?? 5) * (0.6 + this.rng() * 0.6);
          this.offTo = { x: me.pos.x + Math.cos(a) * r, y: me.pos.y + Math.sin(a) * r };
        }
        return;
      }
      this.flyTo(player.pos, world);
      return;
    }
    if (this.mode === "return") {
      if (this.flyTo(this.home, world) < 1) {
        this.leashed = false;
        this.mode = "idle";
        this.timer = 1;
      }
      return;
    }
    // Flitting about home.
    if (this.mode === "wander" && this.offTo) {
      if (this.flyTo(this.offTo, world) < 0.6 || this.timer <= 0) {
        this.offTo = null;
        this.mode = "idle";
        this.timer = 0.5 + this.rng() * 2;
      }
      return;
    }
    this.hover();
    if (this.timer <= 0) {
      const a = this.rng() * Math.PI * 2;
      const r = 1 + this.rng() * (up ? 6 : 2);
      const g = { x: this.home.x + Math.cos(a) * r, y: this.home.y + Math.sin(a) * r };
      if (world.onGround(g.x, g.y)) {
        this.offTo = g;
        this.mode = "wander";
        this.timer = 4;
      } else this.timer = 1;
    }
  }

  /** A ground fighter between flights: the usual chase, strike and return. */
  private groundFight(dt: number, player: Character, world: World, dist: number, distHome: number, aggro: number, leash: number): void {
    const me = this.self;
    if ((this.mode === "idle" || this.mode === "wander") && player.alive && dist < aggro && this.letGo <= 0) this.mode = "chase";
    if (this.mode === "return") this.takesUpAgain(player, distHome, dist < aggro, leash);
    if (this.mode === "chase") {
      if (!player.alive || (distHome > leash && this.alerted <= 0)) {
        this.giveUp(player);
        return;
      }
      this.pursue(player, world, false);
      return;
    }
    if (this.mode === "return") {
      me.wantRun = false;
      if (!me.def.unmending) me.hp = Math.min(me.maxHp, me.hp + me.maxHp * 0.05 * dt);
      if (distHome < 1) {
        this.leashed = false;
        this.mode = "idle";
        this.timer = 2;
        this.path = null;
        return;
      }
      if (!this.path || this.repath <= 0) {
        this.repath = 1;
        this.path = world.findPath(me.pos, this.home, me.radius);
      }
      if (!this.follow()) this.repath = 0;
      return;
    }
    if (this.mode === "wander") {
      if (!this.follow() || this.timer <= 0) {
        this.mode = "idle";
        this.timer = 3 + this.rng() * 5;
      }
      return;
    }
    if (this.timer <= 0) this.choose(world, this.up);
  }

  /** In the air (a wyvern): circles its foe out of reach, and swoops on them now and then. */
  private wheelAndSwoop(player: Character, world: World, dist: number): void {
    const me = this.self;
    const f = me.def.flyer!;
    const sw = f.swoop;
    const to = { x: player.pos.x - me.pos.x, y: player.pos.y - me.pos.y };
    const gapTo = dist - me.radius - player.radius;
    if (sw?.leap && this.swoopWait <= 0 && player.alive && gapTo >= sw.leap.from && gapTo <= sw.leap.to) {
      if (me.tryAlt(sw, to, gapTo - sw.range * 0.5)) {
        this.swoopWait = sw.every[0] + this.rng() * (sw.every[1] - sw.every[0]);
        return;
      }
    }
    // Round the foe at about seven metres: along the circle, drawn in or out to its radius.
    const ring = 7;
    const d = dist || 1;
    const out = { x: -to.x / d, y: -to.y / d };
    const along = { x: -out.y, y: out.x };
    const pull = (d - ring) / ring;
    const goal = { x: me.pos.x + along.x * 3 - out.x * pull * 3, y: me.pos.y + along.y * 3 - out.y * pull * 3 };
    this.flyTo(goal, world);
  }

  /** How bad the ground is here for someone on foot, 0 to 1: deep water, bog, or near a mire
   *  toad (or another lurking thing a wisp might lead you to). */
  private badness(world: World, p: Vec2): number {
    if (!world.onGround(p.x, p.y)) return 0;
    let bad = world.depthAt(p.x, p.y) > 0.4 ? 1 : world.speedAt(p.x, p.y) < 0.8 ? 0.6 : 0;
    for (const { c } of this.wild?.creatures() ?? []) {
      if (c.alive && (c.def.sheet === "mire_toad" || c.def.sheet === "bog_lurker" || c.def.sheet === "giant_leech") && gap(c.pos, p) < 5) bad = Math.max(bad, 1);
    }
    return bad;
  }

  /** Leading the player astray (defs.ts, lures): keeps about `ahead` metres in front of them,
   *  drifting toward worse ground and never far from home, until they are in it, come too
   *  close, or it tires of the game; then it turns on them. */
  private leadOn(dt: number, player: Character, world: World, dist: number, distHome: number, aggro: number, leash: number): void {
    const me = this.self;
    const lure = me.def.lures!;
    this.lureTime += dt;
    me.wantRun = false;
    if (!player.alive || player.hidden || dist > lure.sight * 1.6) {
      this.mode = "idle";
      this.timer = 1;
      return;
    }
    if (distHome > leash) {
      this.mode = "return";
      this.path = null;
      return;
    }
    if (dist < aggro || this.lureTime > lure.patience || this.badness(world, player.pos) >= 0.6) {
      this.mode = "chase";
      this.path = null;
      return;
    }
    const to = { x: player.pos.x - me.pos.x, y: player.pos.y - me.pos.y };
    if (dist > lure.ahead + 2) {
      // Waits, bobbing, for them to come on.
      me.face(to);
      return;
    }
    // Away from the player, toward the worst ground about, and not too far from home.
    if (this.repath <= 0 || !this.path) {
      this.repath = 0.7;
      const away = Math.atan2(-to.y, -to.x);
      let best: Vec2 | null = null;
      let bestScore = -Infinity;
      for (let i = 0; i < 9; i++) {
        const a = away + (i - 4) * 0.35;
        const g = { x: me.pos.x + Math.cos(a) * 3, y: me.pos.y + Math.sin(a) * 3 };
        if (!world.onGround(g.x, g.y) || !world.isClear(g.x, g.y, me.radius, true, true)) continue;
        const score = Math.cos(a - away) + this.badness(world, g) * 1.5 - Math.max(0, gap(g, this.home) - leash * 0.6) * 0.3
          + this.rng() * 0.2;
        if (score > bestScore) {
          bestScore = score;
          best = g;
        }
      }
      this.path = best ? [best] : null;
    }
    if (!this.follow()) me.face(to);
  }

  /** How many of the player's side (the player and the party) are within `r` metres. */
  private crowd(r: number): number {
    const me = this.self;
    const near = (c: Character) => c.alive && Math.hypot(c.pos.x - me.pos.x, c.pos.y - me.pos.y) <= r + c.radius;
    return (this.wild?.side() ?? []).filter(near).length;
  }

  /** Steers along the current path. Returns false when there's nothing left to follow. */
  private follow(): boolean {
    const me = this.self;
    while (this.path && this.path.length > 0) {
      const wp = this.path[0];
      const dx = wp.x - me.pos.x;
      const dy = wp.y - me.pos.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.15) {
        this.path.shift();
        continue;
      }
      me.moveDir = { x: dx / d, y: dy / d };
      return true;
    }
    this.path = null;
    return false;
  }
}

// ------------------------------------------------------------------ animals
//
// A neutral animal (defs.ts, AnimalDef):
//
//   idle → wander / act   — mill about near home, grazing or pecking now and then
//     ↓ the player comes within fleeRadius (skittish), or it was hurt (any temperament, from
//       any distance: an arrow from afar frightens it as much as a blow)
//   flee                  — run away from the player (or whoever hurt it); birds take off and fly instead
//   air                   — flying to a landing place, then land
//   fight                 — hurt animals with an attack (not calm ones): chase and bite or
//                           butt whoever hurt them for a while, then calm down
//   hunt                  — a predator awake and hungry: stalk prey, run it down, stay by
//                           the kill (prey run from a hunter as from the player)
//
// Animals never start a fight with the player. A hurt calm animal bolts for a few seconds;
// a shy hunter (a fox) bolts too rather than fight.
//
// Animals keep hours (defs.ts, Activity). Out of them they rest: one with a den walks there
// and goes to ground, hidden until its hours come round; others stand about near home,
// hardly stirring, and notice the player from nearer.

type AnimalMode = "idle" | "wander" | "act" | "flee" | "air" | "fight" | "hunt";

/** Seconds a hurt animal stays frightened, and a defensive one stays angry. */
const ALARM_TIME = 8;
const FIGHT_TIME = 10;
/** Seconds a farm dog keeps after someone who hurt its stock (AnimalBrain.defend), and how far
 *  from home it will chase them. */
const GUARD_TIME = 30;
const GUARD_LEASH = 70;
/** How far a fleeing animal runs before choosing again, and a frightened bird flies, metres. */
const FLEE_DIST = 9;
const FLIGHT_DIST = 14;
/** How far an animal runs for a den to hide in, metres; how long it lies low in one at least,
 *  seconds; and how far off the danger must be before it comes out. */
const COVER_REACH = 25;
const LIE_LOW: [number, number] = [20, 45];
const COVER_CLEAR = 16;
/** How much nearer a resting animal lets the player come before it notices. */
const DOZING = 0.6;
/** Prey notice a hunter this far off (at least), and a hunter creeping at a walk from this
 *  share of it. */
const WARY = 6;
const CREEPING = 0.55;

export class AnimalBrain implements NpcBrain {
  mode: AnimalMode = "idle";
  private timer = 0;
  private path: Vec2[] | null = null;
  private repath = 0;
  /** Seconds left of fright (after being hurt) or of anger (defensive animals). */
  private alarm = 0;
  private anger = 0;
  /** Seconds it stays soothed (the Soothe Beast spell): no fear of the player, no anger. */
  private soothed = 0;
  /** Whoever hurt it last, run from while frightened. */
  private scare: Character | null = null;
  private flightGoal: Vec2 | null = null;
  private act: string | null = null;
  /** Set while the player talks with it: it stands, faces them, and gestures (the talk
   *  state) for `speaking` seconds after each thing it says. */
  listening: { speaking: number } | null = null;
  /** The spawn's own habits, over the kind's: how far it wanders, and what it does. */
  keep: { wander?: number; acts?: string[] } = {};
  /** Somewhere to walk to first (a person's next spot, or the way out of the map): walked to
   *  calmly, then cleared, and `arrived` set. */
  goal: Vec2 | null = null;
  arrived = false;
  /** Seconds spent walking to the goal, and paths to it that could not be found. */
  travelled = 0;
  lost = 0;
  /** Asleep (in bed): does nothing at all until woken. */
  asleep = false;
  /** Seated (on a stool or bench): stays put, and chats now and then if its acts include
   *  talk; in conversation it talks seated. */
  seated = false;
  wild: Wild | null = null;
  /** Where it goes to ground out of its hours (its spawn's den), and whether it is in there. */
  den: Vec2 | null = null;
  denned = false;
  private toDen = false;
  /** A den it is running for to hide in (defs.ts, dens), and the one it is lying low in. */
  private cover: DenSpot | null = null;
  private hiding: DenSpot | null = null;
  private lieLow = 0;
  private coverLook = 0;
  /** Whom it fights back against (whoever hurt it last; the player if nobody). */
  foe: Character | null = null;
  /** How far from home it follows its foe in this fight: further than its leash when the
   *  blow came from afar, so it can reach whoever struck it. */
  private fightLeash = 0;
  /** It has struck in this fight (defs.ts, strikes: it makes off once the strike is done). */
  private struck = false;
  private readonly hunt: Hunt | null;
  /** Hours its day runs early or late, so its kind do not all stir on the stroke. */
  private readonly lag: number;

  constructor(
    readonly self: Character,
    public home: Vec2,
    private readonly rng: () => number,
  ) {
    this.timer = 1 + rng() * 4;
    this.hunt = self.def.hunts ? new Hunt(self.def.hunts, rng) : null;
    this.lag = (rng() - 0.5) * 1.2;
    this.tactics = new Tactics(self, rng);
  }

  /** Its second attack and charge, if it has them (a boar's charge). */
  private readonly tactics: Tactics;

  /** Up and about at this hour (defs.ts, Activity). */
  get up(): boolean {
    return awake(this.self.def.active, (this.wild?.hour ?? 12) - this.lag);
  }

  get hunting(): boolean {
    return this.mode === "hunt";
  }

  get target(): Character | null {
    if (this.mode === "fight") return this.foe;
    return this.mode === "hunt" ? (this.hunt?.prey ?? null) : null;
  }

  /** Just spawned: out of its hours, it starts in its den. */
  settle(): void {
    if (this.den && !this.up) {
      this.self.pos = { ...this.den };
      this.goToGround();
    }
  }

  private goToGround(): void {
    // Wherever it slipped into cover, it comes out of its den next time.
    if (this.den) this.self.pos = { ...this.den };
    this.denned = true;
    this.self.hidden = true;
    this.toDen = false;
    this.goal = null;
    this.arrived = false;
    this.path = null;
    this.mode = "idle";
    this.hunt?.drop();
  }

  /** Its hours have come: out of the den (fading in, as anything appearing does). */
  private emerge(): void {
    this.denned = false;
    this.self.hidden = false;
    this.self.age = 0;
    this.mode = "idle";
    this.timer = 1 + this.rng() * 3;
  }

  private get kind() {
    return this.self.def.animal!;
  }

  /** Swimmers (ducks, otters) may wander, flee, and land on water too. */
  private get swim(): boolean {
    return this.kind.swims;
  }

  /** At ease: not frightened, fleeing, fighting or flying, so it will stop to talk. */
  get calm(): boolean {
    return this.alarm <= 0 && this.mode !== "flee" && this.mode !== "fight" && this.mode !== "air";
  }

  /** Fights back when it can, otherwise bolts, however far off whoever hurt it is. */
  provoke(by?: Character): void {
    this.soothed = 0;
    this.hunt?.drop();
    const shy = this.kind.temperament === "skittish" && !!this.self.def.hunts;
    const canFight = this.kind.temperament !== "calm" && !shy && this.self.def.attack.damage[1] > 0;
    if (canFight) {
      this.anger = FIGHT_TIME;
      this.mode = "fight";
      this.foe = by ?? null;
      const far = by ? Math.hypot(by.pos.x - this.home.x, by.pos.y - this.home.y) + 6 : 0;
      this.fightLeash = Math.max(this.self.def.leashRadius, far);
    } else {
      this.alarm = ALARM_TIME;
      this.scare = by ?? null;
    }
    this.path = null;
  }

  /** A farm dog (defs.ts, guards) whose stock someone has hurt, or one of a pack (packs) whose packmate they
   *  have: it goes for them, and keeps after them a good while and a good way. Returns whether it did. */
  defend(foe: Character): boolean {
    const me = this.self;
    if (!me.alive || me.hidden || this.asleep || this.seated || me.def.attack.damage[1] <= 0) return false;
    const fresh = this.mode !== "fight" || this.foe !== foe;
    this.soothed = 0;
    this.alarm = 0;
    this.hunt?.drop();
    this.anger = GUARD_TIME;
    this.mode = "fight";
    this.foe = foe;
    this.fightLeash = Math.max(GUARD_LEASH, Math.hypot(foe.pos.x - this.home.x, foe.pos.y - this.home.y) + 10);
    this.goal = null;
    if (fresh) this.path = null;
    return fresh;
  }

  /** Calms it for a while (a spell): it stops fighting or running, and lets the player near. */
  soothe(seconds: number): void {
    this.soothed = seconds;
    this.anger = 0;
    this.alarm = 0;
    this.scare = null;
    if (this.mode === "fight" || this.mode === "flee") {
      this.mode = "idle";
      this.timer = 1;
    }
    this.path = null;
  }

  /** Sets off for somewhere: a new spot, or a way out. */
  goTo(goal: Vec2): void {
    this.goal = { ...goal };
    this.arrived = false;
    this.travelled = 0;
    this.lost = 0;
    this.path = null;
    this.repath = 0;
  }

  update(dt: number, player: Character, world: World): void {
    const me = this.self;
    me.moveDir = { x: 0, y: 0 };
    me.precise = false;
    if (!me.alive || this.asleep) return;
    if (this.denned) {
      if (this.up) this.emerge();
      else return;
    }
    if (this.hiding && this.keepHidden(dt, player)) return;
    this.timer -= dt;
    this.repath -= dt;
    this.tactics.tick(dt);
    if (me.charging) return;
    this.alarm = Math.max(0, this.alarm - dt);
    this.anger = Math.max(0, this.anger - dt);
    this.soothed = Math.max(0, this.soothed - dt);
    if (this.listening) this.listening.speaking -= dt;

    const state = me.anim.state;
    if (state === "take_off" || state === "land") return; // plays in place
    if (state === "fly") {
      this.fly(world);
      return;
    }
    if (this.mode === "air") this.mode = "idle"; // landed

    if (this.seated) {
      this.sit();
      return;
    }
    if (this.listening && this.alarm <= 0 && this.mode !== "fight") {
      this.listen(player);
      return;
    }

    const away = { x: me.pos.x - player.pos.x, y: me.pos.y - player.pos.y };
    const dist = Math.hypot(away.x, away.y);
    // One that keeps a den (a bear) goes for anyone who comes too near it while it is up.
    const ground = me.def.territory;
    if (ground && this.mode !== "fight" && this.alarm <= 0 && this.soothed <= 0 && this.up && player.alive && !player.hidden
      && Math.hypot(player.pos.x - this.home.x, player.pos.y - this.home.y) < ground) {
      this.provoke(player);
    }
    // An adder strikes at whoever treads too near it (a sneaking foot gets nearer).
    const strikes = me.def.strikes;
    if (strikes && this.mode !== "fight" && this.alarm <= 0 && this.soothed <= 0 && this.up && player.alive && !player.hidden
      && dist < strikes * (player.sneaking ? 0.6 : 1)) {
      this.provoke(player);
      this.struck = false;
    }
    // Having struck, it slips away rather than fight on.
    if (strikes && this.mode === "fight") {
      if (me.isAttacking) this.struck = true;
      else if (this.struck) {
        this.struck = false;
        this.alarm = ALARM_TIME;
        this.scare = this.foe ?? player;
        this.anger = 0;
        this.mode = "idle";
        this.foe = null;
      }
    }
    // Badly hurt, it gives up the fight and makes off.
    if (this.mode === "fight" && me.def.flees && me.hp < me.maxHp * me.def.flees) {
      this.alarm = ALARM_TIME * 2;
      this.scare = this.foe ?? player;
      this.anger = 0;
      this.mode = "idle";
      this.foe = null;
    }
    if (this.mode === "fight") {
      const foe = this.foe?.alive ? this.foe : player;
      if (this.anger > 0 && foe.alive && !foe.hidden && Math.hypot(me.pos.x - this.home.x, me.pos.y - this.home.y) < Math.max(this.fightLeash, me.def.leashRadius)) {
        this.fight(foe, world);
        return;
      }
      this.mode = "idle";
      this.foe = null;
      this.timer = 1;
    }

    const up = this.up;
    const hurt = this.alarm > 0;
    // A hunter about: run from it (or fly), whatever the temperament.
    const danger = hurt ? null : this.danger();
    if (danger) {
      const off = { x: me.pos.x - danger.pos.x, y: me.pos.y - danger.pos.y };
      const d = Math.hypot(off.x, off.y);
      if (this.kind.flies && me.anim.accepts("take_off")) {
        this.flightGoal = this.landingPlace(world, off, d);
        if (this.flightGoal) {
          me.anim.send("take_off");
          this.mode = "air";
          return;
        }
      }
      this.flee(world, off, d);
      return;
    }

    const frightened = this.alarm > 0 || (this.kind.temperament === "skittish" && this.soothed <= 0);
    // Once running it keeps going well past fleeRadius, so it does not stop and start at the edge.
    // Hurt, it runs for as long as the fright lasts, from whoever hurt it, however far off.
    // Resting, it lets the player come nearer.
    const reach = this.kind.fleeRadius * (this.mode === "flee" ? 1.6 : noticeScale(player) * (up ? 1 : DOZING));
    const threat = hurt && this.scare?.alive ? this.scare : player;
    if (threat !== player) {
      away.x = me.pos.x - threat.pos.x;
      away.y = me.pos.y - threat.pos.y;
    }
    if (threat.alive && frightened && (hurt || dist < reach)) {
      if (this.kind.flies && me.anim.accepts("take_off")) {
        this.flightGoal = this.landingPlace(world, away, dist);
        if (this.flightGoal) {
          me.anim.send("take_off");
          this.mode = "air";
          return;
        }
      }
      this.flee(world, away, dist);
      return;
    }
    if (this.mode === "flee") {
      this.mode = "idle";
      this.path = null;
      this.cover = null;
      this.timer = 1 + this.rng() * 2;
    }

    me.wantRun = false;
    if (this.den) {
      if (up && this.toDen) {
        // Its hours came round on the way home: back to it.
        this.toDen = false;
        this.goal = null;
      } else if (!up && Math.hypot(me.pos.x - this.den.x, me.pos.y - this.den.y) < 1) {
        // At the mouth (another may be in the way of the very spot): in it goes.
        this.goToGround();
        return;
      } else if (!up && !this.goal) {
        this.toDen = true;
        this.goTo(this.den);
      } else if (this.toDen && (this.lost > 4 || this.travelled > 90
        || (me.stuckTime > 1 && Math.hypot(me.pos.x - this.den.x, me.pos.y - this.den.y) < 3))) {
        // No way home to be found (or something in the way at the mouth): it slips into
        // cover where it is.
        this.goToGround();
        return;
      }
    }
    // Far out when its hours end, it lopes home rather than strolls.
    if (this.toDen && this.den) me.wantRun = Math.hypot(me.pos.x - this.den.x, me.pos.y - this.den.y) > 10;
    if (this.hunt && up && this.wild && !this.goal && this.soothed <= 0 && this.stalk(dt, world)) return;
    if (this.mode === "hunt") {
      this.mode = "idle";
      this.path = null;
      this.timer = 0.5;
    }
    if (this.goal) {
      this.travel(world, dt);
      return;
    }
    switch (this.mode) {
      case "act":
        // A one-shot (peck) ends by itself; a loop (graze) is stopped when its time is up.
        if (me.anim.state !== this.act) this.mode = "idle";
        else if (this.timer <= 0) {
          me.anim.send("stop");
          this.mode = "idle";
          this.timer = 1 + this.rng() * 3;
        }
        break;
      case "wander":
        if (!this.follow() || this.timer <= 0) {
          this.mode = "idle";
          this.timer = 2 + this.rng() * 5;
        }
        break;
      case "idle":
        if (this.timer <= 0) this.choose(world);
        break;
    }
  }

  /** Seated: talking (the sit_talk state) while it speaks in conversation, or now and then
   *  to the table when its acts include talk; otherwise sitting quietly. */
  private sit(): void {
    const me = this.self;
    const state = me.anim.state;
    const l = this.listening;
    let talk: boolean;
    if (l) talk = l.speaking > 0;
    else {
      if (this.timer <= 0) {
        const chats = (this.keep.acts ?? []).includes("talk");
        this.act = chats && state !== "sit_talk" && this.rng() < 0.55 ? "sit_talk" : "sit";
        this.timer = this.act === "sit_talk" ? 3 + this.rng() * 5 : 2 + this.rng() * 6;
      }
      talk = this.act === "sit_talk";
    }
    if (talk && state === "sit") me.anim.send("talk");
    else if (!talk && state === "sit_talk") me.anim.send("stop");
  }

  /** In conversation: stands facing the player, gesturing while it speaks. */
  private listen(player: Character): void {
    const me = this.self;
    const l = this.listening!;
    this.mode = "idle";
    this.path = null;
    this.timer = 2 + this.rng() * 2;
    me.wantRun = false;
    me.face({ x: player.pos.x - me.pos.x, y: player.pos.y - me.pos.y });
    const state = me.anim.state;
    if (l.speaking > 0) {
      if (state !== "talk") me.anim.send(me.anim.accepts("talk") ? "talk" : "stop");
    } else if (state === "talk" || state === "work" || state === this.act) {
      me.anim.send("stop");
    }
  }

  /** Something to do while calm: graze or peck, wander, take a short flight, or stand. */
  private choose(world: World): void {
    const me = this.self;
    const roll = this.rng();
    if (!this.up && this.rng() < 0.75 && Math.hypot(me.pos.x - this.home.x, me.pos.y - this.home.y) < 6) {
      // Resting: it mostly stands (or sits tight), and only shifts now and then.
      this.mode = "idle";
      this.timer = 6 + this.rng() * 10;
      return;
    }
    const acts = (this.keep.acts ?? this.kind.acts).filter((a) => me.anim.accepts(a));
    if (acts.length && roll < 0.45) {
      this.act = acts[Math.floor(this.rng() * acts.length)];
      me.anim.send(this.act);
      this.mode = "act";
      this.timer = 4 + this.rng() * 8;
      return;
    }
    if (this.kind.flies && roll > 0.93 && me.anim.accepts("take_off")) {
      const a = this.rng() * Math.PI * 2;
      this.flightGoal = this.landingPlace(world, { x: Math.cos(a), y: Math.sin(a) }, 1, 6);
      if (this.flightGoal) {
        me.anim.send("take_off");
        this.mode = "air";
        return;
      }
    }
    const wander = this.keep.wander;
    if (wander !== undefined && wander <= 0) {
      this.mode = "idle";
      this.timer = 2 + this.rng() * 4;
      return;
    }
    const a = this.rng() * Math.PI * 2;
    let r = wander !== undefined ? this.rng() * wander : 1 + this.rng() * this.kind.wander;
    if (!this.up) r = Math.min(r, 1.5);
    else if (this.hunt?.prowling) r = Math.max(this.hunt.def.range, wander ?? 0) * (0.3 + this.rng() * 0.6);
    const smell = this.up && this.hunt?.prowling && this.wild ? this.hunt.scent(me, this.home, this.wild) : null;
    const goal = smell ?? { x: this.home.x + Math.cos(a) * r, y: this.home.y + Math.sin(a) * r };
    this.path = world.isClear(goal.x, goal.y, me.radius, true, this.swim)
      ? world.findPath(me.pos, goal, me.radius, this.swim)
      : null;
    this.mode = this.path ? "wander" : "idle";
    // (Long enough to get there, for one that roams wide.)
    this.timer = this.path ? Math.max(this.hunt?.prowling ? 30 : 10, 2 * gap(me.pos, goal)) : 1 + this.rng() * 3;
  }

  /** Walks to the goal, finding the way again now and then (doors open and shut, bodies
   *  get in the way); on reaching it, stands. */
  private travel(world: World, dt: number): void {
    const me = this.self;
    const goal = this.goal!;
    this.travelled += dt;
    const state = me.anim.state;
    if (state === "talk" || state === "work" || state === this.act) me.anim.send("stop");
    this.mode = "wander";
    const off = Math.hypot(goal.x - me.pos.x, goal.y - me.pos.y);
    // There; or at the end of the way and as near as it goes (a seat at a bench's corner, the
    // far side of a bed: furniture the path grid cannot quite get in beside).
    if (off < 0.35 || (this.path?.length === 0 && off < NEAR_ENOUGH)) {
      this.goal = null;
      this.arrived = true;
      this.path = null;
      this.mode = "idle";
      this.timer = 1 + this.rng() * 2;
      return;
    }
    if (!this.path || this.repath <= 0) {
      this.repath = 4;
      this.path = world.lineClear(me.pos, goal, me.radius) ? [{ ...goal }] : world.findPath(me.pos, goal, me.radius);
      if (!this.path) this.lost++;
    }
    if (!this.follow()) {
      if (off < NEAR_ENOUGH) this.path = [];
      this.repath = Math.min(this.repath, 1);
    }
  }

  /** Lying low in a den it ran to: it comes out once it has lain there a while and the danger
   *  has gone off (or, out of its hours, it goes to its own den instead). True while hidden. */
  private keepHidden(dt: number, player: Character): boolean {
    const me = this.self;
    const den = this.hiding!;
    this.lieLow -= dt;
    const danger = player.alive && !player.hidden && gap(player.pos, den.at) < COVER_CLEAR;
    if (this.lieLow > 0 || danger) return true;
    den.inside = den.inside.filter((c) => c !== me);
    this.hiding = null;
    if (!this.up && this.den) {
      this.goToGround();
      return true;
    }
    me.hidden = false;
    me.age = 0;
    me.pos = { ...den.at };
    this.alarm = 0;
    this.scare = null;
    this.mode = "idle";
    this.timer = 1 + this.rng() * 3;
    return false;
  }

  /** Frightened, one that keeps to dens (defs.ts, dens) runs for the nearest with room that is
   *  not toward the danger, and goes in. True while it is doing so. */
  private takeCover(world: World, from: Vec2): boolean {
    const me = this.self;
    const kinds = me.def.dens;
    const dens = this.wild?.dens?.();
    if (!kinds?.length || !dens?.length) return false;
    const c = this.cover;
    if (c && c.inside.length >= c.room) this.cover = null;
    if (!this.cover) {
      this.coverLook -= 1;
      if (this.coverLook > 0) return false;
      this.coverLook = 30;  // frames before looking again
      const mine = gap(me.pos, from);
      let best: DenSpot | null = null;
      let bestD = COVER_REACH;
      for (const d of dens) {
        if (!kinds.includes(d.habitat) || d.inside.length >= d.room) continue;
        const dm = gap(me.pos, d.at);
        // Not one the danger is nearer to than it is.
        if (dm >= bestD || gap(d.at, from) < Math.min(mine, 4)) continue;
        best = d;
        bestD = dm;
      }
      if (!best) return false;
      const path = world.findPath(me.pos, best.at, me.radius, this.swim);
      if (!path) return false;
      this.cover = best;
      this.path = path;
    }
    const den = this.cover!;
    this.mode = "flee";
    me.wantRun = true;
    if (gap(me.pos, den.at) < 0.8) {
      // In it goes, out of sight.
      this.cover = null;
      this.hiding = den;
      den.inside.push(me);
      this.lieLow = LIE_LOW[0] + this.rng() * (LIE_LOW[1] - LIE_LOW[0]);
      me.hidden = true;
      this.path = null;
      this.hunt?.drop();
      return true;
    }
    if (!this.path || this.repath <= 0) {
      this.repath = 1;
      this.path = world.lineClear(me.pos, den.at, me.radius, this.swim) ? [{ ...den.at }] : world.findPath(me.pos, den.at, me.radius, this.swim);
      if (!this.path) {
        this.cover = null;
        return false;
      }
    }
    if (!this.follow()) this.path = [{ ...den.at }];
    return true;
  }

  /** Runs away from the player along a path, choosing a new goal every second or so; to a
   *  den, if it keeps to them and one is near. */
  private flee(world: World, away: Vec2, dist: number): void {
    const me = this.self;
    me.wantRun = true;
    if (this.takeCover(world, { x: me.pos.x - away.x, y: me.pos.y - away.y })) return;
    if (this.mode !== "flee" || this.repath <= 0 || !this.path) {
      this.mode = "flee";
      this.repath = 0.8 + this.rng() * 0.4;
      this.path = null;
      const base = Math.atan2(away.y, away.x);
      for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
        const a = base + turn + (this.rng() - 0.5) * 0.3;
        const goal = { x: me.pos.x + Math.cos(a) * FLEE_DIST, y: me.pos.y + Math.sin(a) * FLEE_DIST };
        if (!world.onGround(goal.x, goal.y) || !world.isClear(goal.x, goal.y, me.radius, true, this.swim)) continue;
        this.path = world.findPath(me.pos, goal, me.radius, this.swim);
        if (this.path) break;
      }
    }
    if (!this.follow() && dist > 0.01) {
      // Cornered: at least turn away.
      me.face(away);
    }
  }

  /** A clear place to land roughly along `dir`, from which home can be walked back to. */
  private landingPlace(world: World, dir: Vec2, len: number, distance = FLIGHT_DIST): Vec2 | null {
    const me = this.self;
    const base = Math.atan2(dir.y, dir.x);
    const ux = len > 0 ? 1 : 0;
    for (let i = 0; i < 10; i++) {
      const a = base + (this.rng() - 0.5) * (0.6 + i * 0.25) * ux;
      const d = distance * (0.7 + this.rng() * 0.6);
      const goal = { x: me.pos.x + Math.cos(a) * d, y: me.pos.y + Math.sin(a) * d };
      if (!world.onGround(goal.x, goal.y) || !world.isClear(goal.x, goal.y, me.radius, true, this.swim)) continue;
      if (world.findPath(goal, this.home, me.radius, this.swim)) return goal;
    }
    return null;
  }

  private fly(world: World): void {
    const me = this.self;
    const goal = this.flightGoal;
    this.mode = "air";
    if (!goal) {
      me.anim.send("land");
      return;
    }
    const dx = goal.x - me.pos.x;
    const dy = goal.y - me.pos.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.4 || !world.onGround(me.pos.x + dx / d, me.pos.y + dy / d)) {
      if (world.isClear(me.pos.x, me.pos.y, me.radius, true, this.swim)) {
        me.anim.send("land");
        this.flightGoal = null;
        this.timer = 2 + this.rng() * 3;
      } else {
        this.flightGoal = this.landingPlace(world, { x: dx || 1, y: dy }, 1, 4);
      }
      return;
    }
    me.moveDir = { x: dx / d, y: dy / d };
  }

  /** Chases whoever hurt it and bites or butts when in reach, as a monster does. */
  private fight(foe: Character, world: World): void {
    this.pursue(foe, world, true);
  }

  /** Goes for `t` and strikes when in reach. */
  private pursue(t: Character, world: World, run: boolean): void {
    const me = this.self;
    const to = { x: t.pos.x - me.pos.x, y: t.pos.y - me.pos.y };
    const reach = me.def.attack.range + me.radius + t.radius;
    if (this.tactics.use(t, world, [], () => 1)) return;
    // Biting on the run at a foe running away; not ready to bite, it keeps up with them.
    const fleeing = t.speed > FLEEING;
    if (fleeing && runBite(me, t, Math.hypot(to.x, to.y), world)) return;
    if (Math.hypot(to.x, to.y) <= reach * 0.9 && !fleeing) {
      if (!me.isAttacking) {
        me.face(to);
        if (me.cooldown <= 0) me.tryAttack(to);
      }
      return;
    }
    me.wantRun = run || fleeing;
    if (this.repath <= 0 || !this.path) {
      this.repath = 0.4 + this.rng() * 0.2;
      this.path = world.lineClear(me.pos, t.pos, me.radius, this.swim)
        ? [{ ...t.pos }]
        : world.findPath(me.pos, t.pos, me.radius, this.swim);
    }
    this.follow();
  }

  /** Hunting (a predator in its hours): goes after prey, or stays by its kill. Returns false
   *  when it has nothing to hunt just now. */
  private stalk(dt: number, world: World): boolean {
    const me = this.self;
    const h = this.hunt!;
    const prey = h.update(dt, me, this.home, this.wild!);
    if (prey) {
      this.mode = "hunt";
      const d = Math.hypot(prey.pos.x - me.pos.x, prey.pos.y - me.pos.y);
      // Creeps up at a walk, then rushes; once the quarry bolts, runs it down.
      this.pursue(prey, world, d < RUSH_DIST || prey.wantRun);
      return true;
    }
    const kill = h.kill;
    if (!kill) return false;
    this.mode = "idle";
    const to = { x: kill.pos.x - me.pos.x, y: kill.pos.y - me.pos.y };
    if (Math.hypot(to.x, to.y) < me.radius + kill.radius + 0.3) {
      this.path = null;
      me.face(to);
      return true;
    }
    if (this.repath <= 0 || !this.path) {
      this.repath = 1;
      this.path = world.lineClear(me.pos, kill.pos, me.radius, this.swim) ? [{ ...kill.pos }] : world.findPath(me.pos, kill.pos, me.radius, this.swim);
    }
    this.follow();
    return true;
  }

  /** The nearest hunter after it, or hunting near it, close enough to run from. A hunter
   *  creeping up at a walk is noticed only nearer. */
  private danger(): Character | null {
    const wild = this.wild;
    if (!wild || this.soothed > 0) return null;
    const me = this.self;
    // Already running, it watches over its shoulder; resting, it is slow to look up.
    const wary = Math.max(this.kind.fleeRadius, WARY) * (this.mode === "flee" ? 1.5 : this.up ? 1 : DOZING);
    let best: Character | null = null;
    let bestD = Infinity;
    for (const { c, brain } of wild.creatures()) {
      if (c === me || !brain.hunting || !c.alive) continue;
      const hunts = c.def.hunts?.prey.includes(me.def.sheet);
      if (!hunts) continue;
      const d = Math.hypot(c.pos.x - me.pos.x, c.pos.y - me.pos.y);
      const seen = wary * (c.wantRun || this.mode === "flee" ? 1 : CREEPING);
      if (d < seen && d < bestD) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }

  private follow(): boolean {
    const me = this.self;
    while (this.path && this.path.length > 0) {
      const wp = this.path[0];
      const dx = wp.x - me.pos.x;
      const dy = wp.y - me.pos.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.15) {
        this.path.shift();
        continue;
      }
      me.moveDir = { x: dx / d, y: dy / d };
      return true;
    }
    this.path = null;
    return false;
  }
}

// ------------------------------------------------------------------ companions
//
// A member of the player's party (party.ts):
//
//   follow   — keep a few steps behind the player, running to catch up
//     ↓ a foe near the player or near us (a monster, or an animal fighting back), or the
//       one the player is attacking
//   fight    — go for it and strike when in reach (with a bow, shoot from where we stand)
//     ↓ it dies, or the player has gone too far: back to following
//
// Companions sneak when the player does, and put their weapon away after a fight.

/** What a member of the party has been told to do in a fight (party.ts, ORDERS). */
export type Order = "own" | "target" | "close" | "range" | "back" | "heal" | "flee";

/** What a companion needs to know about the fight. */
export interface CompanionSight {
  /** Living characters hostile to the party. */
  foes(): Character[];
  /** What the player is attacking, if anything. */
  focus(): Character | null;
  /** Shoots with a bow: strikes from range rather than walking up. */
  ranged(): boolean;
  /** Looks after itself: badly hurt, it backs off from the fight (a party member, not a
   *  creature called up by a spell). */
  careful?: boolean;
  /** Fights by magic now (membermagic.ts): keeps its distance. */
  caster?(): boolean;
  /** Casts a spell if there is one worth casting, at `target` or on a friend. True if it did. */
  cast?(target: Character | null): boolean;
  /** Runs from its foes rather than fight them, unless it is cornered. */
  flees?(): boolean;
  /** What the player has told it to do (default: as it sees fit). */
  order?(): Order;
  /** Takes up the weapon for foes at close quarters, or further off; null: the fight is over. True if it
   *  changed weapons. */
  arms?(close: boolean | null): boolean;
}

/** A companion below this share of its health backs off (and drinks a potion, game.ts), until
 *  it is above the second. */
export const BADLY_HURT = 0.35;
const FIT_AGAIN = 0.55;
/** It keeps this far from any foe while it does, metres, and steps this far at a time. */
const BACK_OFF = 6;
/** And this far from them if it wants no fight at all. */
const RUN_FROM = 14;
const BACK_STEP = 3;
/** Told to flee, it keeps this far from them: still within reach of the player (FIGHT_LEASH). */
const FLEE_ORDERED = 10;
/** Told to attack the player's target only, it turns on another foe this near all the same, metres. */
const UPON = 2;
/** Someone who fights by magic stands this near its target, and gives ground when any foe
 *  comes nearer than the second, metres. */
const CAST_RANGE = 8;
const KEEP_CLEAR = 3.5;
/** Pause after a companion's spell, and between its looks for one to cast, seconds. */
const CAST_PAUSE = 1.1;
const CAST_LOOK = 0.3;

/** How far a companion keeps from the player, and how far it strays to fight, metres. */
const FOLLOW_NEAR = 2.2;
const FOLLOW_RUN = 5;
const FIGHT_LEASH = 13;
/** Foes this near the player, or the companion, are fought. */
const GUARD_RADIUS = 7;
/** Pause between a companion's blows, seconds (the player's weapons have no cooldown). */
const SWING_PAUSE = 0.35;
/** How near a bow-armed companion stands to shoot, metres. */
const SHOOT_RANGE = 8;
/** With a bow and a blade, it takes up the blade once a foe is this near, metres, and the bow again
 *  when none is within the second; changing takes this many seconds. */
const BLADE_AT = 2.6;
const BOW_AT = 4.5;
const CHANGE_ARMS = 0.4;

export class CompanionBrain implements NpcBrain, Listener {
  home: Vec2;
  target: Character | null = null;
  listening: { speaking: number } | null = null;
  private path: Vec2[] | null = null;
  private repath = 0;
  private pause = 0;
  private backing = false;
  /** Badly hurt, until it is fit again. */
  private hurt = false;
  /** Foes are at close quarters. */
  private close = false;
  /** The path is one away from foes. */
  private fleeing = false;
  private castLook = 0;

  constructor(
    readonly self: Character,
    /** Its place in the line behind the player (0, 1, 2), so members do not bunch. */
    public slot: number,
    private readonly sight: CompanionSight,
  ) {
    this.home = { ...self.pos };
  }

  private get order(): Order {
    return this.sight.order?.() ?? "own";
  }

  /** How far it keeps from foes while it backs off, and whether it does nothing else. */
  private get keepOff(): number {
    return this.sight.flees?.() ? RUN_FROM : this.order === "flee" ? FLEE_ORDERED : BACK_OFF;
  }
  private get flees(): boolean {
    return !!this.sight.flees?.() || this.order === "flee";
  }

  get calm(): boolean {
    return !this.target;
  }

  /** Hurt: the nearest foe is fought (the next update picks it). */
  provoke(): void {
    this.repath = 0;
  }

  update(dt: number, player: Character, world: World): void {
    const me = this.self;
    me.moveDir = { x: 0, y: 0 };
    me.precise = false;
    if (!me.alive) return;
    this.repath -= dt;
    this.pause -= dt;
    if (this.listening) this.listening.speaking -= dt;
    const toPlayer = Math.hypot(player.pos.x - me.pos.x, player.pos.y - me.pos.y);

    this.target = this.chooseTarget(player, toPlayer);
    if (this.listening && !this.target) {
      me.face({ x: player.pos.x - me.pos.x, y: player.pos.y - me.pos.y });
      return;
    }
    if (this.sight.cast && (this.castLook -= dt) <= 0 && this.pause <= 0 && !me.isAttacking) {
      this.castLook = CAST_LOOK;
      if (this.sight.cast(this.target)) this.pause = CAST_PAUSE;
    }
    if (this.target) {
      me.crouched = false;
      const health = me.hp / me.maxHp;
      const order = this.order;
      const hurt = !!this.sight.careful && health < (this.hurt ? FIT_AGAIN : BADLY_HURT);
      this.hurt = hurt;
      this.backing = !!this.sight.flees?.() || hurt || order === "back" || order === "heal" || order === "flee";
      // (Kept back, it takes up its bow, if it has one.)
      if (this.backing && (order === "back" || order === "heal") && !me.isAttacking) this.sight.arms?.(false);
      if (!this.backing || !this.backOff(player, world)) this.fight(this.target, player, world);
      return;
    }
    me.crouched = player.crouched;
    // No fight: put the weapon away after a while.
    if (me.armed && me.sinceCombat > 6 && me.anim.is("guard")) me.toggleWeapon();
    if (me.sinceCombat > 6 && !me.isAttacking) this.sight.arms?.(null);
    this.follow(player, world, toPlayer);
  }

  private chooseTarget(player: Character, toPlayer: number): Character | null {
    const me = this.self;
    // Too far from the player to fight: catch up first. (With the player fallen, a companion
    // still fights for itself.)
    if (player.alive && toPlayer > FIGHT_LEASH) return null;
    const focus = this.sight.focus();
    const foes = this.sight.foes();
    if (focus && focus.alive && foes.includes(focus)) return focus;
    const mine = this.order === "target";
    const t = this.target;
    if (!mine && t && t.alive && foes.includes(t) && (!player.alive || Math.hypot(t.pos.x - player.pos.x, t.pos.y - player.pos.y) < FIGHT_LEASH)) return t;
    let best: Character | null = null;
    let bestD = Infinity;
    for (const f of foes) {
      const dMe = Math.hypot(f.pos.x - me.pos.x, f.pos.y - me.pos.y);
      const dPlayer = player.alive ? Math.hypot(f.pos.x - player.pos.x, f.pos.y - player.pos.y) : Infinity;
      if (mine ? dMe > UPON + f.radius : Math.min(dMe, dPlayer) > GUARD_RADIUS) continue;
      if (dMe < bestD) {
        bestD = dMe;
        best = f;
      }
    }
    return best;
  }

  /** How far the nearest foe is from a point. */
  private gap(p: Vec2): number {
    return Math.min(...this.sight.foes().map((f) => Math.hypot(f.pos.x - p.x, f.pos.y - p.y)));
  }

  /** Badly hurt: away from every foe near. Stands clear of them once far enough. False when
   *  there is nowhere better to go (cornered, it fights), or when it can shoot or cast from
   *  where it is. */
  private backOff(player: Character, world: World): boolean {
    const me = this.self;
    if (this.gap(me.pos) < this.keepOff) return this.retreat(player, world);
    if (!this.flees && (this.sight.ranged() || this.sight.caster?.())) return false;
    this.path = null;
    me.face({ x: this.target!.pos.x - me.pos.x, y: this.target!.pos.y - me.pos.y });
    return true;
  }

  /** A step away from every foe near, and near the player if it can. False when cornered. */
  private retreat(player: Character, world: World): boolean {
    const me = this.self;
    const near = this.sight.foes().filter((f) => Math.hypot(f.pos.x - me.pos.x, f.pos.y - me.pos.y) < this.keepOff * 2);
    const gap = (p: Vec2) => Math.min(...near.map((f) => Math.hypot(f.pos.x - p.x, f.pos.y - p.y)));
    const now = gap(me.pos);
    if (this.repath <= 0 || !this.path || !this.fleeing) {
      this.fleeing = true;
      this.repath = 0.3;
      let best: Vec2 | null = null;
      let bestScore = -Infinity;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const p = { x: me.pos.x + Math.cos(a) * BACK_STEP, y: me.pos.y + Math.sin(a) * BACK_STEP };
        if (!world.isClear(p.x, p.y, me.radius) || !world.lineClear(me.pos, p, me.radius)) continue;
        const away = gap(p);
        if (away < now + 0.5) continue;
        const score = away - (player.alive ? Math.max(0, Math.hypot(player.pos.x - p.x, player.pos.y - p.y) - 4) * 0.5 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = p;
        }
      }
      if (!best) {
        this.path = null;
        return false;
      }
      this.path = [best];
    }
    me.wantRun = true;
    this.walk();
    return true;
  }

  private fight(t: Character, player: Character, world: World): void {
    const me = this.self;
    const to = { x: t.pos.x - me.pos.x, y: t.pos.y - me.pos.y };
    const d = Math.hypot(to.x, to.y);
    if (this.fleeing) {
      this.fleeing = false;
      this.path = null;
    }
    const order = this.order;
    // At range, it gives ground to whoever comes near, with a bow as with spells.
    const far = order === "range" && this.sight.ranged();
    if (order !== "close" && (this.sight.caster?.() || far)) {
      const gap = this.gap(me.pos);
      if (gap < KEEP_CLEAR && this.retreat(player, world)) return;
      if (!far && gap >= KEEP_CLEAR && d <= CAST_RANGE && world.lineClear(me.pos, t.pos, 0.05)) {
        this.path = null;
        if (!me.isAttacking) me.face(to);
        return;
      }
    }
    if (this.sight.arms && !me.isAttacking) {
      // (One in the air is out of a blade's reach.)
      this.close = !t.flying && (order === "close" || (order !== "range" && this.gap(me.pos) < (this.close ? BOW_AT : BLADE_AT)));
      if (this.sight.arms(this.close)) this.pause = Math.max(this.pause, CHANGE_ARMS);
    }
    const ranged = this.sight.ranged();
    const reach = ranged ? SHOOT_RANGE : me.attack.range + me.radius + t.radius;
    if (d <= reach * 0.9 && (!ranged || world.lineClear(me.pos, t.pos, 0.05))) {
      if (!me.isAttacking) {
        me.face(to);
        if (this.pause <= 0 && me.tryAttack(to)) this.pause = SWING_PAUSE + (ranged ? 0.6 : 0);
      }
      return;
    }
    me.wantRun = true;
    if (this.repath <= 0 || !this.path) {
      this.repath = 0.35;
      this.path = world.lineClear(me.pos, t.pos, me.radius) ? [{ ...t.pos }] : world.findPath(me.pos, t.pos, me.radius);
    }
    this.walk();
  }

  /** Keeps to a spot a little behind the player, by its place in the line. */
  private follow(player: Character, world: World, toPlayer: number): void {
    const me = this.self;
    if (toPlayer < FOLLOW_NEAR && !this.path) return;
    const back = player.aimDir;
    const side = this.slot === 1 ? 1 : this.slot === 2 ? -1 : 0;
    const spot = {
      x: player.pos.x - back.x * (1.3 + (this.slot === 0 ? 0 : 0.6)) - back.y * side * 0.9,
      y: player.pos.y - back.y * (1.3 + (this.slot === 0 ? 0 : 0.6)) + back.x * side * 0.9,
    };
    const goal = world.isClear(spot.x, spot.y, me.radius) ? spot : player.pos;
    const dGoal = Math.hypot(goal.x - me.pos.x, goal.y - me.pos.y);
    if (dGoal < 0.4 || (toPlayer < FOLLOW_NEAR && dGoal < 1.2)) {
      this.path = null;
      return;
    }
    me.wantRun = toPlayer > FOLLOW_RUN || player.running;
    if (this.repath <= 0 || !this.path) {
      this.repath = 0.5;
      this.path = world.lineClear(me.pos, goal, me.radius) ? [{ ...goal }] : world.findPath(me.pos, goal, me.radius);
    }
    this.walk();
  }

  private walk(): boolean {
    const me = this.self;
    while (this.path && this.path.length > 0) {
      const wp = this.path[0];
      const dx = wp.x - me.pos.x;
      const dy = wp.y - me.pos.y;
      const d = Math.hypot(dx, dy);
      if (d < (this.path.length === 1 ? 0.2 : 0.5)) {
        this.path.shift();
        continue;
      }
      me.moveDir = { x: dx / d, y: dy / d };
      return true;
    }
    this.path = null;
    return false;
  }
}

// ------------------------------------------------------------------ people at the player's work

/** Where someone out at work for the player is to be, and what they do there (company/live.ts). */
export interface Errand {
  at: Vec2;
  /** They are on the road: `at` goes on ahead of them as they walk. */
  road: boolean;
  /** Near enough, metres. */
  reach: number;
  /** What they do once there: a state of their sheet to be in, or blows to strike at a tree. */
  pose?: "kneel" | "fish" | "sit";
  swing?: boolean;
  face?: Vec2;
}

/** How far ahead of someone on the road the point they make for goes, metres: at that they run as they
 *  would, nearer slower, further quicker, between these shares of their speed. */
const ROAD_AHEAD = 1.8;
const ROAD_PACE = [0.55, 1.5] as const;
/** Near enough to a thing they can come no nearer to, metres. */
const CLOSE = 2.5;
/** They run to a thing further off than this, metres. */
const STROLL = 5;
/** Seconds between blows at a tree. */
const CHOP_EVERY = 1.2;
/** Seconds they keep out of the way of a player who has struck them. */
const SHY = 4;

/** One of the company's people, about their work in sight of them. Where they go and what they do is set from
 *  outside (`errand`); a fight of theirs is fought as one of the party would (`fight`). */
export class WorkerBrain implements NpcBrain, Listener {
  home: Vec2;
  errand: Errand | null = null;
  fight: CompanionBrain | null = null;
  listening: { speaking: number } | null = null;
  /** They are where they were to go. */
  there = false;
  private path: Vec2[] | null = null;
  private goal: Vec2 | null = null;
  private repath = 0;
  private swing = 0;
  private side = 1;
  private shy = 0;
  private from: Character | null = null;

  constructor(readonly self: Character) {
    this.home = { ...self.pos };
  }

  get calm(): boolean {
    return !this.fight && this.shy <= 0;
  }

  get target(): Character | null {
    return this.fight?.target ?? null;
  }

  provoke(by?: Character): void {
    if (this.fight) return this.fight.provoke();
    if (by?.faction !== "player") return;
    this.shy = SHY;
    this.from = by;
    this.path = null;
    this.listening = null;
  }

  update(dt: number, player: Character, world: World): void {
    const me = this.self;
    me.moveDir = { x: 0, y: 0 };
    me.precise = false;
    me.hurry = 1;
    if (!me.alive) return;
    this.repath -= dt;
    this.swing -= dt;
    if (this.fight) {
      this.path = null;
      this.there = false;
      this.rise();
      // (It looks to nobody but itself: it is its own leader.)
      this.fight.update(dt, me, world);
      return;
    }
    if (this.listening) {
      this.listening.speaking -= dt;
      this.rise();
      me.face({ x: player.pos.x - me.pos.x, y: player.pos.y - me.pos.y });
      return;
    }
    const e = this.errand;
    if ((this.shy -= dt) > 0 && this.from) {
      const away = { x: me.pos.x - this.from.pos.x, y: me.pos.y - this.from.pos.y };
      const d = Math.hypot(away.x, away.y) || 1;
      this.rise();
      me.wantRun = true;
      if (d < 9) me.moveDir = { x: away.x / d, y: away.y / d };
      return;
    }
    if (!e) return this.rise();
    const to = { x: e.at.x - me.pos.x, y: e.at.y - me.pos.y };
    const d = Math.hypot(to.x, to.y);
    // Once there they stay there, until they are sent elsewhere.
    if (e.road || !this.goal || Math.hypot(e.at.x - this.goal.x, e.at.y - this.goal.y) > 0.3) this.there = false;
    this.goal = { ...e.at };
    if (d <= e.reach) this.there = true;
    if (this.there) return this.busy(e);
    this.rise();
    if (me.armed && me.sinceCombat > 6 && me.anim.is("guard")) me.toggleWeapon();
    me.wantRun = e.road || d > STROLL;
    me.hurry = e.road ? Math.max(ROAD_PACE[0], Math.min(ROAD_PACE[1], d / ROAD_AHEAD)) : 1;
    if (me.stuckTime > 0.4 && this.repath <= 0.3) {
      // Somebody in the way: a step to one side, then the other.
      this.side = -this.side;
      this.repath = 0.8;
      const k = (this.side * 1.2) / (d || 1);
      this.path = [{ x: me.pos.x - to.y * k, y: me.pos.y + to.x * k }, { ...e.at }];
    } else if (this.repath <= 0 || !this.path) {
      this.repath = 0.5;
      this.path = world.lineClear(me.pos, e.at, me.radius) ? [{ ...e.at }] : world.findPath(me.pos, e.at, me.radius) ?? [{ ...e.at }];
    }
    this.step();
    // As near as they can get, with something in the way.
    if (!this.path && !e.road && d < CLOSE) this.there = true;
  }

  /** At the place: whatever they came to do. */
  private busy(e: Errand): void {
    const me = this.self;
    this.path = null;
    const { anim } = me;
    if (e.face && !me.isAttacking) me.face({ x: e.face.x - me.pos.x, y: e.face.y - me.pos.y });
    if (e.swing && e.face) {
      if (this.swing <= 0 && !me.isAttacking && me.tryAttack({ x: e.face.x - me.pos.x, y: e.face.y - me.pos.y })) this.swing = CHOP_EVERY;
      return;
    }
    if (me.armed && me.sinceCombat > 2 && anim.is("guard")) me.toggleWeapon();
    // A child's sheet has no kneeling, only stooping to their work.
    const pose = e.pose === "kneel" && !anim.hasState("kneel") ? "work" : e.pose;
    if (anim.state !== pose) this.rise();
    if (pose && anim.state !== pose && anim.accepts(pose)) anim.send(pose);
  }

  /** Up on their feet, the rod put away. */
  private rise(): void {
    const { anim } = this.self;
    if (anim.state === "kneel" || anim.state === "work" || anim.state === "fish") anim.send("stop");
    else if (anim.state === "sit" || anim.state === "sit_talk") anim.set("idle");
  }

  private step(): void {
    const me = this.self;
    while (this.path?.length) {
      const [wp] = this.path;
      const dx = wp.x - me.pos.x;
      const dy = wp.y - me.pos.y;
      const d = Math.hypot(dx, dy);
      if (d < (this.path.length === 1 ? 0.15 : 0.5)) {
        this.path.shift();
        continue;
      }
      me.moveDir = { x: dx / d, y: dy / d };
      return;
    }
    this.path = null;
  }
}

// ------------------------------------------------------------------ the deep

/** Seconds one of the deep remembers who struck it, however far off they are. */
const DEEP_GRUDGE = 12;
/** Seconds without a foe before it begins to mend, and the share of its HP it mends a second. */
const DEEP_CALM = 6;
const DEEP_MENDS = 0.05;

/** A creature that never leaves deep water (defs.ts, deep: the kraken). Sunk, it swims as near a
 *  foe as the depth lets it; once they are in reach of its tentacles it surfaces, flings them
 *  (its `alt`), drifts up to whoever they hold and bites; after a while it sinks and begins
 *  again. The game moves the tentacles and says whom they hold (Game.updateTentacles). */
export class DeepBrain implements NpcBrain {
  mode: "wait" | "stalk" | "up" = "wait";
  wild: Wild | null = null;
  /** Whom its tentacles hold just now. */
  held: Character[] = [];
  /** Seconds it still stays up, or under. */
  private clock = 0;
  private lashIn = 0;
  private grudge = 0;
  private letGo = 0;
  private quiet = 0;

  constructor(private self: Character, public home: Vec2, private rng: () => number) {}

  provoke(by?: Character): void {
    if (by && by.faction !== "player") return;
    this.grudge = DEEP_GRUDGE;
    this.letGo = 0;
  }

  /** Leaves off whoever it is after. */
  letBe(): void {
    this.letGo = GIVE_UP_COOL;
    this.grudge = 0;
  }

  private between([lo, hi]: [number, number]): number {
    return lo + this.rng() * (hi - lo);
  }

  /** Swims toward a point, stopping `short` metres off it. */
  private swim(to: Vec2, speed: number, short: number): void {
    const me = this.self;
    const d = gap(me.pos, to);
    if (d <= short) return;
    me.glide = { x: ((to.x - me.pos.x) / d) * speed, y: ((to.y - me.pos.y) / d) * speed };
  }

  update(dt: number, foe: Character, world: World): void {
    const me = this.self;
    if (!me.alive) return;
    me.glide = { x: 0, y: 0 };
    const deep = me.def.deep!;
    this.clock -= dt;
    this.lashIn -= dt;
    this.grudge -= dt;
    this.letGo -= dt;
    if (me.stunned) return;
    const d = gap(me.pos, foe.pos);
    const sees = foe.alive && !foe.hidden && this.letGo <= 0
      && d <= deep.sight * (this.grudge > 0 ? 1.5 : Math.min(1, noticeScale(foe)));
    this.quiet = sees ? 0 : this.quiet + dt;
    if (this.quiet > DEEP_CALM && me.hp < me.maxHp) me.hp = Math.min(me.maxHp, me.hp + me.maxHp * DEEP_MENDS * dt);
    const lash = me.def.alt!;
    const reach = lash.range + me.radius;

    if (me.anim.state === "lurk") {
      if (!sees) {
        this.mode = "wait";
        this.swim(this.home, deep.swim * 0.5, 0.5);
      } else {
        this.mode = "stalk";
        this.swim(foe.pos, deep.swim, me.radius + 1.5);
        if (this.clock <= 0 && d <= reach * 0.92 && clearShot(world, me.pos, foe.pos)) {
          me.face({ x: foe.pos.x - me.pos.x, y: foe.pos.y - me.pos.y });
          me.anim.send("surface");
          this.mode = "up";
          this.clock = this.between(deep.up);
          this.lashIn = 0;
        }
      }
      if (me.glide.x || me.glide.y) me.face(me.glide);
      return;
    }
    if (me.isAttacking || me.lurk > 0) return;

    this.held = this.held.filter((c) => c.alive);
    const mark = this.held[0] ?? foe;
    const to = { x: mark.pos.x - me.pos.x, y: mark.pos.y - me.pos.y };
    const near = Math.hypot(to.x, to.y) - me.radius - mark.radius;
    if (sees || this.held.length) {
      me.face(to);
      if (me.cooldown <= 0 && near <= me.def.attack.range * 0.9 && me.tryAttack(to)) return;
      if (!this.held.length && me.cooldown <= 0 && this.lashIn <= 0 && near > me.def.attack.range) {
        // Aimed where they will be when it lands (AttackDef.leads).
        const secs = me.anim.timeTo(lash.hitFrame, lash.state) + near / (lash.tentacles?.speed ?? 20);
        const v = mark.velocity;
        const at = { x: mark.pos.x + v.x * secs, y: mark.pos.y + v.y * secs };
        if (gap(me.pos, at) <= reach && clearShot(world, me.pos, at) && me.tryAlt(lash, { x: at.x - me.pos.x, y: at.y - me.pos.y })) {
          this.lashIn = this.between(lash.every);
          return;
        }
      }
    }
    if (!this.held.length && (this.clock <= 0 || !sees)) {
      if (me.anim.accepts("sink")) {
        me.anim.send("sink");
        this.clock = this.between(deep.under);
      }
      return;
    }
    this.swim(mark.pos, deep.drift, me.radius + mark.radius + me.def.attack.range * 0.5);
  }
}

/** Whether nothing that would stop an arrow stands between two points (water does not). */
function clearShot(world: World, a: Vec2, b: Vec2): boolean {
  const d = gap(a, b);
  for (let k = 0.4; k < d; k += 0.4) {
    if (world.blocksArrow(a.x + ((b.x - a.x) * k) / d, a.y + ((b.y - a.y) * k) / d)) return false;
  }
  return true;
}
