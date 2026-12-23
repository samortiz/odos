// The outings the player can see. Where each of them is, what they do and what comes of it is always the
// ledger's to say (ledger.ts, whereabouts.ts); here, on the maps that are about, real characters are put
// there and kept up with it (WorkerBrain in ai.ts). So nothing is done twice, and a day in sight comes to the
// same as one out of it. Docs: docs/company.md, Outings in sight.
//
// Only a fight is fought here and now: the ledger says that they have met something (LedgerHost.sees), holds
// the outing's day still (Outing.fight), and is told how it went. If the player goes off meanwhile, it
// works the rest out.

import { AnimalBrain, BADLY_HURT, Brain, CompanionBrain, DeepBrain, WorkerBrain, type Errand, listens } from "../ai";
import type { Character } from "../character";
import { DEFS } from "../data/creatures";
import { PLANTS, WOOD } from "../data/plants";
import type { Game, Npc } from "../game";
import type { Vec2 } from "../iso";
import { fightsByMagic } from "../membermagic";
import { pickProvision } from "../party";
import { bodyOf, coloursOf } from "../living";
import { personOf } from "../people";
import { type Hero, ITEMS } from "../rpg";
import type { Outing, Fight } from "./company";
import { beastsText } from "./danger";
import { names } from "./ledger";
import { hoursOf } from "./routes";
import type { Spot } from "./schedule";
import { healers } from "./skirmish";
import { type Post, whereabouts } from "./whereabouts";

/** Hours the clock moves on by at once that are a leap (a sleep, a wait): everyone is simply where they are then. */
const LEAP = 0.1;
/** They come out by a door or a way off the maps that are about this near where they are to be, metres. */
const DOORSTEP = 3.5;
/** Further than this from where they should be, and nobody looking, they are put there. */
const LOST = 12;
/** Foes this near one of an outing set on them, or are set on, whatever chance has to say; those they are
 *  fighting are in it as far as this. */
const NEAR = 3;
const FRAY = 22;
/** A fight is over with nobody after anybody for so many seconds, or after so long in all. */
const QUIET = 2.5;
const LONGEST = 150;
/** Seconds a beast leaves everyone be once it has beaten a child. */
const SPENT = 12;
/** A child with no more to lose: nothing kills them (Character.spared). */
const spent = (n: Npc) => n.c.spared && n.c.hp <= 1;
/** They come this near game to shoot it, and see it from this far. */
const STALK = 8;
const SIGHT = 45;
/** Seconds between one drink and the next. */
const DRINK = 3;

/** A fight going on here: one for each outing in it. */
interface Fray {
  /** The outing that met the foes (its id): the same for all who came to help it. */
  lead: string;
  foes: Character[];
  /** All who have been in it. */
  known: Set<Character>;
  quiet: number;
  secs: number;
}

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export class Live {
  private clock = NaN;
  private load = -1;
  /** How often a place out of sight has been looked for, for each who is to come up from one. */
  private tries = new Map<string, number>();
  /** Plants being gathered in sight, that go when it is done. */
  private held: { map: string; index: number; until: number }[] = [];
  private readonly frays = new Map<string, Fray>();
  /** The HP each is known to have (Staff.health), to tell what has befallen them here. */
  private readonly hp = new WeakMap<Character, number>();
  private readonly drank = new WeakMap<Character, number>();
  private readonly chops = new WeakMap<Character, boolean>();

  constructor(private readonly g: Game) {}

  /** Those of the company's who are about with an outing. */
  get people(): Npc[] {
    return this.g.npcs.filter((n) => n.brain instanceof WorkerBrain);
  }

  /** Those of them in a fight: on the player's side, for as long as it lasts. */
  get fighters(): Npc[] {
    return this.people.filter((n) => (n.brain as WorkerBrain).fight && !spent(n));
  }

  private npc(id: string): Npc | undefined {
    return this.g.npcs.find((n) => n.who?.id === id);
  }

  private outingOf(n: Npc): Outing | undefined {
    return this.g.people.company.outWith(n.who!.id) ?? undefined;
  }

  /** The player goes indoors, or elsewhere at once: those outside are put there anew when they are back. */
  clear(): void {
    this.g.living.noteAll();
    for (const n of this.people) this.g.living.removeNpc(n);
    this.frays.clear();
  }

  // ------------------------------------------------------------ keeping up with the ledger

  update(dt: number): void {
    const { g } = this;
    const { clock, company } = g.people;
    if (!g.world.here || !g.player) return;
    const leap = !(Math.abs(clock - this.clock) < LEAP) || this.load !== g.loads;
    this.clock = clock;
    this.load = g.loads;
    this.held = this.held.filter((h) => {
      if (h.until > clock) return true;
      g.trades.gone(h.map, h.index);
      return false;
    });
    for (const n of this.people) if (!this.outingOf(n)) this.goHome(n);
    // (They may be in sight as they come out of the door: their looks are fetched beforehand.)
    if (leap) for (const e of company.staff()) void g.sheet(bodyOf(personOf(e.id))).catch(() => {});
    for (const c of Object.values(company.outings)) {
      if (!c.out.length) continue;
      if (c.fight) {
        this.tendFray(c, c.fight, dt);
        continue;
      }
      const w = whereabouts(g.ledger, c, clock);
      if (!w) continue;
      for (const id of [...c.out]) this.keep(c, id, w.posts[id], w.at, leap);
      if (!leap) this.lookOut(c);
    }
  }

  /** A point of a map's in the world, if the map is about. */
  private point(s: Spot): Vec2 | null {
    if (!this.g.living.isLive(s.map) && this.g.region.id !== s.map) return null;
    return this.g.regionById(s.map)?.at(s.at) ?? null;
  }

  /** Puts one of an outing where they are, or sends them on after it. `door`: where the outing is, out of doors. */
  private keep(c: Outing, id: string, post: Post, door: Spot, leap: boolean): void {
    const { g } = this;
    let n = this.npc(id);
    if (n && !n.c.alive) return;
    const there = this.point(post);
    // One who was about as a townsperson when they were taken on, and has not been drawn for work yet (recast).
    if (n && !n.kit) {
      g.living.removeNpc(n);
      n = undefined;
    }
    if (n && !(n.brain instanceof WorkerBrain)) {
      if (!(n.brain instanceof AnimalBrain)) return;
      this.takeUp(n);
    }
    if (!n) {
      if (there) this.bring(id, post, there, leap);
      return;
    }
    const brain = n.brain as WorkerBrain;
    this.health(n);
    const room = g.region.data.interior ? g.region.id : null;
    if (!room) n.region = g.world.regionAt(n.c.pos.x, n.c.pos.y)?.id ?? n.region;
    const seen = g.onScreen(n.c.pos);
    // Into a house, or out of one, by its door; or off the maps that are about.
    if (!there) {
      const way = room ? g.ledger.routes.doorway(room, post.map) : undefined;
      const exit = room ? way && this.point({ map: room, at: way }) : this.point(door);
      if (leap || !seen || !exit || gap(n.c.pos, exit) < 0.9) return g.living.removeNpc(n);
      brain.errand = { at: g.world.nearestClear(exit, 0.35), road: false, reach: 0.6 };
      return;
    }
    if (leap || (gap(n.c.pos, there) > LOST && !seen && !g.onScreen(there))) {
      n.c.pos = g.world.nearestClear(there, 0.35);
      brain.there = false;
    }
    brain.errand = this.errand(c, n, post, there);
    this.axe(n, post.doing === "chop" && brain.there);
  }

  /** What someone is to do here and now. */
  private errand(c: Outing, n: Npc, post: Post, there: Vec2): Errand {
    const { g } = this;
    const face = post.face && this.point({ map: post.map, at: post.face });
    const turn = face ? { face } : {};
    if (post.doing === "walk") {
      // A step ahead of where they are: they are always on their way there.
      const w = whereabouts(g.ledger, c, this.clock + hoursOf(0.5));
      const next = w?.posts[n.who!.id];
      const at = (next?.doing === "walk" && this.point(next)) || there;
      return { at, road: true, reach: 0 };
    }
    if (post.doing === "fish") return { at: g.world.nearestClear(there, 0.3), road: false, reach: 0.4, pose: "fish", ...turn };
    if (post.doing === "gather" || post.doing === "chop") {
      const prop = this.prop(post, c, n.who!.id);
      const low = post.doing === "gather" && (!prop || g.trades.isLow(prop));
      // (Beside a trunk or a bush they can't walk through.)
      const solid = prop?.asset.meta.collision_radius ?? 0;
      const at = solid ? this.round(there, solid + 0.6, c.out.indexOf(n.who!.id) * 2.4, n.c.radius) : there;
      return { at, road: false, reach: solid ? 0.5 : 0.55 + n.c.radius, ...(low ? { pose: "kneel" as const } : {}), ...(post.doing === "chop" ? { swing: true } : {}), ...turn };
    }
    if (post.doing === "hunt") return this.stalk(c, n, there);
    let at = g.world.nearestClear(there, 0.35);
    if (g.waterDepth(at) > 0) at = this.round(there, 3, 0, n.c.radius);
    return { at, road: false, reach: 0.5, ...(post.doing === "camp" ? { pose: "sit" as const } : {}), ...turn };
  }

  /** A clear, dry place so far from a point (or a little further), from one side of it round to the other. */
  private round(p: Vec2, far: number, from: number, body: number): Vec2 {
    const { world } = this.g;
    for (let k = 0; k < 30; k++) {
      const a = from + (k % 2 ? -1 : 1) * Math.ceil((k % 10) / 2) * 0.63;
      const r = far + Math.floor(k / 10) * 1.5;
      const at = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
      if (world.isClear(at.x, at.y, body) && this.g.waterDepth(at) <= 0) return at;
    }
    return world.nearestClear(p, body);
  }

  private prop(post: Post, c: Outing, id: string) {
    const k = c.shift?.hands?.[id]?.plant;
    const prop = k === undefined ? undefined : this.g.regionById(post.map)?.props[k];
    return prop && (PLANTS[prop.asset.meta.name] || WOOD[prop.asset.meta.name]) ? prop : undefined;
  }

  /** On a hunt: after the beasts themselves, which are seldom just where they live; and by what they have
   *  killed, while it is dressed. */
  private stalk(c: Outing, n: Npc, there: Vec2): Errand {
    const { g } = this;
    const h = c.shift?.hunt;
    const me = n.c.pos;
    const map = (c.shift?.steps[c.shift.step] as { at?: Spot } | undefined)?.at?.map;
    const near = (list: Npc[]) => list.filter((x) => gap(x.c.pos, there) < SIGHT).sort((a, b) => gap(a.c.pos, there) - gap(b.c.pos, there))[0];
    const first = c.out[0] === n.who!.id;
    if (h?.after && map) {
      const slots = g.ledger.danger.slots(map, h.after);
      const prey = near(g.npcs.filter((x) => !x.who && x.slot && x.region === map && x.c.alive && !x.c.hidden && slots.includes(x.slot)));
      if (prey) {
        const d = gap(prey.c.pos, me);
        const side = (c.out.indexOf(n.who!.id) - (c.out.length - 1) / 2) * 1.5;
        const u = { x: (me.x - prey.c.pos.x) / (d || 1), y: (me.y - prey.c.pos.y) / (d || 1) };
        const at = d < STALK ? me : { x: prey.c.pos.x + u.x * STALK - u.y * side, y: prey.c.pos.y + u.y * STALK + u.x * side };
        return { at: g.world.nearestClear(at, 0.35), road: false, reach: 0.8, face: prey.c.pos };
      }
    } else if (h?.dressing && first) {
      const body = near(g.npcs.filter((x) => !x.who && !x.c.alive && x.c.def.carcass && this.killed.has(x.c)));
      if (body) return { at: body.c.pos, road: false, reach: 0.5 + body.c.radius + n.c.radius, pose: "kneel", face: body.c.pos };
    }
    return { at: g.world.nearestClear(there, 0.35), road: false, reach: 0.6 };
  }

  /** Beasts brought down in sight by a hunt. */
  private readonly killed = new WeakSet<Character>();

  /** A beast has been brought down by an outing's hunt (LedgerHost.wild): if that is in sight, it is seen to
   *  be. True if so. */
  shot(beast: Npc): boolean {
    const { g } = this;
    const hunter = this.people.filter((n) => n.c.alive && gap(n.c.pos, beast.c.pos) < SIGHT)
      .sort((a, b) => Number(!!b.kit?.shoots) - Number(!!a.kit?.shoots) || gap(a.c.pos, beast.c.pos) - gap(b.c.pos, beast.c.pos))[0];
    if (!hunter) return false;
    if (hunter.kit?.shoots) hunter.c.tryAttack({ x: beast.c.pos.x - hunter.c.pos.x, y: beast.c.pos.y - hunter.c.pos.y });
    beast.c.hp = 0;
    beast.c.die();
    this.killed.add(beast.c);
    g.trades.taken(beast.c);
    return true;
  }

  /** A plant is being gathered: it stays in the ground until that is done, if its map is about. */
  holds(map: string, index: number, until: number): boolean {
    if (!this.g.living.isLive(map) || until <= this.g.people.clock) return false;
    this.held.push({ map, index, until });
    return true;
  }

  /** What they have in their hands as they cut wood, or fish (Game.dress): an axe out of their Equip squares or bag. */
  shown(n: Npc): Hero {
    const kit = n.kit!;
    if (!(n.brain instanceof WorkerBrain) || !this.chops.get(n.c) || kit.weapon === "axe") return kit;
    const axe = [...kit.ready, ...kit.bag].find((s) => s && ITEMS[s.id]?.weapon === "axe");
    return axe ? Object.create(kit, { worn: { value: { ...kit.worn, main: axe.id, off: undefined } } }) as Hero : kit;
  }

  /** Is this one of an outing, with a line in the water? */
  fishes(c: Character): boolean {
    const b = this.g.brains.get(c);
    return b instanceof WorkerBrain && b.there && b.errand?.pose === "fish";
  }

  /** The lines of those fishing, each with its float on the water. */
  drawLines(cam: Vec2): void {
    for (const n of this.people) {
      const b = n.brain as WorkerBrain;
      if (n.c.anim.state === "fish" && this.fishes(n.c) && b.errand!.face) this.g.trades.drawLine(n.c, b.errand!.face, cam);
    }
  }

  /** And one at work on a tree? */
  cuts(c: Character): boolean {
    const b = this.g.brains.get(c);
    return b instanceof WorkerBrain && !b.fight && !!b.errand?.swing;
  }

  private axe(n: Npc, chops: boolean): void {
    const fishes = this.fishes(n.c);
    if (!!this.chops.get(n.c) === chops && !!this.rods.get(n.c) === fishes) return;
    this.chops.set(n.c, chops);
    this.rods.set(n.c, fishes);
    this.g.redress(n.c);
  }
  private readonly rods = new WeakMap<Character, boolean>();

  // ------------------------------------------------------------ coming and going

  /** Someone who is to be somewhere here, and is not about: they come out of the player's sight, or by a
   *  door or a way off the maps that are about. */
  private bring(id: string, post: Post, there: Vec2, leap: boolean): void {
    const { g } = this;
    const def = personOf(id);
    const key = bodyOf(def);
    if (!g.sheets[key]) {
      void g.sheet(key).catch(() => {});
      return;
    }
    let at = g.world.nearestClear(there, 0.35);
    if (!leap && g.onScreen(at)) {
      const places = g.world.index.places ?? {};
      const doors = (places[post.map]?.links ?? []).filter((l) => !g.living.isLive(l.to)).map((l) => this.point({ map: post.map, at: l.at })!);
      const door = doors.sort((a, b) => gap(a, at) - gap(b, at))[0];
      const near = door && (gap(door, at) <= DOORSTEP || g.region.data.interior) ? g.world.nearestClear(door, 0.35) : this.behind(id, at);
      if (!near) return;
      at = near;
    }
    const n = g.living.makeNpc(key, at, coloursOf(def), { id, def }, post.map);
    g.npcs.push(n);
    this.takeUp(n);
    const { hp } = g.staff.health(id);
    n.c.hp = Math.max(1, hp);
    this.hp.set(n.c, n.c.hp);
  }

  /** A place out of sight that someone can come up from to a point in sight: one is looked at a moment, all
   *  round it and then further off. */
  private behind(id: string, at: Vec2): Vec2 | null {
    const { g } = this;
    const k = (this.tries.get(id) ?? -1) + 1;
    this.tries.set(id, k);
    if (k % 10) return null;
    const a = (k / 10) * 2.4;
    const far = 18 + ((k / 10) % 40) * 0.7;
    const p = { x: at.x + Math.cos(a) * far, y: at.y + Math.sin(a) * far };
    if (g.onScreen(p) || !g.world.isClear(p.x, p.y, 0.4) || g.waterDepth(p) > 0 || !g.world.findPath(p, at, 0.35)) return null;
    this.tries.delete(id);
    return p;
  }

  /** Someone about goes by their outing's day from now on. */
  private takeUp(n: Npc): void {
    const { g } = this;
    if (n.bed) g.living.wakeUp(n);
    if (n.seat) g.living.standUp(n);
    const brain = new WorkerBrain(n.c);
    if (listens(n.brain)) brain.listening = n.brain.listening;
    n.brain = brain;
    g.brains.set(n.c, brain);
    n.c.faction = "neutral";
    n.day = undefined;
    n.leaving = undefined;
    n.home = { ...n.c.pos };
    this.hp.set(n.c, n.c.hp);
  }

  /** Home again, or off the books: their day is their own. */
  private goHome(n: Npc): void {
    n.c.hurry = 1;
    this.chops.delete(n.c);
    this.g.redress(n.c);
    if (n.c.alive && !this.g.party.has(n.who!.id)) this.g.toTownsfolk(n);
  }

  /** HP lost or won here is theirs wherever they are; and what they mend as they rest is seen here. */
  private health(n: Npc): void {
    const { staff, people } = this.g;
    const id = n.who!.id;
    const known = this.hp.get(n.c);
    n.c.maxHp = n.kit!.maxHp;
    if (known !== undefined && n.c.hp !== known) staff.wound(id, Math.max(1, Math.round(n.c.hp)), people.clock);
    else if (!(n.brain as WorkerBrain).fight) n.c.hp = Math.max(1, staff.health(id).hp);
    this.hp.set(n.c, n.c.hp);
  }

  // ------------------------------------------------------------ fights

  /** The ledger has it that an outing has met some creatures: whether that is to be fought out here. */
  sees(c: Outing, f: Fight, aids?: Outing): boolean {
    const { g } = this;
    if (!(Math.abs(g.people.clock - f.since) < LEAP) || this.load !== g.loads) return false;
    const us = c.out.map((id) => this.npc(id));
    if (!us.length || us.some((n) => !n?.c.alive || !(n.brain instanceof WorkerBrain))) return false;
    const foes = g.npcs.filter((n) => !n.who && n.slot && n.c.alive && n.region === f.map && f.beasts.some((b) => b.slot === n.slot) && us.some((u) => gap(u!.c.pos, n.c.pos) < SIGHT));
    if (!foes.length) return false;
    this.join(c, f, us as Npc[], foes, aids?.id);
    return true;
  }

  fighting(c: Outing): boolean {
    return this.frays.has(c.id) && this.load === this.g.loads && c.out.some((id) => this.npc(id)?.brain instanceof WorkerBrain);
  }

  private join(c: Outing, f: Fight, us: Npc[], foes: Npc[], lead = c.id): void {
    const { g } = this;
    const fray: Fray = { lead, foes: foes.map((n) => n.c), known: new Set(foes.map((n) => n.c)), quiet: 0, secs: 0 };
    this.frays.set(c.id, fray);
    us.forEach((n, i) => {
      const brain = n.brain as WorkerBrain;
      if (g.talking?.npc === n) g.endTalk();
      this.axe(n, false);
      n.c.faction = "player";
      const child = !!n.who!.def.companion!.child;
      brain.fight = new CompanionBrain(n.c, i, {
        foes: () => fray.foes,
        focus: () => fray.foes.reduce<Character | null>((a, b) => (a && gap(a.pos, n.c.pos) <= gap(b.pos, n.c.pos) ? a : b), null),
        ranged: () => !!n.kit?.shoots,
        careful: true,
        caster: () => !!n.kit && fightsByMagic(n.kit),
        cast: (target) => g.memberCast(n, target),
        arms: (close) => g.takeArms(n, close),
        flees: () => !!f.run || child || !!f.shy?.includes(n.who!.id),
      });
    });
    for (const n of foes) {
      const prey = us.reduce((a, b) => (gap(a.c.pos, n.c.pos) <= gap(b.c.pos, n.c.pos) ? a : b));
      n.brain.provoke(prey.c);
    }
    g.note({ text: `${names(c.out)} ${f.run ? (c.out.length > 1 ? "run" : "runs") + " from" : c.out.length > 1 ? "fight" : "fights"} ${beastsText(f.beasts.map((b) => b.kind))}`, color: "#e0a070" });
  }

  /** Is a creature after somebody? */
  private after(n: Npc): boolean {
    const b = n.brain;
    return b instanceof Brain ? b.mode === "chase" : b instanceof DeepBrain ? b.mode !== "wait" : b instanceof AnimalBrain && b.mode === "fight";
  }

  private tendFray(c: Outing, f: Fight, dt: number): void {
    const { g } = this;
    const fray = this.frays.get(c.id);
    if (!fray) return;
    const us = c.out.map((id) => this.npc(id)).filter((n): n is Npc => !!n?.c.alive && n.brain instanceof WorkerBrain);
    fray.secs += dt;
    f.hours = g.people.clock - f.since;
    for (const n of us) {
      this.sustain(c, n, dt);
      this.health(n);
    }
    // (Those who came to help may have some way to go yet: it is as near as it is to any of them all.)
    const all = Object.values(g.people.company.outings).filter((o) => o.fight && this.frays.get(o.id)?.lead === fray.lead).flatMap((o) => o.out.map((id) => this.npc(id))).filter((n): n is Npc => !!n?.c.alive);
    const close = (n: Npc, far: number) => all.some((u) => gap(u.c.pos, n.c.pos) < far);
    const hunts = !!c.shift?.hunt?.upon && !f.run;
    const foes = g.npcs.filter((n) => !n.who && !n.summoned && n.c.alive && !n.c.hidden
      && (f.beasts.some((b) => b.slot && b.slot === n.slot) && n.region === f.map ? (hunts && close(n, SIGHT)) || (this.after(n) && close(n, FRAY)) : g.foes().includes(n.c) && this.after(n) && close(n, NEAR * 3)));
    fray.foes = foes.map((n) => n.c);
    // A child brought down to nothing is let go, and runs home: their foes leave, if it was only them.
    for (const n of us) if (spent(n)) n.c.faction = "neutral";
    if (us.every(spent)) {
      for (const n of foes) {
        if (n.brain instanceof Brain || n.brain instanceof DeepBrain) n.brain.letBe();
        else if (n.brain instanceof AnimalBrain) n.brain.soothe(SPENT);
      }
    }
    // (Others may have come into it.)
    for (const n of foes) {
      if (fray.known.has(n.c)) continue;
      fray.known.add(n.c);
      f.beasts.push({ kind: n.key, slot: n.slot });
    }
    // (Someone running is clear of it once nothing is near.)
    const pressed = f.run ? foes.some((n) => close(n, FRAY * 0.7)) : foes.length > 0;
    fray.quiet = pressed ? 0 : fray.quiet + dt;
    if (!us.length || (fray.quiet < QUIET && fray.secs < LONGEST)) return;
    const [first] = us;
    const region = g.region.data.interior ? g.region : g.world.regionAt(first.c.pos.x, first.c.pos.y);
    const at = region && region.toLocal(first.c.pos);
    this.leave(c, us);
    g.ledger.fought(c, f.run || fray.secs >= LONGEST || us.every((n) => n.c.spared) ? "fled" : "won", at && region ? { map: region.id, at: [at.x, at.y] } : { map: f.map, at: f.at });
    g.people.save();
  }

  private leave(c: Outing, us: Npc[]): void {
    this.frays.delete(c.id);
    for (const n of us) {
      (n.brain as WorkerBrain).fight = null;
      this.g.takeArms(n, null);
      n.c.faction = "neutral";
      n.c.crouched = false;
    }
  }

  /** Their potions and spells tell; badly hurt, they drink one of their own, or one of the pack's. */
  private sustain(c: Outing, n: Npc, dt: number): void {
    const kit = n.kit!;
    const me = n.c;
    kit.tickPotions(dt);
    kit.tickCharges(dt);
    kit.regainMe(dt, true);
    for (const id of Object.keys(n.spellWait ?? {}) as (keyof NonNullable<Npc["spellWait"]>)[]) n.spellWait![id] = Math.max(0, n.spellWait![id]! - dt);
    me.hp = Math.min(me.maxHp, me.hp + (kit.mealRegen + kit.regen(false)) * dt);
    kit.tickMeals(dt);
    const wait = (this.drank.get(me) ?? 0) - dt;
    this.drank.set(me, wait);
    if (wait > 0 || me.hp >= me.maxHp * BADLY_HURT) return;
    const i = pickProvision(kit.bag, me.hp, me.maxHp, true);
    const pack = i === null ? healers(Object.keys(c.pack))[0] : undefined;
    if (i !== null) me.hp = kit.consume(i, me.hp).hp;
    else if (pack) {
      this.g.ledger.unpack(c, pack, 1);
      me.hp = Math.min(me.maxHp, me.hp + ITEMS[pack].heal!);
    } else return;
    this.drank.set(me, DRINK);
  }

  /** Creatures that come right up to an outing, or are after somebody beside it, set on it (or it on them). */
  private lookOut(c: Outing): void {
    const { g } = this;
    if ((c.shift?.busy ?? 0) > this.clock) return;
    const us = c.out.map((id) => this.npc(id));
    if (!us.length || us.some((n) => !n?.c.alive || !(n.brain instanceof WorkerBrain) || !n.brain.calm)) return;
    // (A child already badly hurt is let go by, on the way home.)
    const worth = us.filter((n) => !n!.c.spared || n!.c.hp > n!.c.maxHp * BADLY_HURT);
    const hunt = c.shift?.hunt;
    const hostile = new Set(g.foes());
    const on = g.npcs.filter((n) => !n.who && !n.summoned && n.c.alive && !n.c.hidden && hostile.has(n.c) && !n.c.def.animal?.kept
      && worth.some((u) => gap(u!.c.pos, n.c.pos) < (this.after(n) ? NEAR * 2 : NEAR)) && (this.after(n) || !DEFS[n.key].great));
    if (!on.length || hunt?.upon) return;
    // (Those who have just run from them, or driven them off, are let be.)
    const map = on[0].region ?? g.region.id;
    if (on.every((n) => n.slot && c.shift?.shunned?.some((k) => g.ledger.danger.slots(map, k).includes(n.slot!))) && !on.some((n) => this.after(n))) return;
    const beasts = on.map((n) => ({ kind: n.key, slot: n.slot ?? "", hp: n.c.hp, up: true }));
    const region = g.region.data.interior ? g.region : g.world.regionAt(us[0]!.c.pos.x, us[0]!.c.pos.y);
    if (!region || !g.ledger.routes.work(region.id)) return;
    const at = region.toLocal(us[0]!.c.pos);
    this.join(c, g.ledger.beset(c, g.people.clock, { map: region.id, at: [at.x, at.y] }, beasts), us as Npc[], on);
  }

  /** One of an outing has died here. */
  fell(n: Npc): void {
    const { g } = this;
    const c = this.outingOf(n);
    const region = g.world.regionAt(n.c.pos.x, n.c.pos.y) ?? g.region;
    if (!c) return void g.staff.died(n.who!.id);
    const at = region.toLocal(n.c.pos);
    g.ledger.danger.fell(c, n.who!.id, { map: region.id, at: [at.x, at.y] }, g.people.clock);
    if (!c.out.length) this.frays.delete(c.id);
    g.trades.clearOfDoors(n.c);
    g.lay(n, region.id);
    g.people.save();
  }

  /** One of an outing has killed something: the kill counts, and what it had is theirs when the fight is
   *  over. (The player learns nothing by it, and has nothing of it.) */
  kills(by: Npc, beast: Character): void {
    const { g } = this;
    const c = this.outingOf(by);
    const n = g.npcs.find((x) => x.c === beast);
    if (!c || !n) return;
    const told = g.ledger.danger.kill(n.region ?? g.region.id, { kind: n.key, slot: n.slot }, g.people.clock);
    if (c.fight) {
      const fray = this.frays.get(c.id);
      if (fray && !fray.known.has(beast)) c.fight.beasts.push({ kind: n.key, slot: n.slot });
      fray?.known.add(beast);
      c.fight.killed.push(n.key);
      c.fight.told.push(...told);
    }
    this.helped(beast, c);
    if (c.shift?.hunt?.upon) {
      this.killed.add(beast);
      g.trades.taken(beast);
    }
  }

  /** The player, one of theirs, or one of another outing (`by`) has killed something an outing was fighting. */
  helped(beast: Character, by?: Outing): void {
    for (const c of Object.values(this.g.people.company.outings)) if (c !== by && c.fight && this.frays.get(c.id)?.foes.includes(beast)) c.fight.helped = true;
  }

  /** Where each of an outing's is here, for the map and for whoever is sent home. */
  spot(c: Outing): Spot | null {
    return whereabouts(this.g.ledger, c, this.g.people.clock)?.at ?? null;
  }
}
