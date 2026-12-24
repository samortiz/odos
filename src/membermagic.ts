// How a member of the party chooses what to cast (game.ts, memberCast, carries it out): heal
// whoever is hurt, put on a ward when a fight is worth one, then whatever does the most harm
// for its ME. They never throw a spell where it would strike someone who is no foe.

import type { Character } from "./character";
import { SPELLS } from "./data/spells";
import type { DamageKind } from "./defs";
import type { Vec2 } from "./iso";
import { SCHOOL_IDS, type SpellId, cannotCast, spellHarm, spellKind, spellPower } from "./magic";
import type { Hero } from "./rpg";

export interface CastView {
  me: Character;
  kit: Hero;
  /** The player and the party, themselves included, with their kits. */
  friends: { c: Character; kit: Hero | null }[];
  foes: Character[];
  /** The foe they are fighting, if any. */
  target: Character | null;
  /** Everyone about who is neither friend nor foe. */
  bystanders: Character[];
  /** Creatures already fight at the party's side, called or won over. */
  helped: boolean;
  /** Told to see to the wounded, or to flee: they heal, sooner than others would, and cast nothing else. */
  mendsOnly?: boolean;
  ready(id: SpellId): boolean;
  resist(c: Character, kind: DamageKind): number;
  clear(from: Vec2, to: Vec2): boolean;
}

export interface Cast {
  id: SpellId;
  on: Character | null;
  at: Vec2 | null;
}

/** Below these shares of their health a friend is healed, in a fight and out of one. */
const HEAL_FIGHTING = 0.5;
const HEAL_RESTING = 0.7;
/** And for one told to see to the wounded. */
const HEAL_FIRST = 0.8;
/** How far a healing spell reaches a friend, metres. */
const HEAL_REACH = 10;
/** A ward is worth its ME against foes with this much HP between them, and leaves this share
 *  of the pool for the fight itself. */
const WARD_WORTH = 60;
const WARD_LEAVES = 0.35;
/** What holding, slowing or scattering a foe is worth, as damage. */
const CONTROL_WORTH = 8;
/** Someone better with a weapon casts harm only at a foe at least this far off, metres. */
const FIGHTER_CASTS_FROM = 3;

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Does someone fight by magic now: better at it than with the weapon in hand, with a spell that
 *  harms from afar and the ME for it? Then they keep their distance (ai.ts). Out of ME, they
 *  fight as anyone does. */
export function fightsByMagic(kit: Hero): boolean {
  if (!kit.spells.length) return false;
  const best = Math.max(...SCHOOL_IDS.map((s) => kit.school(s)));
  return best >= kit.skill(kit.weaponSkill) && harmsFromAfar(kit);
}

/** Does someone know a spell that harms from afar, with the ME for it? Told to keep at range, they fight by it
 *  whatever else they are good at. */
export function harmsFromAfar(kit: Hero): boolean {
  return kit.spells.some((id) => ["bolt", "area", "curse"].includes(SPELLS[id].effect.kind) && !cannotCast(kit, id));
}

/** Someone hired takes up the weapon in their Equip squares for a foe at close quarters, or further off, if it
 *  serves better than what they hold (Hero.armFor); null: the fight is over, and they hold what they
 *  did. Who fights by magic keeps to what they hold, unless `sure` (they are told how to fight). True if what is in hand changed. */
export function takeArms(kit: Hero, close: boolean | null, sure = false): boolean {
  const was = kit.drawn;
  kit.drawn = null;
  if (close !== null && kit.ready.some((s) => s) && (sure || !fightsByMagic(kit))) kit.drawn = kit.armFor(close);
  return kit.drawn !== was;
}

export function chooseCast(v: CastView): Cast | null {
  const open = v.kit.spells.filter((id) => v.ready(id) && !cannotCast(v.kit, id));
  if (!open.length) return null;
  return healing(v, open) ?? (v.target && !v.mendsOnly ? ward(v, open) ?? harm(v, open, v.target) : null);
}

function healing(v: CastView, open: SpellId[]): Cast | null {
  const near = v.friends.filter((f) => f.c.alive && dist(f.c.pos, v.me.pos) <= HEAL_REACH);
  const missing = (f: CastView["friends"][number]) => Math.max(0, f.c.maxHp - f.c.hp - (f.kit?.mealLeft ?? 0));
  const line = v.mendsOnly ? HEAL_FIRST : v.target ? HEAL_FIGHTING : HEAL_RESTING;
  const hurt = near.filter((f) => missing(f) > f.c.maxHp * (1 - line)).sort((a, b) => missing(b) / b.c.maxHp - missing(a) / a.c.maxHp);
  let best: Cast | null = null;
  let bestWorth = 0;
  for (const id of open) {
    const e = SPELLS[id].effect;
    if (e.kind !== "heal") continue;
    const hp = e.hp * spellPower(v.kit, id) * (e.over && v.target ? 0.5 : 1);
    const ails = (f: CastView["friends"][number]) => (e.cures ?? []).some((a) => a !== "slow" && f.c.ailments[a]);
    // One friend, or everyone in reach of a spell for the whole party.
    const on = hurt[0] ?? near.find(ails);
    if (!on) continue;
    const reached = e.party ? near.filter((f) => f === on || dist(f.c.pos, v.me.pos) <= e.party!) : [on];
    const worth = reached.reduce((n, f) => n + Math.min(hp, missing(f)) + (ails(f) ? 15 : 0), 0) / Math.sqrt(SPELLS[id].cost);
    if (worth > bestWorth) {
      bestWorth = worth;
      best = { id, on: on.c, at: null };
    }
  }
  return best;
}

function ward(v: CastView, open: SpellId[]): Cast | null {
  if (v.foes.reduce((n, f) => n + (dist(f.pos, v.me.pos) < 12 ? f.hp : 0), 0) < WARD_WORTH) return null;
  const byMagic = fightsByMagic(v.kit);
  for (const id of open) {
    const { effect: e, cost } = SPELLS[id];
    if (e.kind !== "buff" || v.kit.blessings.some((b) => b.spell === id) || v.kit.me - cost < v.kit.maxMe * WARD_LEAVES) continue;
    const c = e.charm;
    const guards = c.defense || c.hpRegen || c.thorns || c.resist?.cut;
    if (guards || (byMagic ? c.spellPower : c.harm || c.pace)) return { id, on: null, at: null };
  }
  return null;
}

function harm(v: CastView, open: SpellId[], target: Character): Cast | null {
  const d = dist(target.pos, v.me.pos);
  const fighter = !fightsByMagic(v.kit);
  const inSight = v.clear(v.me.pos, target.pos) && !v.bystanders.some((b) => offLine(b.pos, v.me.pos, target.pos) < b.radius + 0.4);
  const about = (p: Vec2, r: number) => v.foes.filter((f) => dist(f.pos, p) <= r + f.radius);
  const safe = (p: Vec2, r: number) => !v.bystanders.some((b) => dist(b.pos, p) <= r + b.radius);
  const badly = v.friends.some((f) => f.c.alive && f.c.hp < f.c.maxHp * HEAL_FIGHTING);
  let best: Cast | null = null;
  let bestWorth = 0;
  for (const id of open) {
    const { effect: e, cost } = SPELLS[id];
    const power = spellPower(v.kit, id) * spellHarm(v.kit, id);
    const kind = spellKind(id);
    // What a blow of this much does to a foe: no more than it has left.
    const done = (f: Character, dmg: [number, number], share = 1) => Math.min(f.hp, ((dmg[0] + dmg[1]) / 2) * power * share * v.resist(f, kind));
    let worth = 0;
    let cast: Cast = { id, on: target, at: { ...target.pos } };
    if (e.kind === "bolt") {
      if (d > e.range - 1 || !inSight || (fighter && d < FIGHTER_CASTS_FROM) || (e.burst && !safe(target.pos, e.burst)) || (e.chain && !safe(target.pos, 5))) continue;
      const others = about(target.pos, e.burst ?? (e.chain ? 4 : 0)).filter((f) => f !== target).slice(0, e.chain ?? Infinity);
      worth = done(target, e.damage, e.count ? 1 + (e.count - 1) * 0.5 : 1);
      if (e.burst || e.chain) worth += others.reduce((n, f) => n + done(f, e.damage, 0.5), 0);
      if (e.inflicts?.ailment === "burn" && !target.ailments.burn) worth += Math.min(target.hp, (e.inflicts.power ?? 0) * e.inflicts.seconds * v.resist(target, "fire"));
    } else if (e.kind === "area") {
      if (d > e.range || !v.clear(v.me.pos, target.pos) || !safe(target.pos, e.radius)) continue;
      worth = about(target.pos, e.radius).reduce((n, f) => n + done(f, e.damage), 0);
    } else if (e.kind === "blast") {
      if (!safe(v.me.pos, e.radius)) continue;
      worth = about(v.me.pos, e.radius).reduce((n, f) => n + done(f, e.damage), 0);
      cast = { id, on: null, at: null };
    } else if (e.kind === "curse") {
      if (d > e.range || target.ailments[e.inflicts.ailment]) continue;
      worth = done(target, e.damage) + (e.inflicts.ailment === "burn"
        ? Math.min(target.hp, (e.inflicts.power ?? 0) * e.inflicts.seconds * v.resist(target, "fire")) : Math.min(target.hp, CONTROL_WORTH));
    } else if (e.kind === "bind") {
      if (d > e.range || target.rooted > 0) continue;
      worth = done(target, e.damage) + Math.min(target.hp, (badly ? 2 : 1) * CONTROL_WORTH);
    } else if (e.kind === "fear") {
      const near = about(v.me.pos, e.radius).length;
      if (near < 3 && !(badly && near)) continue;
      worth = near * CONTROL_WORTH;
      cast = { id, on: null, at: null };
    } else if (e.kind === "summon") {
      if (v.helped || v.foes.reduce((n, f) => n + f.hp, 0) < WARD_WORTH) continue;
      worth = 60;
      cast = { id, on: null, at: null };
    } else continue;
    worth /= Math.sqrt(cost);
    if (worth > bestWorth) {
      bestWorth = worth;
      best = cast;
    }
  }
  return best;
}

/** How far a point is from the line between two others. */
function offLine(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}
