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
// Spells are cast from the hotbar (put one there from its page in the almanac's Spells tab). How the game casts each is in game.ts (castSpell); what a spell
// does is its `effect` here.

import type { Ailment, DamageKind, Inflict, SheetKey, WeaponKind } from "./defs";
import { type Charm, charmLines } from "./gear";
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
   *  many more foes near the one struck; `pierce`: it flies on through everyone in its path. */
  | {
    kind: "bolt"; damage: [number, number]; speed: number; range: number; color: string; size: number; knockback: number;
    burst?: number; hold?: number; inflicts?: Inflict; count?: number; spread?: number; chain?: number; pierce?: boolean;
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

// Glyph pieces shared by several spells.
const STAR = (x: number, y: number, r: number) => {
  const p: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rr = i % 2 ? r * 0.38 : r;
    p.push(`${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `<path d="M${p.join("L")}z"/>`;
};
const SHIELD = '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/>';
const BOLT = '<path d="M13.5 2L5 13.5h5.5L9 22l9.5-12.5H13z"/>';
const FLAME = '<path d="M12 2.5c1 3.5 5.5 6 5.5 11a5.5 5.5 0 01-11 0c0-2.5 1.2-4 2.5-5 0 2 .8 3 2 3.5-.5-3 0-6.5 1-9.5z"/>';
const FLAKE = '<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17" stroke="currentColor" stroke-width="2.2" fill="none"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5" stroke="currentColor" stroke-width="1.4" fill="none"/>';
const HEART = '<path d="M12 21C6 16.5 3 13 3 9a4.5 4.5 0 019-1.5A4.5 4.5 0 0121 9c0 4-3 7.5-9 12z"/>';
const PAW = '<path d="M7 9.5a2 2.5 0 110-.1zM17 9.5a2 2.5 0 110-.1zM10.5 6a2 2.5 0 110-.1zM13.5 6a2 2.5 0 110-.1z"/><path d="M12 11c3 0 5.5 3.5 5.5 6 0 2-1.5 3-3 3-1 0-1.6-.6-2.5-.6s-1.5.6-2.5.6c-1.5 0-3-1-3-3 0-2.5 2.5-6 5.5-6z"/>';
const RING = (r: number, w = 1.6) => `<circle cx="12" cy="12" r="${r}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const WOLF = '<path d="M4 9l3-5 2 4h6l2-4 3 5-1.5 6L14 20h-4l-4.5-5z"/><path d="M9 12h.01M15 12h.01" stroke="#120e0a" stroke-width="1.8" stroke-linecap="round"/>';

export const SPELLS: Record<SpellId, SpellDef> = {
  // ---------------------------------------------------------------- Energy
  magic_missile: {
    name: "Magic Missile", major: "energy", cost: 5, target: "point", cooldown: 0.6, price: 40,
    effect: { kind: "bolt", damage: [6, 10], speed: 16, range: 14, color: "#b9a4ff", size: 0.16, knockback: 1.5 },
    glyph: '<path d="M3 21l7-7"  stroke="currentColor" stroke-width="2" fill="none" opacity="0.6"/><path d="M14.5 2.5l1.6 4.6 4.6 1.6-4.6 1.6-1.6 4.6-1.6-4.6L8.3 8.7l4.6-1.6z"/>',
    tint: "#b9a4ff",
    text: "A dart of pale light, flung where you point. The first thing any hedge-wizard learns, and the last one they forget.",
  },
  arcane_ward: {
    name: "Arcane Ward", major: "energy", cost: 12, target: "self", cooldown: 3, price: 90,
    effect: { kind: "buff", charm: { defense: 8, resist: { magic: 0.3 } }, seconds: 90 },
    needs: { schools: { energy: 2 } },
    glyph: `${SHIELD}${STAR(12, 11.5, 4.5)}`,
    tint: "#b9a4ff",
    text: "A skin of humming force over your clothes. Blows skid off it as off ice, and spellcraft glances aside.",
  },
  repulse: {
    name: "Repulse", major: "energy", cost: 8, target: "self", cooldown: 3, price: 80,
    effect: { kind: "blast", damage: [3, 5], radius: 2.5, knockback: 10 },
    needs: { schools: { energy: 2 } },
    glyph: '<circle cx="12" cy="12" r="3"/><path d="M12 7V2M12 17v5M7 12H2M17 12h5M8.5 8.5L5 5M15.5 15.5L19 19M15.5 8.5L19 5M8.5 15.5L5 19" stroke="currentColor" stroke-width="2" fill="none"/>',
    tint: "#cbb8ff",
    text: "A shove of the air itself, outward from your chest. It hurts little, but whatever crowds you lands well back.",
  },
  missile_volley: {
    name: "Missile Volley", major: "energy", cost: 12, target: "point", cooldown: 1.2, price: 160,
    effect: { kind: "bolt", damage: [5, 8], speed: 17, range: 14, color: "#b9a4ff", size: 0.14, knockback: 1, count: 3, spread: 12 },
    needs: { schools: { energy: 4 } },
    glyph: `${STAR(6, 15, 4)}${STAR(12, 8, 4.5)}${STAR(18, 15, 4)}`,
    tint: "#b9a4ff",
    text: "Three darts of light at once, fanned out like thrown knives. What one misses, another finds.",
  },
  thunderclap: {
    name: "Thunderclap", major: "energy", cost: 20, target: "self", cooldown: 4, price: 400,
    effect: { kind: "blast", damage: [10, 16], radius: 3.5, knockback: 7 },
    needs: { schools: { energy: 5 } },
    glyph: `${BOLT}<path d="M2.5 8a10 10 0 000 8M21.5 8a10 10 0 010 8" stroke="currentColor" stroke-width="1.4" fill="none"/>`,
    tint: "#ffe066",
    text: "The air about you splits with a crack that throws back everything near. It takes a sure hand with raw force.",
  },
  lightning_bolt: {
    name: "Lightning Bolt", major: "energy", cost: 15, target: "point", cooldown: 1.5, price: 450, harm: "shock",
    effect: { kind: "bolt", damage: [12, 18], speed: 34, range: 16, color: "#fff2a0", size: 0.12, knockback: 1, chain: 2 },
    needs: { schools: { energy: 6 } },
    glyph: '<path d="M15 1.5L6 12h5l-3 10.5 10-13h-5.5z"/>',
    tint: "#fff2a0",
    text: "A crooked white streak from the fingertip, quicker than an arrow. Where it strikes, it jumps to the next one near.",
  },
  quicken: {
    name: "Quicken", major: "energy", cost: 20, target: "self", cooldown: 10, price: 500,
    effect: { kind: "buff", charm: { pace: 0.25, speed: 0.1 }, seconds: 45 },
    needs: { schools: { energy: 7 } },
    glyph: '<path d="M3 5l8 7-8 7zM12 5l8 7-8 7z"/>',
    tint: "#d8c8ff",
    text: "The world slows a little about you, or you speed up in it; scholars argue which. Your blade comes round sooner.",
  },
  overcharge: {
    name: "Overcharge", major: "energy", cost: 25, target: "self", cooldown: 30, price: 650,
    effect: { kind: "buff", charm: { spellPower: 0.3, meRegen: 0.5 }, seconds: 30 },
    needs: { schools: { energy: 9 } },
    glyph: `${RING(9)}${BOLT}`,
    tint: "#e6d8ff",
    text: "Opens the sluice wide: for a while every spell you cast runs stronger, and the well fills faster behind it.",
  },
  chain_lightning: {
    name: "Chain Lightning", major: "energy", minor: "fire", cost: 28, target: "point", cooldown: 3, price: 900, harm: "shock",
    effect: { kind: "bolt", damage: [18, 26], speed: 34, range: 16, color: "#fff2a0", size: 0.14, knockback: 1.5, chain: 4 },
    needs: { schools: { energy: 11 } },
    glyph: '<path d="M10 1.5L3 10h4l-2 7 7-9H8zM19 7l-5 6h3l-1.5 9.5L22 13h-3.5z"/>',
    tint: "#fff2a0",
    text: "Lightning that will not stop at one: it leaps from body to body down a whole line of foes.",
  },
  starfall: {
    name: "Starfall", major: "energy", cost: 45, target: "point", cooldown: 8, price: 1400,
    effect: { kind: "area", damage: [32, 46], radius: 3, range: 14, knockback: 5, color: "#d8c8ff" },
    needs: { schools: { energy: 14 } },
    glyph: `${STAR(16, 7, 5)}${STAR(7, 15, 3.5)}<path d="M3 21l6-6M10 21l4-4" stroke="currentColor" stroke-width="1.4" fill="none"/>`,
    tint: "#d8c8ff",
    text: "Pulls down a handful of falling stars on a spot you name. Whatever stands there is flattened.",
  },
  // ---------------------------------------------------------------- Fire
  spark: {
    name: "Spark", major: "fire", cost: 3, target: "point", cooldown: 0.3, price: 45,
    effect: { kind: "bolt", damage: [4, 6], speed: 18, range: 10, color: "#ffc04a", size: 0.12, knockback: 1 },
    glyph: '<path d="M12 3l1.6 5.2L19 6l-3.2 4.6L21 12l-5.2 1.4L19 18l-5.4-2.2L12 21l-1.6-5.2L5 18l3.2-4.6L3 12l5.2-1.4L5 6l5.4 2.2z"/>',
    tint: "#ffc04a",
    text: "A spit of flame from the fingertips. Lights a pipe, or stings a face. Every fire-caller starts here.",
  },
  kindle_blade: {
    name: "Kindle Blade", major: "fire", cost: 10, target: "self", cooldown: 5, price: 110,
    effect: { kind: "buff", charm: { burns: 4 }, seconds: 60 },
    needs: { schools: { fire: 2 } },
    glyph: '<path d="M5 19L17 7l2-4-4 2L3 17z"/><path d="M15 11c1 1.5 3.5 2.5 3.5 5a3 3 0 01-6 0c0-1 .5-2 1.2-2.6 0 1 .5 1.6 1 1.8-.2-1.6 0-3 .3-4.2z"/>',
    tint: "#ffb050",
    text: "Runs fire along whatever you hold, blade, haft or fist. It does not burn the hand. Usually.",
  },
  firebolt: {
    name: "Firebolt", major: "fire", minor: "energy", cost: 12, target: "point", cooldown: 1.2, price: 250,
    effect: { kind: "bolt", damage: [16, 24], speed: 12, range: 14, color: "#ff9a3c", size: 0.24, burst: 1.6, knockback: 3 },
    needs: { schools: { fire: 3 } },
    glyph: `${FLAME}<path d="M12 13.5c1.3 1 2 2 2 3.2a2 2 0 01-4 0c0-1 .6-2 2-3.2z" fill="#fff3"/>`,
    tint: "#ff9a3c",
    text: "A coal of living fire that bursts where it strikes, scorching all about. Not to be cast indoors near the thatch.",
  },
  searing_dart: {
    name: "Searing Dart", major: "fire", cost: 8, target: "point", cooldown: 0.8, price: 220,
    effect: { kind: "bolt", damage: [7, 10], speed: 20, range: 12, color: "#ff7a2a", size: 0.12, knockback: 0.5, inflicts: { ailment: "burn", chance: 1, seconds: 5, power: 3 } },
    needs: { schools: { fire: 4 } },
    glyph: '<path d="M3 21l11-11" stroke="currentColor" stroke-width="2.4" fill="none"/><path d="M14 3c1 2.5 4 4 4 7.5a4 4 0 01-8 0c0-1.6.8-2.7 1.6-3.4 0 1.3.6 2 1.3 2.3-.3-2 0-4.4 1.1-6.4z"/>',
    tint: "#ff7a2a",
    text: "A thin needle of white-hot flame. It does not hurt much going in, but whatever it strikes goes up like dry bracken.",
  },
  fire_ward: {
    name: "Fire Ward", major: "fire", cost: 14, target: "self", cooldown: 5, price: 260,
    effect: { kind: "buff", charm: { resist: { fire: 0.6 }, ward: { burn: 1 } }, seconds: 120 },
    needs: { schools: { fire: 4 } },
    glyph: `${SHIELD}<path d="M12 7c.6 2 3 3.2 3 6a3 3 0 01-6 0c0-1.4.7-2.3 1.4-2.8 0 1.1.5 1.7 1 1.9-.2-1.6 0-3.4.6-5.1z" fill="#120e0a"/>`,
    tint: "#ff9a3c",
    text: "Teaches your skin what fire is, so it no longer minds. A fire-caller's first lesson in not burning down with the house.",
  },
  ring_of_fire: {
    name: "Ring of Fire", major: "fire", cost: 22, target: "self", cooldown: 4, price: 520,
    effect: { kind: "blast", damage: [10, 15], radius: 3.2, knockback: 3, inflicts: { ailment: "burn", chance: 0.8, seconds: 4, power: 3 } },
    needs: { schools: { fire: 6 } },
    glyph: `${RING(8.5, 2.4)}<path d="M12 1.5l1.5 3h-3zM12 22.5l1.5-3h-3zM1.5 12l3 1.5v-3zM22.5 12l-3 1.5v-3z"/>`,
    tint: "#ff8a2a",
    text: "Flame bursts out of the ground in a ring about you and rolls outward, setting light to all it touches.",
  },
  fireball: {
    name: "Fireball", major: "fire", minor: "energy", cost: 24, target: "point", cooldown: 2, price: 700,
    effect: { kind: "bolt", damage: [26, 36], speed: 11, range: 15, color: "#ff8a2a", size: 0.3, burst: 2.6, knockback: 5 },
    needs: { schools: { fire: 7 } },
    glyph: '<circle cx="14" cy="10" r="6.5"/><path d="M9 14L2.5 20.5M10.5 17l-4 5M6.5 11.5L2 15" stroke="currentColor" stroke-width="1.6" fill="none"/>',
    tint: "#ff8a2a",
    text: "A ball of roaring fire as big as a head, that bursts like a struck forge wherever it lands.",
  },
  immolate: {
    name: "Immolate", major: "fire", cost: 20, target: "creature", cooldown: 4, price: 760,
    effect: { kind: "curse", damage: [6, 10], range: 12, inflicts: { ailment: "burn", chance: 1, seconds: 8, power: 6 } },
    needs: { schools: { fire: 8 } },
    glyph: `${FLAME}<circle cx="12" cy="15" r="2.2" fill="#120e0a"/>`,
    tint: "#ff6a20",
    text: "Sets a creature alight from the inside out. It burns, and goes on burning, until water or death puts it out.",
  },
  flame_shroud: {
    name: "Flame Shroud", major: "fire", cost: 28, target: "self", cooldown: 20, price: 950,
    effect: { kind: "buff", charm: { thorns: 10, resist: { frost: 0.4 }, burns: 3, light: 6 }, seconds: 60 },
    needs: { schools: { fire: 10 } },
    glyph: '<path d="M12 2c2 4 7 5 7 11a7 7 0 01-14 0c0-6 5-7 7-11z"/><circle cx="12" cy="13" r="3" fill="#120e0a"/>',
    tint: "#ff9a3c",
    text: "Wraps you in a cloak of low flame that lights the dark and bites whoever comes to grips with you.",
  },
  meteor: {
    name: "Meteor", major: "fire", minor: "energy", cost: 50, target: "point", cooldown: 10, price: 1600,
    effect: { kind: "area", damage: [45, 65], radius: 3.6, range: 16, knockback: 6, color: "#ff7a2a", inflicts: { ailment: "burn", chance: 0.7, seconds: 5, power: 4 } },
    needs: { schools: { fire: 14 } },
    glyph: '<circle cx="8" cy="16" r="5.5"/><path d="M12 12l8.5-8.5M10 9l6-6M15 14l6-6" stroke="currentColor" stroke-width="1.8" fill="none"/>',
    tint: "#ff7a2a",
    text: "Calls a burning stone down from the sky. The words are old; older than the island, some say.",
  },
  // ---------------------------------------------------------------- Frost
  frost_shard: {
    name: "Frost Shard", major: "frost", cost: 5, target: "point", cooldown: 0.7, price: 55,
    effect: { kind: "bolt", damage: [5, 8], speed: 15, range: 12, color: "#9fe3f2", size: 0.14, hold: 0.8, knockback: 0.5 },
    glyph: '<path d="M12 2l3 8-3 12-3-12z"/><path d="M4 8l16 8M20 8L4 16" stroke="currentColor" stroke-width="1.2" fill="none" opacity="0.7"/>',
    tint: "#9fe3f2",
    text: "A sliver of ice that numbs whatever it strikes, holding it a moment where it stands.",
  },
  chill: {
    name: "Chill", major: "frost", cost: 7, target: "creature", cooldown: 1, price: 90,
    effect: { kind: "curse", damage: [3, 5], range: 12, inflicts: { ailment: "slow", chance: 1, seconds: 6, power: 0.5 } },
    needs: { schools: { frost: 2 } },
    glyph: `${FLAKE}`,
    tint: "#aee8f4",
    text: "A breath of deep winter on a creature's limbs. It goes heavy and slow, like a man wading in snow.",
  },
  binding: {
    name: "Binding", major: "frost", minor: "energy", cost: 15, target: "creature", cooldown: 3, price: 300,
    effect: { kind: "bind", damage: [3, 5], seconds: 4, range: 10 },
    needs: { schools: { frost: 3 }, weapon: "staff" },
    glyph: `${RING(8)}<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.6"/>`,
    tint: "#7fd6e8",
    text: "Roots of frost grip a creature's feet and hold it where it stands. The words must run down a staff into the ground.",
  },
  ice_armour: {
    name: "Ice Armour", major: "frost", cost: 16, target: "self", cooldown: 5, price: 280,
    effect: { kind: "buff", charm: { defense: 10, resist: { frost: 0.5 } }, seconds: 90 },
    needs: { schools: { frost: 4 } },
    glyph: `${SHIELD}<path d="M12 6v11M8 9l8 5M16 9l-8 5" stroke="#120e0a" stroke-width="1.4" fill="none"/>`,
    tint: "#9fe3f2",
    text: "A rime of hard clear ice over your clothes, thin as glass and tougher than mail. It creaks as you move.",
  },
  frost_nova: {
    name: "Frost Nova", major: "frost", cost: 18, target: "self", cooldown: 5, price: 420,
    effect: { kind: "blast", damage: [6, 10], radius: 3.5, knockback: 1, inflicts: { ailment: "root", chance: 1, seconds: 2.5 } },
    needs: { schools: { frost: 5 } },
    glyph: `${RING(9.5, 1.2)}${FLAKE}`,
    tint: "#7fd6e8",
    text: "A ring of frost bursts out from your feet and freezes every foe near you to the ground.",
  },
  ice_lance: {
    name: "Ice Lance", major: "frost", cost: 18, target: "point", cooldown: 1.6, price: 520,
    effect: { kind: "bolt", damage: [20, 28], speed: 24, range: 15, color: "#c4eef8", size: 0.18, knockback: 2, hold: 1, pierce: true },
    needs: { schools: { frost: 6 } },
    glyph: '<path d="M2.5 21.5L17 7l4.5-4.5L19 9 4.5 23.5z"/><path d="M14 6l4 4" stroke="#120e0a" stroke-width="1" fill="none"/>',
    tint: "#c4eef8",
    text: "A spear of ice as long as a man, thrown so hard it goes through one foe and on into the next.",
  },
  frostwalk: {
    name: "Frostwalk", major: "frost", cost: 15, target: "self", cooldown: 10, price: 450,
    effect: { kind: "buff", charm: { wade: true, speed: 0.15, ward: { slow: 1, root: 0.5 } }, seconds: 120 },
    needs: { schools: { frost: 7 } },
    glyph: '<path d="M6 21h6l1-4-2-1 1-6-3-2-3 4 2 3z"/><path d="M14 4v8M10.5 6l7 4M17.5 6l-7 4" stroke="currentColor" stroke-width="1.4" fill="none"/>',
    tint: "#aee8f4",
    text: "Water firms under your feet and bog crusts over, so you go across both as on a road. Nothing slows you.",
  },
  hailstorm: {
    name: "Hailstorm", major: "frost", cost: 26, target: "point", cooldown: 4, price: 780,
    effect: { kind: "area", damage: [16, 24], radius: 3, range: 14, knockback: 1, color: "#c4eef8", inflicts: { ailment: "slow", chance: 1, seconds: 4, power: 0.4 } },
    needs: { schools: { frost: 8 } },
    glyph: '<path d="M6 9a4 4 0 017.5-2A3.5 3.5 0 1118 13H6.5A2 2 0 016 9z"/><circle cx="7" cy="17" r="1.4"/><circle cx="12" cy="19" r="1.4"/><circle cx="17" cy="17" r="1.4"/><circle cx="9.5" cy="21.5" r="1.2"/><circle cx="14.5" cy="21.5" r="1.2"/>',
    tint: "#c4eef8",
    text: "Hail the size of plums out of a clear sky, on one spot. Foes under it are battered and numbed.",
  },
  glacial_prison: {
    name: "Glacial Prison", major: "frost", minor: "energy", cost: 30, target: "creature", cooldown: 10, price: 950,
    effect: { kind: "curse", damage: [10, 14], range: 12, inflicts: { ailment: "root", chance: 1, seconds: 8 } },
    needs: { schools: { frost: 10 } },
    glyph: '<path d="M5 3h14v18H5z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9 3v18M15 3v18"  stroke="currentColor" stroke-width="1.2"/><circle cx="12" cy="11" r="2.4"/>',
    tint: "#7fd6e8",
    text: "Locks a creature in a block of ice to the knees. It may still strike what comes near, but it goes nowhere.",
  },
  blizzard: {
    name: "Blizzard", major: "frost", cost: 50, target: "point", cooldown: 10, price: 1500,
    effect: { kind: "area", damage: [28, 40], radius: 5, range: 15, knockback: 2, color: "#e4f6fa", inflicts: { ailment: "slow", chance: 1, seconds: 6, power: 0.6 } },
    needs: { schools: { frost: 14 } },
    glyph: `${FLAKE}${RING(10.5, 1)}<path d="M2 6l4 2M22 18l-4-2M18 2l-2 4M6 22l2-4" stroke="currentColor" stroke-width="1.4" fill="none"/>`,
    tint: "#e4f6fa",
    text: "A howling white storm on a single field. It strikes hard, and leaves what lives in it frozen and slow.",
  },
  // ---------------------------------------------------------------- Healing
  mend: {
    name: "Mend", major: "healing", cost: 10, target: "self", cooldown: 2, grows: 0.01, price: 120,
    effect: { kind: "heal", hp: 30 },
    glyph: `${HEART}<path d="M12 9v6M9 12h6" stroke="#fff8" stroke-width="1.6" fill="none"/>`,
    tint: "#ff8f8f",
    text: "Knits torn flesh while you say the words. It does nothing for a broken heart, whatever the songs say.",
  },
  soothe_wounds: {
    name: "Soothe Wounds", major: "healing", cost: 10, target: "self", cooldown: 4, grows: 0.02, price: 150,
    effect: { kind: "heal", hp: 60, over: 15 },
    needs: { schools: { healing: 2 } },
    glyph: `${HEART}<path d="M7 12c2-2 3 2 5 0s3 2 5 0" stroke="#fff8" stroke-width="1.6" fill="none"/>`,
    tint: "#ffa8a8",
    text: "Slower than Mend, and kinder: a warmth that sits in the wounds and closes them over a while.",
  },
  cleanse: {
    name: "Cleanse", major: "healing", cost: 10, target: "self", cooldown: 3, price: 200,
    effect: { kind: "heal", hp: 5, cures: ["poison", "bleed", "fever", "burn", "slow"] },
    needs: { schools: { healing: 3 } },
    glyph: '<path d="M12 2.5c3 4.5 6.5 8 6.5 12a6.5 6.5 0 01-13 0c0-4 3.5-7.5 6.5-12z"/><path d="M9 14l2 2 4-4" stroke="#120e0a" stroke-width="1.6" fill="none"/>',
    tint: "#bfe8ff",
    text: "Washes the blood clean: venom, fever, fire and the heaviness of frost run out of you like water.",
  },
  blessing_of_vigour: {
    name: "Blessing of Vigour", major: "healing", cost: 16, target: "self", cooldown: 10, price: 300,
    effect: { kind: "buff", charm: { hpRegen: 2 }, seconds: 60 },
    needs: { schools: { healing: 4 } },
    glyph: `${HEART}<path d="M12 7v9M8.5 10.5L12 7l3.5 3.5" stroke="#fff8" stroke-width="1.6" fill="none"/>`,
    tint: "#7fdc6a",
    text: "A blessing on the body: for a minute it mends as you fight, cut by cut, as if you had slept a night on each.",
  },
  healing_circle: {
    name: "Healing Circle", major: "healing", cost: 22, target: "self", cooldown: 4, grows: 0.015, price: 450,
    effect: { kind: "heal", hp: 40, party: 8 },
    needs: { schools: { healing: 5 } },
    glyph: `${RING(9.5)}<path d="M12 7v10M7 12h10" stroke="currentColor" stroke-width="3" fill="none"/>`,
    tint: "#ff8f8f",
    text: "Mends you and every friend within a few strides at once. Healers on campaign learn it first.",
  },
  aegis: {
    name: "Aegis", major: "healing", minor: "energy", cost: 22, target: "self", cooldown: 15, price: 550,
    effect: { kind: "buff", charm: { resist: { cut: 0.2, pierce: 0.2, crush: 0.2 } }, seconds: 60 },
    needs: { schools: { healing: 6 } },
    glyph: `${SHIELD}<path d="M12 7v9M8 11h8" stroke="#120e0a" stroke-width="1.8" fill="none"/>`,
    tint: "#ffd0a0",
    text: "A blessing on the body against steel: blades turn shallow, points glance, clubs land soft.",
  },
  purity: {
    name: "Purity", major: "healing", cost: 18, target: "self", cooldown: 20, price: 520,
    effect: { kind: "buff", charm: { ward: { poison: 1, fever: 1, bleed: 1 } }, seconds: 180 },
    needs: { schools: { healing: 7 } },
    glyph: '<path d="M12 2.5c3 4.5 6.5 8 6.5 12a6.5 6.5 0 01-13 0c0-4 3.5-7.5 6.5-12z"/><path d="M12 9.5v8M8.5 13.5h7" stroke="#120e0a" stroke-width="1.6"/>',
    tint: "#e8f4ff",
    text: "For a while no venom takes, no fever, and no wound will bleed. Swamp-walkers swear by it.",
  },
  greater_mend: {
    name: "Greater Mend", major: "healing", cost: 30, target: "self", cooldown: 4, grows: 0.01, price: 800,
    effect: { kind: "heal", hp: 110 },
    needs: { schools: { healing: 8 } },
    glyph: `${HEART}<path d="M12 7.5v8M8 11.5h8" stroke="#fff" stroke-width="2.4" fill="none"/>`,
    tint: "#ff7070",
    text: "Mend as a master says it: a sword-cut closes while you watch, and a broken rib knits in a breath.",
  },
  renewal: {
    name: "Renewal", major: "healing", cost: 40, target: "self", cooldown: 8, grows: 0.015, price: 1100,
    effect: { kind: "heal", hp: 90, party: 10, cures: ["poison", "bleed", "fever", "burn"] },
    needs: { schools: { healing: 11 } },
    glyph: `${RING(9.5, 1.2)}${HEART.replace('d="M12 21', 'transform="translate(3.6 3.6) scale(0.7)" d="M12 21')}`,
    tint: "#ff9f9f",
    text: "Heals and cleanses everyone at your side together: their wounds close and their blood runs clean.",
  },
  restoration: {
    name: "Restoration", major: "healing", minor: "summoning", cost: 70, target: "self", cooldown: 60, grows: 0.01, price: 1800,
    effect: { kind: "heal", hp: 260, party: 12, cures: ["poison", "bleed", "fever", "burn", "slow", "stun", "root"] },
    needs: { schools: { healing: 14 } },
    glyph: `${STAR(12, 12, 10)}${HEART.replace('d="M12 21', 'transform="translate(6 6) scale(0.5)" d="M12 21')}`,
    tint: "#ffe0e0",
    text: "The great healing, once a lifetime for most who know it: you and yours made whole, as on the morning you set out.",
  },
  // ---------------------------------------------------------------- Summoning
  will_o_wisp: {
    name: "Will-o'-Wisp", major: "summoning", minor: "energy", cost: 6, target: "self", cooldown: 1, price: 60,
    effect: { kind: "light", seconds: 90, radius: 7 },
    glyph: '<circle cx="12" cy="11" r="4.5"/><path d="M12 2.5v3M12 16.5v3M3.5 11h3M17.5 11h3M6 5l2 2M16 15l2 2M18 5l-2 2M8 15l-2 2" stroke="currentColor" stroke-width="1.4" fill="none"/>',
    tint: "#cfe9a8",
    text: "A small cold light called up from the marsh-dark to bob at your shoulder for a while. Marsh folk say they lead travellers astray; this one only follows.",
  },
  grey_hound: {
    name: "Grey Hound", major: "summoning", minor: "beasts", cost: 18, target: "self", cooldown: 20, price: 180,
    effect: { kind: "summon", sheet: "wolf", count: 1, seconds: 60 },
    needs: { schools: { summoning: 2 } },
    glyph: WOLF,
    tint: "#cfe9a8",
    text: "Whistles up a grey hound out of the mist, that runs at your heel and fights for you until it fades back where it came from.",
  },
  fetch: {
    name: "Fetch", major: "summoning", cost: 10, target: "creature", cooldown: 4, price: 220,
    effect: { kind: "fetch", range: 14, metres: 7 },
    needs: { schools: { summoning: 3 } },
    glyph: '<path d="M20 4c-6 0-12 3-12 9v3" stroke="currentColor" stroke-width="2" fill="none"/><path d="M4 14l4 6 4-6z"/><circle cx="19" cy="5" r="2.4"/>',
    tint: "#cfe9a8",
    text: "Calls a creature to you whether it will or no, dragged along the ground as on a rope. Archers and shamans hate it.",
  },
  lantern_of_stars: {
    name: "Lantern of Stars", major: "summoning", minor: "energy", cost: 14, target: "self", cooldown: 2, price: 200,
    effect: { kind: "light", seconds: 300, radius: 11 },
    needs: { schools: { summoning: 4 } },
    glyph: `<path d="M9 3h6l1.5 3h-9z"/><path d="M7 7h10v11H7z" fill="none" stroke="currentColor" stroke-width="1.6"/>${STAR(12, 12.5, 4)}<path d="M8 20h8" stroke="currentColor" stroke-width="2"/>`,
    tint: "#e8f4c0",
    text: "A great light of many little stars that wheel above your head and light the dark far round. Lasts a long while.",
  },
  blink: {
    name: "Blink", major: "summoning", minor: "energy", cost: 12, target: "point", cooldown: 4, price: 380,
    effect: { kind: "blink", range: 8 },
    needs: { schools: { summoning: 5 } },
    glyph: '<circle cx="6" cy="17" r="3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/><circle cx="18" cy="7" r="3"/><path d="M8.5 14.5l6-5" stroke="currentColor" stroke-width="1.4" fill="none" stroke-dasharray="2 2"/>',
    tint: "#cfe9a8",
    text: "Calls yourself to another spot, as a summoner calls a hound: you are there, and not here, in a blink.",
  },
  spider_kin: {
    name: "Spider Kin", major: "summoning", minor: "beasts", cost: 26, target: "self", cooldown: 30, price: 520,
    effect: { kind: "summon", sheet: "spider", count: 2, seconds: 45 },
    needs: { schools: { summoning: 6 } },
    glyph: '<ellipse cx="12" cy="13" rx="3.5" ry="4.5"/><circle cx="12" cy="7.5" r="2.2"/><path d="M9 11L3 8M9 13.5H2.5M9 16l-6 3M15 11l6-3M15 13.5h6.5M15 16l6 3" stroke="currentColor" stroke-width="1.4" fill="none"/>',
    tint: "#b8c890",
    text: "Two great spiders out of the dark under the world, that fight for you a while and then are gone. Not for the squeamish.",
  },
  shadow_cat: {
    name: "Shadow Cat", major: "summoning", minor: "beasts", cost: 30, target: "self", cooldown: 30, price: 700,
    effect: { kind: "summon", sheet: "cougar", count: 1, seconds: 60 },
    needs: { schools: { summoning: 8 } },
    glyph: '<path d="M5 20c0-6 2-9 4-10L7 3l4 4h2l4-4-2 7c2 1 4 4 4 10z"/><path d="M10 12h.01M14 12h.01" stroke="#120e0a" stroke-width="1.8" stroke-linecap="round"/>',
    tint: "#c8b890",
    text: "A great tawny cat stepped out of nowhere, that hunts your foes as its own and is gone again in a minute.",
  },
  stone_servant: {
    name: "Stone Servant", major: "summoning", minor: "energy", cost: 40, target: "self", cooldown: 60, price: 1000,
    effect: { kind: "summon", sheet: "stone_golem", count: 1, seconds: 90 },
    needs: { schools: { summoning: 10 } },
    glyph: '<path d="M8 3h8v5H8zM5 9h14v7H5zM7 17h4v4H7zM13 17h4v4h-4z"/><path d="M10 5.5h.01M14 5.5h.01" stroke="#120e0a" stroke-width="1.8" stroke-linecap="round"/>',
    tint: "#c8c0a8",
    text: "Wakes a servant of stone out of the ground, as the dwarves did under the mountain. Slow, and all but unbreakable.",
  },
  pack_of_hounds: {
    name: "Pack of Hounds", major: "summoning", minor: "beasts", cost: 45, target: "self", cooldown: 60, price: 1200,
    effect: { kind: "summon", sheet: "wolf", count: 3, seconds: 60 },
    needs: { schools: { summoning: 12 } },
    glyph: `<g transform="translate(-4 4) scale(0.6)">${WOLF}</g><g transform="translate(10.4 4) scale(0.6)">${WOLF}</g><g transform="translate(3.2 -1) scale(0.7)">${WOLF}</g>`,
    tint: "#cfe9a8",
    text: "Three grey hounds out of the mist at once, that hunt as a pack at your call.",
  },
  great_bear: {
    name: "Great Bear", major: "summoning", minor: "beasts", cost: 55, target: "self", cooldown: 90, price: 1500,
    effect: { kind: "summon", sheet: "brown_bear", count: 1, seconds: 90 },
    needs: { schools: { summoning: 14 } },
    glyph: '<circle cx="6" cy="6" r="2.6"/><circle cx="18" cy="6" r="2.6"/><path d="M12 5c5 0 8 4 8 9 0 4-3.5 7-8 7s-8-3-8-7c0-5 3-9 8-9z"/><path d="M9.5 12h.01M14.5 12h.01" stroke="#120e0a" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="12" cy="16" rx="2.4" ry="1.6" fill="#120e0a"/>',
    tint: "#d8b37a",
    text: "The summoner's last word: a great brown bear that comes when called and stands between you and the world.",
  },
  // ---------------------------------------------------------------- Beasts
  soothe_beast: {
    name: "Soothe Beast", major: "beasts", cost: 8, target: "creature", cooldown: 2, price: 70,
    effect: { kind: "soothe", seconds: 45, range: 12 },
    glyph: PAW,
    tint: "#d8b37a",
    text: "Low words a creature of the wild understands: it forgets its fear and its anger, and lets you come near. Monsters do not listen.",
  },
  wolfs_stride: {
    name: "Wolf's Stride", major: "beasts", cost: 10, target: "self", cooldown: 5, price: 110,
    effect: { kind: "buff", charm: { speed: 0.2 }, seconds: 90 },
    needs: { schools: { beasts: 2 } },
    glyph: '<path d="M4 18c3 0 4-2 5-5l2-5 4 2 4-3-1 5-4 2-2 5c-1 2-3 4-8 4z"/><path d="M2 10h5M1 14h4" stroke="currentColor" stroke-width="1.4"/>',
    tint: "#d8b37a",
    text: "Borrows a wolf's long tireless lope for a while. The miles go by under you.",
  },
  adders_bite: {
    name: "Adder's Bite", major: "beasts", cost: 10, target: "creature", cooldown: 2, price: 180, harm: "pierce",
    effect: { kind: "curse", damage: [4, 6], range: 12, inflicts: { ailment: "poison", chance: 1, seconds: 8, power: 3 } },
    needs: { schools: { beasts: 3 } },
    glyph: '<path d="M4 20c4 0 4-4 8-4s4-4 0-6-2-6 2-7c3 0 5 2 5 4" stroke="currentColor" stroke-width="2.6" fill="none"/><circle cx="18" cy="6" r="2.2"/>',
    tint: "#9ac060",
    text: "An adder's bite given at a distance, in the old tongue. The venom is the snake's own.",
  },
  bears_hide: {
    name: "Bear's Hide", major: "beasts", cost: 16, target: "self", cooldown: 10, price: 260,
    effect: { kind: "buff", charm: { defense: 8, kinWard: { beasts: 0.3 } }, seconds: 90 },
    needs: { schools: { beasts: 4 } },
    glyph: `${SHIELD}<path d="M9 9a1.5 2 0 110-.1zM15 9a1.5 2 0 110-.1zM12 11c2 0 3.5 2.2 3.5 4 0 1.3-1 2-2 2s-1-.4-1.5-.4-.6.4-1.5.4-2-.7-2-2c0-1.8 1.5-4 3.5-4z" fill="#120e0a"/>`,
    tint: "#b8946a",
    text: "Your skin thickens like a bear's under its fur. Claws and teeth do least of all against it.",
  },
  calm_the_herd: {
    name: "Calm the Herd", major: "beasts", cost: 18, target: "self", cooldown: 10, price: 320,
    effect: { kind: "soothe", seconds: 60, range: 10, radius: 10 },
    needs: { schools: { beasts: 5 } },
    glyph: `${RING(10, 1.2)}<g transform="translate(4.8 4.8) scale(0.6)">${PAW}</g>`,
    tint: "#d8b37a",
    text: "Soothe Beast for a whole field at once: every animal about you calms, the angry and the frightened alike.",
  },
  thorn_snare: {
    name: "Thorn Snare", major: "beasts", cost: 18, target: "point", cooldown: 5, price: 420, harm: "cut",
    effect: { kind: "area", damage: [3, 6], radius: 2.5, range: 12, knockback: 0, color: "#7fbf6a", inflicts: { ailment: "root", chance: 1, seconds: 3 } },
    needs: { schools: { beasts: 6 } },
    glyph: '<path d="M3 20c3-6 6-9 9-9s6 3 9 9" stroke="currentColor" stroke-width="2" fill="none"/><path d="M6 15l-2-2M9 12.5l-1-3M15 12.5l1-3M18 15l2-2M12 11V7"  stroke="currentColor" stroke-width="1.6"/>',
    tint: "#7fbf6a",
    text: "Briars burst up out of the ground on a spot and seize whatever stands there. It scratches; mostly it holds.",
  },
  beast_friend: {
    name: "Beast Friend", major: "beasts", cost: 25, target: "creature", cooldown: 30, price: 600,
    effect: { kind: "befriend", seconds: 90, range: 12 },
    needs: { schools: { beasts: 7 } },
    glyph: `${PAW}<path d="M18 2.5l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>`,
    tint: "#e8c890",
    text: "An animal takes you for one of its own and fights at your side a while. When the words wear off it goes about its business, none the worse.",
  },
  foxs_cunning: {
    name: "Fox's Cunning", major: "beasts", cost: 16, target: "self", cooldown: 10, price: 550,
    effect: { kind: "buff", charm: { veil: 0.35, skills: { stealth: 6, foraging: 4 }, dodge: 0.1 }, seconds: 120 },
    needs: { schools: { beasts: 8 } },
    glyph: '<path d="M3 4l5 4h8l5-4-2 9-7 8-7-8z"/><path d="M9 12h.01M15 12h.01" stroke="#120e0a" stroke-width="1.8" stroke-linecap="round"/>',
    tint: "#e09050",
    text: "A fox's sharp wits and soft feet: you go unseen, slip what comes at you, and find what others walk past.",
  },
  roar: {
    name: "Roar", major: "beasts", cost: 25, target: "self", cooldown: 20, price: 850,
    effect: { kind: "fear", radius: 8, seconds: 6 },
    needs: { schools: { beasts: 10 } },
    glyph: '<path d="M3 9h5l6-5v16l-6-5H3z"/><path d="M17 8a5 5 0 010 8M19.5 5.5a8.5 8.5 0 010 13" stroke="currentColor" stroke-width="1.8" fill="none"/>',
    tint: "#d8b37a",
    text: "A great beast's roar out of a human throat. Monsters near you turn tail and run, all but the very greatest.",
  },
  hornet_swarm: {
    name: "Hornet Swarm", major: "beasts", minor: "summoning", cost: 35, target: "point", cooldown: 8, price: 1100, harm: "pierce",
    effect: { kind: "area", damage: [8, 12], radius: 3, range: 14, knockback: 0, color: "#e8c040", inflicts: { ailment: "poison", chance: 1, seconds: 8, power: 4 } },
    needs: { schools: { beasts: 12 } },
    glyph: '<ellipse cx="12" cy="13" rx="3" ry="5"/><path d="M9 11h6M9 14h6" stroke="#120e0a" stroke-width="1.2"/><ellipse cx="7.5" cy="8" rx="3.5" ry="2" transform="rotate(-30 7.5 8)" opacity="0.7"/><ellipse cx="16.5" cy="8" rx="3.5" ry="2" transform="rotate(30 16.5 8)" opacity="0.7"/><circle cx="4" cy="18" r="1"/><circle cx="20" cy="17" r="1"/><circle cx="19" cy="21" r="1"/>',
    tint: "#e8c040",
    text: "A cloud of hornets out of the hedges, onto one spot. What they sting swells and sickens.",
  },
};

/** What a spell's harm is, for resistances: its own (`harm`), else its major school's (Fire,
 *  Frost), or plain spellcraft. */
export function spellKind(id: SpellId): DamageKind {
  const def = SPELLS[id];
  if (def.harm) return def.harm;
  return def.major === "fire" ? "fire" : def.major === "frost" ? "frost" : "magic";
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
  const minor = def.minor ? hero.school(def.minor) - 1 : 0;
  return 1 + (def.grows ?? 0.03) * (hero.school(def.major) - 1) + 0.01 * minor + (hero.charm.spellPower ?? 0);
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
  const dmg = (d: [number, number]) => `${Math.round(d[0] * k)}–${Math.round(d[1] * k)} damage`;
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

/** What a summoned creature is called, by its kind. */
export const SUMMONED: Partial<Record<SheetKey, string>> = {
  wolf: "grey hound", spider: "great spider", cougar: "shadow cat", stone_golem: "stone servant", brown_bear: "great bear",
};

/** Skill names for a buff's line (rpg.ts has SKILLS; not imported, to stay free of it). */
const SKILL_NAMES: Record<string, { name: string }> = { stealth: { name: "Stealth" }, foraging: { name: "Foraging" } };

export function spellSvg(id: SpellId): string {
  const def = SPELLS[id];
  return `<svg viewBox="0 0 24 24" style="color:${def.tint}" fill="currentColor" stroke="#120e0a" stroke-width="0.7" stroke-linejoin="round">${def.glyph}</svg>`;
}
