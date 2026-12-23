// When the town turns on the player (docs/people.md, When the town turns). A townsperson struck
// once runs (their AnimalBrain bolts from the blow); struck again, or hard, or killed, they cry for
// help, and the town takes up arms: everyone of it near enough on the live maps, and anyone else in earshot,
// fights the player as one band (a monster Brain in a Pack with `band`), each by their rank and arm
// (data/uproar.ts). Someone who thinks badly enough of the player attacks on sight and calls the
// rest. When none of them has fought for a while, they go back about their business.

import { AnimalBrain, Brain, type Pack } from "./ai";
import type { AttackDef, CharacterDef } from "./defs";
import { TOWN_ARMS, TOWN_MIX, TOWN_RANKS, TOWN_WRATH, type TownArm, type TownRank } from "./data/uproar";
import { TOWNS } from "./data/towns";
import type { Game, Npc } from "./game";
import { TOWNSFOLK } from "./people";
import type { PersonDef } from "./talk";

let TOWN_OF: Map<string, string> | null = null;

/** The town someone belongs to (people/index.ts, TOWNSFOLK); countryfolk and travellers have
 *  none, and stand with whoever cries out near them. */
export function townOf(id: string): string | undefined {
  if (!TOWN_OF) {
    TOWN_OF = new Map();
    for (const [town, folk] of Object.entries(TOWNSFOLK)) for (const id of Object.keys(folk)) TOWN_OF.set(id, town);
  }
  return TOWN_OF.get(id);
}

/** A share in [0, 1) fixed for an id. */
function shareOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10007) / 10007;
}

/** Someone who hires out (a `companion`) is a fighter, unless a child. */
export function rankOf(def: PersonDef): TownRank {
  if (def.fights?.rank) return def.fights.rank;
  if (def.looks?.kind === "village_child" || def.companion?.child) return "child";
  return def.companion ? "fighter" : "folk";
}

export function armOf(id: string, def: PersonDef): TownArm {
  if (def.fights?.arm) return def.fights.arm;
  if (rankOf(def) === "fighter") return "sword";
  let r = shareOf(id);
  for (const [arm, share] of TOWN_MIX) if ((r -= share) < 0) return arm;
  return TOWN_MIX[0][0];
}

/** How a townsperson fights: their peaceful definition with their rank's and arm's attack,
 *  notice and nerve, and nothing of the animal in it. Someone with a kit (who hires out) fights
 *  with the weapon in their hand (`own`, set by Game.dress), and their kit's harm, armour and
 *  health count as in the party (Game.hit). */
function fighting(was: CharacterDef, id: string, def: PersonDef, own: AttackDef | null): CharacterDef {
  const rank = TOWN_RANKS[rankOf(def)];
  const arm = TOWN_ARMS[armOf(id, def)];
  const d = arm.attack.damage;
  return {
    ...was,
    animal: undefined,
    attack: own ?? { ...arm.attack, damage: [Math.max(1, Math.round(d[0] * rank.harm)), Math.max(1, Math.round(d[1] * rank.harm))] },
    spells: own ? undefined : arm.spells?.map((s) => ({ ...s, power: (s.power ?? 1) * rank.harm })),
    aggroRadius: rank.sight,
    leashRadius: TOWN_WRATH.leash,
    runWhenChasing: true,
    flees: rank.flees || undefined,
    mends: TOWN_WRATH.mends,
    xp: 0,
  };
}

/** The health of a townsperson, at peace or not (Living.makeNpc). */
export function townHp(def: PersonDef): number {
  return TOWN_RANKS[rankOf(def)].hp;
}

interface Rising {
  /** The band they fight in. */
  pack: Pack & { members: Brain[] };
  /** Seconds since any of them fought. */
  quiet: number;
}

/** Nearer than this, metres, someone who hires out takes up a blade, not a bow. */
const ARMS_CLOSE = 5;

const SHOUTS = { help: ["Help! Help!", "Watch! To me!", "Murder! Help!"], sight: ["There! Get them!", "You! Again!", "Seize them!"], join: ["Get them!", "Stop them!", "At them!"] };

export class Uproar {
  /** Blows the player has dealt each person lately: how many, and when the last (seconds). */
  private blows = new Map<string, { n: number; at: number }>();
  /** Towns (or, for those without one, the one who cried) up in arms. */
  private risings = new Map<string, Rising>();
  /** Those fighting, with their peaceful definition and their rising. */
  private angry = new Map<Npc, { def: CharacterDef; attack: AttackDef; town: string }>();
  private time = 0;
  private look = 0;

  constructor(private readonly g: Game) {}

  /** Fighting the player just now (the town is up and they are in it). */
  armed(n: Npc): boolean {
    return this.angry.has(n);
  }

  /** The player has struck `n` for `dmg` (killed them, if they are dead): the second blow, a hard
   *  one or a death is a cry for help. */
  struck(n: Npc, dmg: number): void {
    if (!n.who || this.angry.has(n) || !this.may(n, true)) return;
    const id = n.who.id;
    const last = this.blows.get(id);
    const count = last && this.time - last.at < TOWN_WRATH.remember ? last.n + 1 : 1;
    this.blows.set(id, { n: count, at: this.time });
    if (!n.c.alive || count >= 2 || dmg >= n.c.maxHp * TOWN_WRATH.bigBlow) this.cry(n, true);
  }

  update(dt: number): void {
    const g = this.g;
    this.time += dt;
    for (const [n, s] of this.angry) {
      if (!g.npcs.includes(n)) this.angry.delete(n);
      else if (!n.c.alive) {
        // A body is no longer anyone's foe.
        n.c.def = s.def;
        n.c.attack = s.attack;
        n.c.faction = "neutral";
        this.angry.delete(n);
      }
    }
    for (const [town, r] of this.risings) {
      r.pack.members = r.pack.members.filter((b) => [...this.angry.keys()].some((n) => n.brain === b));
      const fighting = r.pack.members.filter((b) => b.mode === "chase");
      r.quiet = fighting.length && g.player.alive ? 0 : r.quiet + dt;
      if (r.quiet > TOWN_WRATH.calm) {
        this.risings.delete(town);
        for (const [n, s] of [...this.angry]) if (s.town === town) this.calm(n);
        continue;
      }
      // Those of the town who come by while it fights join in; and while it is still up, those
      // the player meets anywhere (through a door, in the next street) who see them.
      if (this.look <= 0) {
        for (const n of g.npcs) {
          if (!this.may(n) || townOf(n.who!.id) !== town) continue;
          const near = fighting.some((b) => Math.hypot(b.self.pos.x - n.c.pos.x, b.self.pos.y - n.c.pos.y) < this.hearing(n));
          if (near || this.sees(n)) this.turn(n, town, r, true);
        }
      }
    }
    if ((this.look -= dt) <= 0) {
      this.look = 0.5;
      this.watch();
    }
  }

  /** Anyone who thinks badly enough of the player and sees them calls the town on them. */
  private watch(): void {
    const g = this.g;
    const p = g.player;
    if (!p.alive || p.hidden) return;
    for (const n of g.npcs) {
      if (!this.may(n) || (n.brain as AnimalBrain).asleep) continue;
      if (g.people.memory(n.who!.id, n.who!.def).opinion > TOWN_WRATH.onSight || !this.sees(n)) continue;
      this.cry(n, false);
      return;
    }
  }

  /** `n`, awake, sees the player within their notice (less if they sneak). */
  private sees(n: Npc): boolean {
    const p = this.g.player;
    if (!p.alive || p.hidden || (n.brain as AnimalBrain).asleep) return false;
    const sight = TOWN_RANKS[rankOf(n.who!.def)].sight * (p.sneaking ? 0.5 : 1);
    return Math.hypot(p.pos.x - n.c.pos.x, p.pos.y - n.c.pos.y) <= sight && this.g.world.lineClear(n.c.pos, p.pos, 0.05);
  }

  /** Could `n` take up arms: a townsperson about their own business (not in the party or the
   *  player's company), on a sheet that can strike, or someone who hires out, with their kit.
   *  `hurt`: just struck, so even if they could not fight they count. */
  private may(n: Npc, hurt = false): boolean {
    const g = this.g;
    if (!n.who || !n.c.alive || n.summoned || n.leaving !== undefined || !(n.brain instanceof AnimalBrain)) return false;
    const id = n.who.id;
    if (g.party.has(id) || g.staff.has(id)) return false;
    return hurt || !!n.kit || n.c.anim.hasState("attack");
  }

  private hearing(n: Npc): number {
    return rankOf(n.who!.def) === "fighter" ? TOWN_WRATH.fighterHearing : TOWN_WRATH.hearing;
  }

  /** `caller` cries out: for help after a blow (`help`: everyone hears), or at the sight of the
   *  player (those who think badly enough of them come). */
  private cry(caller: Npc, help: boolean): void {
    const g = this.g;
    const id = caller.who!.id;
    const town = townOf(id) ?? id;
    let r = this.risings.get(town);
    const fresh = !r;
    if (!r) {
      r = { pack: { goal: null, timer: 0, owner: null, prey: null, members: [], band: true }, quiet: 0 };
      this.risings.set(town, r);
    }
    r.quiet = 0;
    const shout = (help ? SHOUTS.help : SHOUTS.sight)[Math.floor(g.rng() * 3)];
    g.floaters.push({ pos: { x: caller.c.pos.x, y: caller.c.pos.y - 0.4 }, text: shout, color: "#ff8a6a", t: 0, big: true });
    if (fresh) {
      const where = TOWNS[town]?.name;
      g.note({ text: where ? `${caller.who!.def.name} raises the cry: ${where} is up in arms against you` : `${caller.who!.def.name} raises the cry against you`, color: "#e08060" });
    }
    if (caller.c.alive && this.may(caller)) this.turn(caller, town, r, false);
    for (const n of [...g.npcs]) {
      if (n === caller || !this.may(n)) continue;
      const near = Math.hypot(n.c.pos.x - caller.c.pos.x, n.c.pos.y - caller.c.pos.y);
      const ours = townOf(n.who!.id) === town;
      if (near > (ours ? TOWN_WRATH.townReach : this.hearing(n))) continue;
      if ((n.brain as AnimalBrain).asleep && near > TOWN_WRATH.wakes) continue;
      if (!help && g.people.memory(n.who!.id, n.who!.def).opinion > TOWN_WRATH.joins) continue;
      this.turn(n, town, r, g.rng() < 0.3);
    }
    g.people.save();
  }

  /** `n` takes up arms with the rest of `town`. */
  private turn(n: Npc, town: string, r: Rising, shout: boolean): void {
    const g = this.g;
    const who = n.who!;
    if (g.talkingTo(n)) g.endTalk();
    if (n.seat) g.living.standUp(n);
    if (n.bed) g.living.wakeUp(n);
    const was = n.c.def;
    const attack = n.c.attack;
    // Someone who hires out takes up what is in their Equip squares, as in the party: a blade for
    // a foe at hand, a bow for one further off (kept for the fight).
    if (n.kit) g.takeArms(n, Math.hypot(g.player.pos.x - n.c.pos.x, g.player.pos.y - n.c.pos.y) < ARMS_CLOSE);
    n.c.def = fighting(was, who.id, who.def, n.kit ? n.c.attack : null);
    n.c.attack = n.c.def.attack;
    n.c.faction = "monster";
    const brain = new Brain(n.c, { ...n.c.pos }, g.rng);
    brain.wild = g.wild;
    brain.pack = r.pack;
    r.pack.members.push(brain);
    n.brain = brain;
    g.brains.set(n.c, brain);
    brain.provoke(g.player);
    this.angry.set(n, { def: was, attack, town });
    g.people.sway(g.people.memory(who.id, who.def), TOWN_WRATH.joinOpinion);
    if (shout) g.floaters.push({ pos: { x: n.c.pos.x, y: n.c.pos.y - 0.4 }, text: SHOUTS.join[Math.floor(g.rng() * 3)], color: "#ffb08a", t: 0, big: false });
  }

  /** Back about their business, hurt or not. */
  private calm(n: Npc): void {
    const s = this.angry.get(n);
    if (!s) return;
    this.angry.delete(n);
    n.c.def = s.def;
    n.c.attack = s.attack;
    if (n.kit) this.g.takeArms(n, null);
    if (n.c.alive) this.g.toTownsfolk(n);
  }

  /** Everyone stands down at once (the player slept, or the game was loaded). */
  calmAll(): void {
    for (const n of [...this.angry.keys()]) this.calm(n);
    this.risings.clear();
    this.blows.clear();
  }
}
