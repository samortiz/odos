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
// Spells are cast from the hotbar (drag one there from its entry in the Person page's Spells tab). How the game casts each is in game.ts (castSpell); what a spell
// does is its `effect` (the spells themselves are in data/spells.ts).

import type { Ailment, DamageKind, Inflict, SheetKey, WeaponKind } from "./defs";
import { type Charm, charmLines } from "./gear";
import type { Hero } from "./rpg";
import { SCHOOLS, SPELLS, SUMMONED } from "./data/spells";

// ------------------------------------------------------------------ schools

export type School = "energy" | "fire" | "frost" | "healing" | "summoning" | "beasts";

export interface SchoolDef {
  name: string;
  /** Its colour, for its name and level in the book. */
  tint: string;
  text: string;
}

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
  | "magic_missile" | "arcane_ward" | "repulse" | "missile_volley" | "thunderclap" | "lightning_bolt" | "quicken" | "overcharge" | "chain_lightning" | "starfall"
  | "spark" | "kindle_blade" | "firebolt" | "searing_dart" | "fire_ward" | "ring_of_fire" | "fireball" | "immolate" | "flame_shroud" | "meteor"
  | "frost_shard" | "chill" | "binding" | "ice_armour" | "frost_nova" | "ice_lance" | "frostwalk" | "hailstorm" | "glacial_prison" | "blizzard"
  | "mend" | "soothe_wounds" | "cleanse" | "blessing_of_vigour" | "healing_circle" | "aegis" | "purity" | "greater_mend" | "renewal" | "restoration"
  | "will_o_wisp" | "grey_hound" | "fetch" | "lantern_of_stars" | "blink" | "spider_kin" | "shadow_cat" | "stone_servant" | "pack_of_hounds" | "great_bear"
  | "soothe_beast" | "wolfs_stride" | "adders_bite" | "bears_hide" | "calm_the_herd" | "thorn_snare" | "beast_friend" | "foxs_cunning" | "roar" | "hornet_swarm";

/**
 * How a spell is aimed. `point`: at the ground under the mouse pointer, which a bolt flies
 * toward (from a key: where the pointer is when it is pressed; from a click on the hotbar:
 * the next click picks the spot). `creature`: at someone under the pointer (or nearest to
 * it). `self`: no aim, cast at once.
 */
export type SpellTarget = "point" | "creature" | "self";

/** What a spell does (game.ts castSpell carries it out). */
export type SpellEffect =
  /** A bolt flies at the spot until it strikes someone or something; `burst` hurts all foes
   *  within that many metres of where it lands (at half damage, but the one it struck);
   *  `hold` keeps the one struck to the spot for that many seconds; `inflicts` may leave an
   *  ailment. `count` bolts fan out `spread` degrees apart; `chain`: lightning leaps on to so
   *  many more foes near the one struck, each leap weaker (CHAIN_FALLOFF) unless `steady`, when
   *  every leap strikes as hard as the bolt; `pierce`: it flies on through everyone in its path. */
  | {
    kind: "bolt"; damage: [number, number]; speed: number; range: number; color: string; size: number; knockback: number;
    burst?: number; hold?: number; inflicts?: Inflict; count?: number; spread?: number; chain?: number; steady?: boolean; pierce?: boolean;
  }
  /** Holds a creature to the spot for `seconds`, with a little damage. */
  | { kind: "bind"; damage: [number, number]; seconds: number; range: number }
  /** Lays an ailment on a creature (always, unless it shrugs it off), with a little damage. */
  | { kind: "curse"; damage: [number, number]; range: number; inflicts: Inflict }
  /** Heals the caster at once, or over `over` seconds; with `party`, everyone of the
   *  player's side within that many metres too; `cures` ends those ailments. */
  | { kind: "heal"; hp: number; over?: number; party?: number; cures?: Ailment[] }
  /** A light that follows the caster for `seconds`. */
  | { kind: "light"; seconds: number; radius: number }
  /** A blast round the caster: every foe within `radius` metres is hurt and thrown back. */
  | { kind: "blast"; damage: [number, number]; radius: number; knockback: number; inflicts?: Inflict }
  /** Strikes everyone within `radius` of a spot up to `range` metres off. */
  | { kind: "area"; damage: [number, number]; radius: number; range: number; knockback: number; color: string; inflicts?: Inflict }
  /** Calms an animal for `seconds` (with `radius`, every animal within that of the caster):
   *  it stops fighting or fleeing and lets you near. */
  | { kind: "soothe"; seconds: number; range: number; radius?: number }
  /** A charm on the caster (gear.ts) for `seconds`: a ward, a quickening. */
  | { kind: "buff"; charm: Charm; seconds: number }
  /** Calls `count` creatures of a kind to fight at your side for `seconds`. */
  | { kind: "summon"; sheet: SheetKey; count: number; seconds: number }
  /** An animal fights at your side for `seconds`, then goes back to the wild. */
  | { kind: "befriend"; seconds: number; range: number }
  /** Monsters within `radius` run from you for `seconds` (not the greatest). */
  | { kind: "fear"; radius: number; seconds: number }
  /** Steps through the air to a clear spot up to `range` metres off. */
  | { kind: "blink"; range: number }
  /** Draws a creature up to `metres` toward you. */
  | { kind: "fetch"; range: number; metres: number };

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
  /** What its harm is, if not its school's (spellKind): lightning is shock, thorns cut. */
  harm?: DamageKind;
  /** What it needs before it can be cast: school levels, and anything else. */
  needs?: { schools?: Partial<Record<School, number>>; weapon?: WeaponKind; level?: number };
  /** Its scroll's worth, copper (rpg.ts, `scroll_<spell>`). */
  price: number;
  /** The glyph on its hotbar square and in the book (24 x 24 SVG), and its colour. */
  glyph: string;
  tint: string;
  text: string;
}

/** What a spell's harm is, for resistances: its own (`harm`), else its major school's (Fire,
 *  Frost), or plain spellcraft. */
export function spellKind(id: SpellId): DamageKind {
  const def = SPELLS[id];
  if (def.harm) return def.harm;
  return def.major === "fire" ? "fire" : def.major === "frost" ? "frost" : "magic";
}

// ------------------------------------------------------------------ energy

/** Max ME a new character starts with. */
export const START_ME = 40;
/** Chance a spell strikes a critical blow. */
export const SPELL_CRIT = 0.08;
/** Highest max ME can grow to. */
export const MAX_ME = 400;

/** The max ME of a practised caster: below it the pool grows and comes back faster, so a beginner casts often. */
const SEASONED_ME = 150;

/** Practice (ME spent) needed to raise max ME by one from `max`. */
export function meNeed(max: number): number {
  return Math.round(max * Math.min(1.5, 0.5 + max / SEASONED_ME));
}

/** Seconds a whole pool of ME takes to come back out of a fight, and in one: for a beginner's
 *  pool (START_ME), and for a practised caster's (SEASONED_ME) or a larger one. */
const ME_REFILL_SECS = [60, 120];
const ME_REFILL_FIGHTING_SECS = [160, 480];

/** ME recovered per second: a little in a fight, more once out of it. */
export function meRegen(max: number, inCombat: boolean): number {
  const [first, last] = inCombat ? ME_REFILL_FIGHTING_SECS : ME_REFILL_SECS;
  const k = Math.min(1, Math.max(0, (max - START_ME) / (SEASONED_ME - START_ME)));
  return max / (first + (last - first) * k);
}

// ------------------------------------------------------------------ rules

/** How much harder a spell hits (and heals, and lasts) with practice: 3% a level of its major
 *  school (its `grows`), 1% a level of its minor. */
export function spellPower(hero: Hero, id: SpellId): number {
  const def = SPELLS[id];
  const minor = def.minor ? hero.school(def.minor) - 1 : 0;
  return 1 + (def.grows ?? 0.03) * (hero.school(def.major) - 1) + 0.01 * minor + (hero.charm.spellPower ?? 0);
}

/** How much harder a spell's harm is for what the hero has drunk or wears for its school
 *  (gear.ts, spellHarm): on top of spellPower, for harm only. */
export function spellHarm(hero: Hero, id: SpellId): number {
  return 1 + (hero.charm.spellHarm?.[SPELLS[id].major] ?? 0);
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
    out.push({ text: `${SCHOOLS[s].name} ${level}`, ok: hero.school(s) >= level });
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
  const kh = k * spellHarm(hero, id);
  const dmg = (d: [number, number]) => `${Math.round(d[0] * kh)}–${Math.round(d[1] * kh)} damage`;
  const ail = (f?: Inflict) => (f ? `, ${AILMENT_WORD[f.ailment]} ${f.seconds}s` : "");
  const secs = (s: number) => `${Math.round(s * k)}s`;
  switch (e.kind) {
    case "bolt": return `${e.count ? `${e.count} darts, each ` : ""}${dmg(e.damage)}${e.burst ? `, bursting ${e.burst} m round` : ""}${e.hold ? `, holds ${e.hold}s` : ""}${e.chain ? `, leaps to ${e.chain} more` : ""}${e.pierce ? ", through all in its path" : ""}${ail(e.inflicts)}; flies ${e.range} m`;
    case "bind": return `Holds a creature ${e.seconds}s, ${dmg(e.damage)}; ${e.range} m`;
    case "curse": return `${dmg(e.damage)}${ail(e.inflicts)}; ${e.range} m`;
    case "heal": return `Heals ${Math.round(e.hp * k)} HP${e.over ? ` over ${e.over}s` : ""}${e.party ? `, you and friends within ${e.party} m` : ""}${e.cures ? `; ends ${e.cures.map((a) => AILMENT_WORD[a]).join(", ")}` : ""}`;
    case "light": return `A light at your shoulder for ${secs(e.seconds)}`;
    case "blast": return `${dmg(e.damage)} to every foe within ${e.radius} m, thrown back${ail(e.inflicts)}`;
    case "area": return `${dmg(e.damage)} to all within ${e.radius} m of a spot${ail(e.inflicts)}; ${e.range} m`;
    case "soothe": return e.radius ? `Calms every animal within ${e.radius} m for ${secs(e.seconds)}` : `Calms an animal for ${secs(e.seconds)}; ${e.range} m`;
    case "buff": return `${charmLines(e.charm, SKILL_NAMES).join("; ")}, for ${secs(e.seconds)}`;
    case "summon": return `${e.count > 1 ? `${e.count} ${SUMMONED[e.sheet] ?? e.sheet}s` : `A ${SUMMONED[e.sheet] ?? e.sheet}`} at your side for ${secs(e.seconds)}`;
    case "befriend": return `An animal fights at your side for ${secs(e.seconds)}; ${e.range} m`;
    case "fear": return `Monsters within ${e.radius} m flee for ${secs(e.seconds)}`;
    case "blink": return `Steps to a clear spot up to ${e.range} m off`;
    case "fetch": return `Draws a creature up to ${e.metres} m toward you; ${e.range} m`;
  }
}

/** Ailments in a spell's line. */
const AILMENT_WORD: Record<Ailment, string> = {
  poison: "poisons", bleed: "bleeds", slow: "slows", stun: "stuns", root: "holds fast", fever: "fever", burn: "burns",
};

/** Skill names for a buff's line (rpg.ts has SKILLS; not imported, to stay free of it). */
const SKILL_NAMES: Record<string, { name: string }> = { stealth: { name: "Stealth" }, foraging: { name: "Foraging" } };

export function spellSvg(id: SpellId): string {
  const def = SPELLS[id];
  return `<svg viewBox="0 0 24 24" style="color:${def.tint}" fill="currentColor" stroke="#120e0a" stroke-width="0.7" stroke-linejoin="round">${def.glyph}</svg>`;
}
