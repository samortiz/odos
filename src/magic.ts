// Magic: the schools, the spells, magic energy (ME), and what casting each spell needs.
//
// Spells are written into the character's book (Hero.spells) by reading a scroll (an item with
// a `spell`, clicked in the bag) or by being taught (the `spell` effect in a conversation). Any
// spell can go in the book; casting it is another matter.
//
// Every spell belongs to a school (its major school: Fire, Frost, Energy...) and may draw on a
// second (its minor school). Each cast is practice in both: the major school gets the spell's
// ME cost in practice, the minor school MINOR_SHARE of it. A school's level opens its harder
// spells (`needs`: Firebolt needs Fire 3) and makes its spells stronger (spellPower). Every
// school has a spell that needs nothing, to start it with.
//
// Casting spends ME, which comes back over time; every point spent also slowly deepens the
// pool (max ME), so more can be cast before resting.
//
// Spells are cast from the hotbar (drag one there from the Spells tab of the panel) or by
// clicking them in the book. How the game casts each is in game.ts (castSpell); what a spell
// does is its `effect` here.

import type { DamageKind, WeaponKind } from "./defs";
import type { Hero } from "./rpg";

// ------------------------------------------------------------------ schools

export type School = "energy" | "fire" | "frost" | "healing" | "summoning" | "beasts";

export interface SchoolDef {
  name: string;
  /** Its colour, for its name and level in the book. */
  tint: string;
  text: string;
}

export const SCHOOLS: Record<School, SchoolDef> = {
  energy: { name: "Energy", tint: "#b9a4ff", text: "Raw force: darts of light, and the crack of the air itself." },
  fire: { name: "Fire", tint: "#ff9a3c", text: "Flame called from nothing, and thrown." },
  frost: { name: "Frost", tint: "#7fd6e8", text: "Cold that bites and holds." },
  healing: { name: "Healing", tint: "#ff8f8f", text: "Mending flesh, and blessings on the body." },
  summoning: { name: "Summoning", tint: "#cfe9a8", text: "Calling things to your side: lights, and in time, more." },
  beasts: { name: "Beasts", tint: "#d8b37a", text: "Speaking to the wild in words older than ours." },
};
export const SCHOOL_IDS = Object.keys(SCHOOLS) as School[];

/** A school's practice toward its next level comes from casting its spells: the cost in ME for
 *  the major school, this share of it for the minor. */
export const MINOR_SHARE = 0.4;
export const MAX_SCHOOL = 50;

/** Practice needed to go from a school level to the next. */
export function schoolNeed(level: number): number {
  return Math.round(20 * Math.pow(level, 1.5));
}

// ------------------------------------------------------------------ spells

export type SpellId =
  | "magic_missile" | "thunderclap" | "spark" | "firebolt" | "frost_shard" | "binding"
  | "mend" | "will_o_wisp" | "soothe_beast";

/**
 * How a spell is aimed. `point`: at the ground under the mouse pointer, which a bolt flies
 * toward (from a key: where the pointer is when it is pressed; from a click on the hotbar:
 * the next click picks the spot). `creature`: at someone under the pointer (or nearest to
 * it). `self`: no aim, cast at once.
 */
export type SpellTarget = "point" | "creature" | "self";

/** What a spell does (game.ts carries it out). */
export type SpellEffect =
  /** A bolt flies at the spot until it strikes someone or something; `burst` hurts all foes
   *  within that many metres of where it lands (at half damage, but the one it struck);
   *  `hold` keeps the one struck to the spot for that many seconds. */
  | { kind: "bolt"; damage: [number, number]; speed: number; range: number; color: string; size: number; burst?: number; hold?: number; knockback: number }
  /** Holds a creature to the spot for `seconds`, with a little damage. */
  | { kind: "bind"; damage: [number, number]; seconds: number; range: number }
  /** Heals the caster. */
  | { kind: "heal"; hp: number }
  /** A light that follows the caster for `seconds`. */
  | { kind: "light"; seconds: number; radius: number }
  /** A blast round the caster: every foe within `radius` metres is hurt and thrown back. */
  | { kind: "blast"; damage: [number, number]; radius: number; knockback: number }
  /** Calms an animal for `seconds`: it stops fighting or fleeing and lets you near. */
  | { kind: "soothe"; seconds: number; range: number };

export interface SpellDef {
  name: string;
  /** The school it belongs to, and the one it also draws on (practised at MINOR_SHARE). */
  major: School;
  minor?: School;
  /** ME spent on each cast. */
  cost: number;
  /** How much stronger it grows a level of its major school (default 0.03): Mend grows slowly,
   *  so a practised healer can't simply outlast every blow. */
  grows?: number;
  target: SpellTarget;
  /** Seconds before it can be cast again. */
  cooldown: number;
  effect: SpellEffect;
  /** What it needs before it can be cast: school levels, and anything else. */
  needs?: { schools?: Partial<Record<School, number>>; weapon?: WeaponKind; level?: number };
  /** The glyph on its hotbar square and in the book (24 x 24 SVG), and its colour. */
  glyph: string;
  tint: string;
  text: string;
}

export const SPELLS: Record<SpellId, SpellDef> = {
  // Energy
  magic_missile: {
    name: "Magic Missile", major: "energy", cost: 5, target: "point", cooldown: 0.6,
    effect: { kind: "bolt", damage: [6, 10], speed: 16, range: 14, color: "#b9a4ff", size: 0.16, knockback: 1.5 },
    glyph: '<path d="M3 21l7-7"  stroke="currentColor" stroke-width="2" fill="none" opacity="0.6"/><path d="M14.5 2.5l1.6 4.6 4.6 1.6-4.6 1.6-1.6 4.6-1.6-4.6L8.3 8.7l4.6-1.6z"/>',
    tint: "#b9a4ff",
    text: "A dart of pale light, flung where you point. The first thing any hedge-wizard learns, and the last one they forget.",
  },
  thunderclap: {
    name: "Thunderclap", major: "energy", cost: 20, target: "self", cooldown: 4,
    effect: { kind: "blast", damage: [10, 16], radius: 3.5, knockback: 7 },
    needs: { schools: { energy: 5 } },
    glyph: '<path d="M13.5 2L5 13.5h5.5L9 22l9.5-12.5H13z"/><path d="M2.5 8a10 10 0 000 8M21.5 8a10 10 0 010 8" stroke="currentColor" stroke-width="1.4" fill="none"/>',
    tint: "#ffe066",
    text: "The air about you splits with a crack that throws back everything near. It takes a sure hand with raw force.",
  },
  // Fire
  spark: {
    name: "Spark", major: "fire", cost: 3, target: "point", cooldown: 0.3,
    effect: { kind: "bolt", damage: [4, 6], speed: 18, range: 10, color: "#ffc04a", size: 0.12, knockback: 1 },
    glyph: '<path d="M12 3l1.6 5.2L19 6l-3.2 4.6L21 12l-5.2 1.4L19 18l-5.4-2.2L12 21l-1.6-5.2L5 18l3.2-4.6L3 12l5.2-1.4L5 6l5.4 2.2z"/>',
    tint: "#ffc04a",
    text: "A spit of flame from the fingertips. Lights a pipe, or stings a face. Every fire-caller starts here.",
  },
  firebolt: {
    name: "Firebolt", major: "fire", minor: "energy", cost: 12, target: "point", cooldown: 1.2,
    effect: { kind: "bolt", damage: [16, 24], speed: 12, range: 14, color: "#ff9a3c", size: 0.24, burst: 1.6, knockback: 3 },
    needs: { schools: { fire: 3 } },
    glyph: '<path d="M12 2.5c1 3.5 5.5 6 5.5 11a5.5 5.5 0 01-11 0c0-2.5 1.2-4 2.5-5 0 2 .8 3 2 3.5-.5-3 0-6.5 1-9.5z"/><path d="M12 13.5c1.3 1 2 2 2 3.2a2 2 0 01-4 0c0-1 .6-2 2-3.2z" fill="#fff3"/>',
    tint: "#ff9a3c",
    text: "A coal of living fire that bursts where it strikes, scorching all about. Not to be cast indoors near the thatch.",
  },
  // Frost
  frost_shard: {
    name: "Frost Shard", major: "frost", cost: 5, target: "point", cooldown: 0.7,
    effect: { kind: "bolt", damage: [5, 8], speed: 15, range: 12, color: "#9fe3f2", size: 0.14, hold: 0.8, knockback: 0.5 },
    glyph: '<path d="M12 2l3 8-3 12-3-12z"/><path d="M4 8l16 8M20 8L4 16" stroke="currentColor" stroke-width="1.2" fill="none" opacity="0.7"/>',
    tint: "#9fe3f2",
    text: "A sliver of ice that numbs whatever it strikes, holding it a moment where it stands.",
  },
  binding: {
    name: "Binding", major: "frost", minor: "energy", cost: 15, target: "creature", cooldown: 3,
    effect: { kind: "bind", damage: [3, 5], seconds: 4, range: 10 },
    needs: { schools: { frost: 3 }, weapon: "staff" },
    glyph: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.6"/>',
    tint: "#7fd6e8",
    text: "Roots of frost grip a creature's feet and hold it where it stands. The words must run down a staff into the ground.",
  },
  // Healing
  mend: {
    name: "Mend", major: "healing", cost: 10, target: "self", cooldown: 2, grows: 0.01,
    effect: { kind: "heal", hp: 30 },
    glyph: '<path d="M12 21C6 16.5 3 13 3 9a4.5 4.5 0 019-1.5A4.5 4.5 0 0121 9c0 4-3 7.5-9 12z"/><path d="M12 9v6M9 12h6" stroke="#fff8" stroke-width="1.6" fill="none"/>',
    tint: "#ff8f8f",
    text: "Knits torn flesh while you say the words. It does nothing for a broken heart, whatever the songs say.",
  },
  // Summoning
  will_o_wisp: {
    name: "Will-o'-Wisp", major: "summoning", minor: "energy", cost: 6, target: "self", cooldown: 1,
    effect: { kind: "light", seconds: 90, radius: 7 },
    glyph: '<circle cx="12" cy="11" r="4.5"/><path d="M12 2.5v3M12 16.5v3M3.5 11h3M17.5 11h3M6 5l2 2M16 15l2 2M18 5l-2 2M8 15l-2 2" stroke="currentColor" stroke-width="1.4" fill="none"/>',
    tint: "#cfe9a8",
    text: "A small cold light called up from the marsh-dark to bob at your shoulder for a while. Marsh folk say they lead travellers astray; this one only follows.",
  },
  // Beasts
  soothe_beast: {
    name: "Soothe Beast", major: "beasts", cost: 8, target: "creature", cooldown: 2,
    effect: { kind: "soothe", seconds: 45, range: 12 },
    glyph: '<path d="M7 9.5a2 2.5 0 110-.1zM17 9.5a2 2.5 0 110-.1zM10.5 6a2 2.5 0 110-.1zM13.5 6a2 2.5 0 110-.1z"/><path d="M12 11c3 0 5.5 3.5 5.5 6 0 2-1.5 3-3 3-1 0-1.6-.6-2.5-.6s-1.5.6-2.5.6c-1.5 0-3-1-3-3 0-2.5 2.5-6 5.5-6z"/>',
    tint: "#d8b37a",
    text: "Low words a creature of the wild understands: it forgets its fear and its anger, and lets you come near. Monsters do not listen.",
  },
};

/** What a spell's harm is, for resistances: its major school's (Fire, Frost), or plain
 *  spellcraft. */
export function spellKind(id: SpellId): DamageKind {
  const school = SPELLS[id].major;
  return school === "fire" ? "fire" : school === "frost" ? "frost" : "magic";
}

// ------------------------------------------------------------------ energy

/** Max ME a new character starts with. */
export const START_ME = 20;
/** Highest max ME can grow to. */
export const MAX_ME = 400;

/** Practice (ME spent) needed to raise max ME by one from `max`. */
export function meNeed(max: number): number {
  return Math.round(max * 1.5);
}

/** Seconds a whole pool of ME takes to come back out of a fight, and in one. */
export const ME_REFILL_SECS = 120;
export const ME_REFILL_FIGHTING_SECS = 480;

/** ME recovered per second: a little in a fight, more once out of it. */
export function meRegen(max: number, inCombat: boolean): number {
  return max / (inCombat ? ME_REFILL_FIGHTING_SECS : ME_REFILL_SECS);
}

// ------------------------------------------------------------------ rules

/** How much harder a spell hits (and heals, and lasts) with practice: 3% a level of its major
 *  school (its `grows`), 1% a level of its minor. */
export function spellPower(hero: Hero, id: SpellId): number {
  const def = SPELLS[id];
  const minor = def.minor ? hero.schools[def.minor].level - 1 : 0;
  return 1 + (def.grows ?? 0.03) * (hero.schools[def.major].level - 1) + 0.01 * minor;
}

/** The schools a spell belongs to, for a line of text: "Fire, with Energy". */
export function schoolsText(id: SpellId): string {
  const def = SPELLS[id];
  return `${SCHOOLS[def.major].name}${def.minor ? `, with ${SCHOOLS[def.minor].name}` : ""}`;
}

/** Each thing a spell needs: its text and whether the hero has it. A spell that needs nothing
 *  has none. */
export function spellNeeds(hero: Hero, id: SpellId): { text: string; ok: boolean }[] {
  const n = SPELLS[id].needs;
  const out: { text: string; ok: boolean }[] = [];
  for (const [s, level] of Object.entries(n?.schools ?? {}) as [School, number][]) {
    out.push({ text: `${SCHOOLS[s].name} ${level}`, ok: hero.schools[s].level >= level });
  }
  if (n?.weapon) out.push({ text: `a ${n.weapon} in hand`, ok: hero.weapon === n.weapon });
  if (n?.level) out.push({ text: `Level ${n.level}`, ok: hero.level >= n.level });
  return out;
}

/** The highest school level a spell needs, for ordering spells from easy to hard. */
export function spellRank(id: SpellId): number {
  return Math.max(1, ...Object.values(SPELLS[id].needs?.schools ?? {}));
}

/** Why the hero cannot cast a spell now, or null when they can. `ignoreMe` leaves out the ME
 *  in hand (only what is lasting: school levels, a staff, a level). */
export function cannotCast(hero: Hero, id: SpellId, ignoreMe = false): string | null {
  const def = SPELLS[id];
  if (!hero.spells.includes(id)) return `${def.name} is not in your book`;
  const missing = spellNeeds(hero, id).find((n) => !n.ok);
  if (missing) return `${def.name} needs ${missing.text}`;
  if (!ignoreMe && hero.me < def.cost) return `Not enough ME (${def.name} costs ${def.cost})`;
  return null;
}

/** One line on what a spell does for this hero (with their schools' power). */
export function spellSummary(hero: Hero, id: SpellId): string {
  const e = SPELLS[id].effect;
  const k = spellPower(hero, id);
  const dmg = (d: [number, number]) => `${Math.round(d[0] * k)}–${Math.round(d[1] * k)} damage`;
  switch (e.kind) {
    case "bolt": return `${dmg(e.damage)}${e.burst ? `, bursting ${e.burst} m round` : ""}${e.hold ? `, holds ${e.hold}s` : ""}; flies ${e.range} m`;
    case "bind": return `Holds a creature ${e.seconds}s, ${dmg(e.damage)}; ${e.range} m`;
    case "heal": return `Heals ${Math.round(e.hp * k)} HP`;
    case "light": return `A light at your shoulder for ${Math.round(e.seconds * k)}s`;
    case "blast": return `${dmg(e.damage)} to every foe within ${e.radius} m, thrown back`;
    case "soothe": return `Calms an animal for ${Math.round(e.seconds * k)}s; ${e.range} m`;
  }
}

export function spellSvg(id: SpellId): string {
  const def = SPELLS[id];
  return `<svg viewBox="0 0 24 24" style="color:${def.tint}" fill="currentColor" stroke="#120e0a" stroke-width="0.7" stroke-linejoin="round">${def.glyph}</svg>`;
}
