// A fight worked out blow by blow, for an outing nobody is there to see. Docs: docs/company.md, Danger.
//
// It goes by the numbers of the real one (Game.hit): each one's weapon, skill, armour, shield and
// charms, and each creature's HP, attacks with their own timers, resistances and tricks. Where
// everyone stands is not worked out: a blow simply finds its mark or not, by one chance
// (COMPANY.danger.hit), tuned until these fights come out as the real ones do
// (`game.company.trial` in the console, company/trial.ts).
//
// Pure: the same seed gives the same fight.

import { BADLY_HURT } from "../ai";
import { ARROW_SPENT } from "../data/combat";
import { COMPANY } from "../data/company";
import { DEFS } from "../data/creatures";
import { SPELLS } from "../data/spells";
import { WEAPONS } from "../data/weapons";
import { type AltAttack, type DamageKind, type Inflict, type Kin, type SheetKey, ofKin } from "../defs";
import { SPELL_CRIT, type SpellId, cannotCast, spellHarm, spellKind, spellPower } from "../magic";
import { fightsByMagic, takeArms } from "../membermagic";
import { BLOCK_STOPS, BLOCK_STOPS_HEAVY, CRIT_HARM, type Hero, ITEMS, type SkillId, type Stack } from "../rpg";
import type { Pace } from "../workdata";

type Rng = () => number;

export interface Fighter {
  id: string;
  kit: Hero;
  hp: number;
  /** Runs whatever the order is, and is never killed. */
  child?: boolean;
  /** Runs, or has lost their nerve, and is out of the fight whatever the others do. */
  shy?: boolean;
  /** Fights to the end, however badly it goes. */
  stands?: boolean;
}

export interface Foe {
  kind: SheetKey;
  hp: number;
}

export interface Ground {
  /** Seconds one of the explorer's clips takes (people are all drawn on sheets like it). */
  clip(state: string): number;
  /** How fast people run, metres a second. */
  run: number;
  paces: Record<string, Pace>;
  /** How far apart they are when they see each other, metres. */
  gap: number;
}

export interface Outcome {
  /** won: every foe is dead or has fled; fled: the outing ran; lost: they are all dead. */
  end: "won" | "fled" | "lost";
  /** Real seconds it took. */
  secs: number;
  /** Each fighter's HP (0: dead), and what they did and took, to learn by. */
  us: { hp: number; landed: Partial<Record<SkillId, number>>; taken: number; raw: number }[];
  /** Each foe's HP (0: dead). */
  foes: number[];
  /** What was drunk out of the pack, and out of each one's own bag (by their number). */
  pack: string[];
  bags: [who: number, item: string][];
  /** The arrows equipped that each one lost or broke. */
  arrows: [who: number, item: string][];
}

/** Seconds after a blow in which another does no harm (Character.takeHit). */
const SPARED = 0.25;
/** Seconds a blow puts someone off their next, if they were about to strike. */
const STAGGER = 0.35;
/** Seconds between someone's blows, and after a spell (ai.ts, CompanionBrain). */
const PAUSE = 0.35;
const CAST_PAUSE = 1.1;
/** Seconds from one foe to the next, and a potion takes before another (Game.updateMembers). */
const TURN = 0.8;
const DRINK = 3;
/** How much likelier foes are to go for someone at their throat than for an archer or a caster. */
const NEARER = 3;
/** No fight lasts longer, seconds: then they have lost each other. */
const LONGEST = 240;

interface Blow {
  damage: [number, number];
  kind?: DamageKind;
  heavy?: boolean;
  inflicts?: Inflict;
  magic?: boolean;
  unavoidable?: boolean;
}

interface One {
  us: boolean;
  i: number;
  hp: number;
  max: number;
  /** Out of the fight, though alive: it has fled. */
  gone?: boolean;
  /** When it can next do something, and until when blows do it no harm. */
  ready: number;
  spared: number;
  target: One | null;
  /** Harm a second from wounds and venom, each until a time. */
  wounds: { rate: number; until: number }[];
  /** Shoots or casts: need not close in. */
  far: boolean;
  // People
  kit?: Hero;
  arrows: Stack[];
  me: number;
  charges: number;
  drank: number;
  // Creatures
  /** It has come to blows with whoever it is after. */
  closed?: boolean;
  kind?: SheetKey;
  alts: { a: AltAttack | null; spell?: SpellId; power?: number; charge?: boolean; air?: boolean; every: [number, number]; due: number }[];
  aloft: number;
  flights: number;
  unmended: number;
}

/** A fight; or, if they all run, a chase from the first. The kits are left as they were. */
export function skirmish(fighters: Fighter[], foes: Foe[], run: boolean, ground: Ground, pack: string[], rng: Rng): Outcome {
  const drawn = fighters.map((f) => f.kit.drawn);
  try {
    return workOut(fighters, foes, run, ground, pack, rng);
  } finally {
    fighters.forEach((f, i) => (f.kit.drawn = drawn[i]));
  }
}

function workOut(fighters: Fighter[], foes: Foe[], run: boolean, ground: Ground, pack: string[], rng: Rng): Outcome {
  const { hit } = COMPANY.danger;
  const between = ([lo, hi]: [number, number]) => lo + rng() * (hi - lo);
  const out: Outcome = { end: "won", secs: 0, us: fighters.map((f) => ({ hp: f.hp, landed: {}, taken: 0, raw: 0 })), foes: [], pack: [], bags: [], arrows: [] };
  const potions = healers(pack);
  const own = fighters.map((f) => healers(f.kit.bag.flatMap((s) => (s ? new Array<string>(s.qty).fill(s.id) : []))));

  // They begin with whatever strikes from furthest off.
  for (const f of fighters) takeArms(f.kit, false);
  const us = fighters.map((f, i): One => ({
    us: true, i, hp: f.hp, max: f.kit.maxHp, ready: 0, spared: 0, target: null, wounds: [], far: f.kit.shoots || fightsByMagic(f.kit),
    kit: f.kit, me: f.kit.maxMe, charges: f.kit.charged ? f.kit.chargesLeft(f.kit.gear.main!) : 0, arrows: f.kit.arrows.flatMap((s) => (s ? [{ ...s }] : [])), drank: -DRINK, alts: [], aloft: 0, flights: 0, unmended: 0,
  }));
  const them = foes.map((f, i): One => {
    const d = DEFS[f.kind];
    const alts: One["alts"] = [];
    for (const a of [d.alt, ...(d.alts ?? [])]) if (a) alts.push({ a, every: a.every, due: between(a.every) / 2 });
    for (const s of d.spells ?? []) alts.push({ a: null, spell: s.spell, power: s.power, every: s.every, due: between(s.every) / 2 });
    if (d.flyer?.swoop) alts.push({ a: d.flyer.swoop, air: true, every: d.flyer.swoop.every, due: 0 });
    if (d.charge) alts.push({ a: { ...d.charge, state: "charge", hitFrame: 0, range: 0, arc: 0, cooldown: 0, heavy: true }, every: d.charge.every, due: between(d.charge.every) / 2, charge: true });
    return {
      us: false, i, hp: f.hp, max: d.maxHp, ready: 0, spared: 0, target: null, wounds: [], far: !!d.attack.shot || !!d.spells?.length,
      kind: f.kind, arrows: [], me: 0, charges: 0, drank: 0, alts, aloft: 0, flights: 0, unmended: 0,
    };
  });
  /** Those who have broken off a fight that others go on with. */
  const off = new Set<One>();
  const standing = (side: One[]) => side.filter((o) => o.hp > 0 && !o.gone);
  const fighting = (side: One[]) => standing(side).filter((o) => !o.us || !(fighters[o.i].child || fighters[o.i].shy || off.has(o)));
  const speed = (o: One) => (o.us ? ground.run * o.kit!.swiftness : ground.paces[o.kind!]?.run ?? ground.run);

  let now = 0;

  // ---------------------------------------------------------------- blows

  const hurt = (o: One, harm: number) => {
    o.hp = Math.max(0, o.hp - harm);
    // Children are let go, however hard it goes with them.
    if (o.us && fighters[o.i].child) o.hp = Math.max(1, o.hp);
    if (o.us) out.us[o.i].taken += harm;
  };

  const inflict = (o: One, x: Inflict | undefined) => {
    if (!x || o.hp <= 0 || rng() >= x.chance || rng() < (o.kit?.charm.ward?.[x.ailment] ?? 0)) return;
    if (x.ailment === "stun" || x.ailment === "root") o.ready = Math.max(o.ready, now + x.seconds);
    else if (x.ailment === "poison" || x.ailment === "bleed" || x.ailment === "burn") o.wounds = [...o.wounds.filter((w) => w.until > now + x.seconds), { rate: Math.max(1, Math.round(x.power ?? 1)), until: now + x.seconds }];
  };

  /** One blow or shot of anyone's at anyone, as Game.hit has it. */
  const strike = (from: One, to: One, b: Blow, sure = 1): void => {
    if (to.hp <= 0 || now < to.spared || rng() >= hit * sure) return;
    const def = to.kind && DEFS[to.kind];
    const { kit } = from;
    const worn = to.kit;
    if (def?.dodge && !b.unavoidable && rng() < 0.5 && rng() < def.dodge) return;
    if (worn && !b.magic && !b.unavoidable && rng() < (worn.charm.dodge ?? 0)) return;
    const edge = kit && !b.magic ? kit.edge : undefined;
    let harm = b.damage[0] + Math.floor(rng() * (b.damage[1] - b.damage[0] + 1));
    if (kit && rng() < (b.magic ? SPELL_CRIT : kit.critChance)) harm = Math.round(harm * CRIT_HARM);
    const resist = (kind?: DamageKind) => (!kind ? 1 : worn ? Math.max(0, 1 - (worn.charm.resist?.[kind] ?? 0)) : def?.resist?.[kind] ?? 1);
    let mult = resist(b.kind);
    const bane = edge?.bane && ofKin(to.kind!, edge.bane.kin) ? edge.bane : undefined;
    if (bane && !bane.slays) mult *= bane.mult ?? 2;
    for (const [kin, w] of Object.entries(worn?.charm.kinWard ?? {}) as [Kin, number][]) if (ofKin(from.kind!, kin)) mult *= Math.max(0, 1 - w);
    // Its guard is to the front: the more there are at it, the fewer it can face.
    if (def?.guard && rng() < 1 / Math.max(1, standing(us).filter((o) => o.target === to).length)) mult *= def.guard.mult;
    harm = Math.round(harm * mult);
    let burns = b.kind === "fire";
    const more = (kind: DamageKind, n: number) => {
      harm += Math.round(n * resist(kind));
      if (kind === "fire") burns = true;
    };
    if (kit && !b.magic) for (const [kind, n] of Object.entries(kit.charm.harm ?? {}) as [DamageKind, number][]) more(kind, n);
    if (edge?.harm) more(edge.harm.kind, edge.harm.damage);
    if (bane?.slays) harm = Math.max(harm, Math.ceil(to.hp));
    if (def?.regen?.stoppedBy === "fire" && burns) to.unmended = now + def.regen.pause;
    if (harm <= 0) return;
    const raw = harm;
    const blocked = !!worn && !b.unavoidable && rng() < worn.blockChance;
    if (blocked) harm = Math.max(1, Math.round(harm * (1 - (b.heavy ? BLOCK_STOPS_HEAVY : BLOCK_STOPS))));
    if (worn) harm = worn.damageTaken(harm);
    hurt(to, harm);
    to.spared = now + Math.max(SPARED, def?.blinks ?? 0);
    to.ready = Math.max(to.ready, now + STAGGER);
    if (to.us) out.us[to.i].raw += raw;
    if (from.us) {
      const { landed } = out.us[from.i];
      if (!b.magic) landed[kit!.weaponSkill] = (landed[kit!.weaponSkill] ?? 0) + 1;
      if (kit!.charm.drain) from.hp = Math.min(from.max, from.hp + harm * kit!.charm.drain);
    } else if (worn?.charm.thorns && !b.magic && !from.far) hurt(from, worn.charm.thorns);
    if (!blocked) inflict(to, b.inflicts);
    if (kit && !b.magic && !blocked) inflict(to, kit.weaponInflicts);
    if (!def) return;
    // Badly hurt, one that knows when it is beaten makes off; a flyer takes to the air.
    if (to.hp > 0 && def.flees && to.hp < to.max * def.flees) to.gone = true;
    const up = def.flyer?.takeOffAt;
    if (up && to.hp > to.max * (def.flyer!.groundBelow ?? 0) && to.hp < to.max * (up[to.flights] ?? 0)) {
      to.flights++;
      to.aloft = now + (def.flyer!.airTime ?? 0);
    }
  };

  /** Whom someone goes for now: whoever they were at, or another. */
  const mark = (o: One): One | null => {
    if (o.target && o.target.hp > 0 && !o.target.gone && !off.has(o.target)) return o.target;
    const open = fighting(o.us ? them : us);
    const near = (x: One) => (x.far ? 1 : NEARER);
    let pick = rng() * open.reduce((n, x) => n + near(x), 0);
    const to = open.find((x) => (pick -= near(x)) < 0) ?? open[0] ?? null;
    if (o.target && to && !o.far) o.ready += TURN;
    return (o.target = to);
  };

  // ---------------------------------------------------------------- what each does with a turn

  const creature = (o: One): void => {
    const d = DEFS[o.kind!];
    const to = mark(o);
    if (!to) return;
    const clip = (state: string) => ground.paces[o.kind!]?.clips[state] ?? 1;
    const often = d.enrage && o.hp < o.max * d.enrage.below ? d.enrage.faster : 1;
    const air = o.aloft > now;
    if (!o.far && !air) o.closed = true;
    const crowd = standing(us).filter((x) => x.target === o && !x.far).length;
    const alt = o.alts.find((x) => x.due <= now && !!x.air === air && !(x.a?.when === "crowded" && crowd < 2) && !(x.a?.when === "far" && !to.far));
    if (alt) {
      alt.due = now + between(alt.every) / often;
      if (alt.spell) {
        const e = SPELLS[alt.spell].effect;
        const power = alt.power ?? 1;
        if (e.kind === "heal") {
          const worst = standing(them).sort((x, y) => x.hp / x.max - y.hp / y.max)[0];
          if (worst.hp < worst.max * 0.75) worst.hp = Math.min(worst.max, worst.hp + Math.round(e.hp * power));
        } else if ("damage" in e) {
          const harm = e.damage.map((n) => Math.round(n * power)) as [number, number];
          for (const x of e.kind === "blast" || e.kind === "area" ? fighting(us) : [to]) strike(o, x, { damage: harm, kind: spellKind(alt.spell), magic: true, inflicts: "inflicts" in e ? e.inflicts : undefined });
        }
        o.ready = now + clip("cast") + 0.6;
        return;
      }
      const a = alt.a!;
      // A breath goes on for its seconds, and they get out of its way as they can.
      const harm = a.breath ? a.damage.map((n) => n * a.breath!.seconds) as [number, number] : a.damage;
      for (const x of a.breath || a.arc >= 360 ? fighting(us).filter((x) => !x.far || a.breath) : [to]) strike(o, x, { ...a, damage: harm });
      o.ready = now + clip(a.state) + a.cooldown;
      return;
    }
    if (!air) strike(o, to, d.attack);
    o.ready = now + clip(d.attack.state) + d.attack.cooldown + (d.flyer?.always ? between(d.flyer.climb ?? [0, 0]) : 0);
  };

  /** Drinks whatever heals most, of their own or out of the pack. */
  const drink = (o: One): boolean => {
    if (now < o.drank + DRINK) return false;
    const mine = own[o.i].shift();
    const item = mine ?? potions.shift();
    if (!item) return false;
    if (mine) out.bags.push([o.i, mine]);
    else out.pack.push(item);
    o.hp = Math.min(o.max, o.hp + ITEMS[item].heal!);
    o.drank = now;
    o.ready = now + PAUSE;
    return true;
  };

  /** The spell worth most for its ME: mending whoever is badly off, or harm. */
  const cast = (o: One, to: One): boolean => {
    const kit = o.kit!;
    const open = kit.spells.filter((id) => SPELLS[id].cost <= o.me && !cannotCast(kit, id, true));
    const spend = (id: SpellId) => {
      o.me -= SPELLS[id].cost;
      o.ready = now + Math.max(CAST_PAUSE, SPELLS[id].cooldown);
    };
    const low = standing(us).sort((x, y) => x.hp / x.max - y.hp / y.max)[0];
    if (low.hp < low.max * 0.5) {
      const heal = open.filter((id) => SPELLS[id].effect.kind === "heal").sort((a, b) => SPELLS[b].cost - SPELLS[a].cost)[0];
      const e = heal && SPELLS[heal].effect;
      if (e?.kind === "heal" && e.hp) {
        for (const x of e.party ? standing(us) : [low]) x.hp = Math.min(x.max, x.hp + e.hp * spellPower(kit, heal));
        spend(heal);
        return true;
      }
    }
    if (!o.far) return false;
    let best: { id: SpellId; worth: number; marks: One[]; damage: [number, number]; inflicts?: Inflict } | null = null;
    for (const id of open) {
      const e = SPELLS[id].effect;
      if (e.kind !== "bolt" && e.kind !== "area" && e.kind !== "curse") continue;
      const power = spellPower(kit, id) * spellHarm(kit, id) * (e.kind === "bolt" && e.count ? 1 + (e.count - 1) * 0.5 : 1);
      const damage: [number, number] = [Math.round(e.damage[0] * power), Math.round(e.damage[1] * power)];
      // A burst catches a couple more.
      const marks = [to, ...(e.kind === "area" || (e.kind === "bolt" && (e.burst || e.chain)) ? standing(them).filter((x) => x !== to).slice(0, 2) : [])];
      const worth = marks.reduce((n, x) => n + Math.min(x.hp, ((damage[0] + damage[1]) / 2) * (DEFS[x.kind!].resist?.[spellKind(id)] ?? 1)), 0) / Math.sqrt(SPELLS[id].cost);
      if (!best || worth > best.worth) best = { id, worth, marks, damage, inflicts: e.inflicts };
    }
    if (!best || best.worth <= 0) return false;
    for (const x of best.marks) strike(o, x, { damage: best.damage, kind: spellKind(best.id), magic: true, inflicts: best.inflicts });
    spend(best.id);
    return true;
  };

  const person = (o: One): void => {
    const kit = o.kit!;
    if (o.hp < o.max * BADLY_HURT) {
      if (drink(o)) return;
      // Nothing to drink: they keep away from the worst of it, and strike less.
      if (!o.far && rng() < COMPANY.danger.hangBack) {
        o.ready = now + 1;
        return;
      }
    }
    const to = mark(o);
    if (!to) return;
    // A blade for those at their throat, and a bow for the rest, if they have both.
    if (kit.ready.some((s) => s)) {
      if (takeArms(kit, to.aloft <= now && standing(them).some((x) => x.closed && x.target === o && x.aloft <= now))) o.ready = Math.max(o.ready, now) + PAUSE;
      o.far = kit.shoots || fightsByMagic(kit);
    }
    if (kit.spells.length && cast(o, to)) return;
    const w = WEAPONS[kit.weapon];
    const every = ground.clip(w.attack.state) / (kit.attackRate * (w.pace ?? 1)) + PAUSE;
    o.ready = Math.max(o.ready, now) + every;
    const shot = kit.charged && o.charges > 0 ? SPELLS[kit.charged.spell].effect : null;
    const high = to.aloft > now || (!!DEFS[to.kind!].flyer?.always && rng() < 0.5);
    if (shot?.kind === "bolt") {
      o.charges--;
      const power = kit.charged!.power ?? 1;
      strike(o, to, { damage: [Math.round(shot.damage[0] * power), Math.round(shot.damage[1] * power)], kind: spellKind(kit.charged!.spell), magic: true, inflicts: shot.inflicts });
    } else if (!high || w.shot) {
      const quiver = kit.usesArrows ? o.arrows[0] : undefined;
      const am = quiver && ITEMS[quiver.id].ammo;
      if (quiver && rng() < ARROW_SPENT) {
        out.arrows.push([o.i, quiver.id]);
        if (--quiver.qty <= 0) o.arrows.shift();
      }
      const plus = am?.damage ?? 0;
      strike(o, to, { damage: [kit.damage[0] + plus, kit.damage[1] + plus], kind: am?.kind ?? w.kind, inflicts: am?.inflicts ?? w.attack.inflicts });
      // A wide or bursting blade catches another.
      const { edge } = kit;
      const also = (edge?.hits ?? 1) > 1 || edge?.burst || edge?.harm?.chain ? standing(them).find((x) => x !== to) : undefined;
      if (also) strike(o, also, { damage: kit.damage, kind: w.kind }, edge?.hits ? 0.6 : 0.3);
    }
  };

  // ---------------------------------------------------------------- the fight, and running from it

  /** Time goes on to `t`: wounds bleed, and what mends mends. */
  const pass = (t: number) => {
    for (const o of [...standing(us), ...standing(them)]) {
      for (const w of o.wounds) hurt(o, w.rate * Math.max(0, Math.min(t, w.until) - now));
      o.wounds = o.wounds.filter((w) => w.until > t);
      if (o.hp <= 0) continue;
      const regen = o.kit ? o.kit.charm.hpRegen ?? 0 : now >= o.unmended ? DEFS[o.kind!].regen?.perSecond ?? 0 : 0;
      o.hp = Math.min(o.max, o.hp + regen * (t - now));
    }
    now = t;
  };

  /** They run, and whatever is faster has its teeth in them until it gives up. */
  const chase = (gap: number): void => {
    out.end = "fled";
    const slowest = standing(us).reduce((v, o) => Math.min(v, speed(o)), Infinity);
    if (!Number.isFinite(slowest)) return;
    const start = now;
    let last = now;
    const bites: { t: number; o: One }[] = [];
    for (const o of standing(them)) {
      const d = DEFS[o.kind!];
      const shot = d.attack.shot;
      const leash = d.leashRadius * 1.8;
      const until = start + leash / slowest;
      const quick = speed(o) - slowest;
      // One that shoots does so until they are out of range; the rest must catch them up first.
      const from = shot ? start : quick > 0 ? start + gap / quick : Infinity;
      const to = shot ? Math.min(until, quick > 0 ? until : start + Math.max(0, shot.range - gap) / -quick) : until;
      const every = (ground.paces[o.kind!]?.clips[d.attack.state] ?? 1) + d.attack.cooldown;
      for (let t = from + rng() * every * (shot ? 1 : 0.3); t < to; t += every) bites.push({ t, o });
      last = Math.max(last, Math.min(to, until));
    }
    for (const { t, o } of bites.sort((a, b) => a.t - b.t)) {
      pass(Math.max(now, t));
      const open = standing(us);
      if (!open.length) break;
      // The slowest are the ones caught.
      const to = open[Math.floor(rng() * open.length)];
      strike(o, to, DEFS[o.kind!].attack, COMPANY.danger.running);
    }
    pass(Math.max(now, last));
    // What is in the blood goes on working.
    pass(Math.max(now, ...us.flatMap((o) => o.wounds.map((w) => w.until))));
  };

  const done = (): Outcome => {
    out.secs = now;
    us.forEach((o) => (out.us[o.i].hp = Math.max(0, Math.round(o.hp))));
    out.foes = them.map((o) => Math.max(0, Math.round(o.hp)));
    if (!standing(us).length) out.end = "lost";
    return out;
  };

  if (run || !fighting(us).length) {
    chase(ground.gap);
    return done();
  }
  for (const o of them) o.ready = o.far ? rng() : ground.gap / (speed(o) + ground.run) + rng() * 0.5;
  for (const o of us) o.ready = fighters[o.i].child || fighters[o.i].shy ? Infinity : o.far ? rng() * 0.8 : ground.gap / (ground.run * 1.6) + rng() * 0.5;
  let broken = false;
  while (now < LONGEST) {
    const here = [...fighting(us), ...fighting(them)];
    if (!fighting(us).length || !fighting(them).length) break;
    const next = here.reduce((a, b) => (b.ready < a.ready ? b : a));
    pass(Math.max(now, next.ready));
    if (next.hp > 0 && !next.gone) (next.us ? person : creature)(next);
    if (!broken && fighting(them).length) {
      // It goes badly: someone is down, or half of them can hardly stand. All but those told to fight to the end make off.
      const badly = us.filter((o) => o.hp < o.max * BADLY_HURT).length;
      if (us.some((o) => o.hp <= 0) || badly * 2 >= us.length) {
        broken = true;
        for (const o of fighting(us)) if (!fighters[o.i].stands) off.add(o);
        if (!fighting(us).length) {
          chase(1);
          return done();
        }
      }
    }
  }
  if (!fighting(them).length) pass(Math.max(now, ...us.flatMap((o) => o.wounds.map((w) => w.until))));
  else chase(1);
  return done();
}

/** Of some things carried, those that heal at once, the best first. */
export function healers(items: string[]): string[] {
  return items.filter((id) => ITEMS[id]?.heal && ITEMS[id].instant && !ITEMS[id].cures).sort((a, b) => ITEMS[b].heal! - ITEMS[a].heal!);
}

/** How often, of so many tries, some people would win a fight with nobody dead, if they all stood. They judge by it
 *  whether they are outmatched. */
export function chance(fighters: Fighter[], foes: Foe[], ground: Ground, pack: string[], rng: Rng): number {
  const { trials } = COMPANY.danger;
  const stand = fighters.map((f) => ({ ...f, stands: true }));
  let good = 0;
  for (let i = 0; i < trials; i++) {
    const o = skirmish(stand, foes, false, ground, pack, rng);
    if (o.end === "won" && o.us.every((u) => u.hp > 0)) good++;
  }
  return good / trials;
}
