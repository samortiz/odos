// Enchanting: which stones suit which magic (GEM_POWERS), the buffs that can be laid on a thing beside spells (BUFFS), what a thing
// enchanted with a spell is called (SPELL_WORDS), and the numbers of what comes of it (ENCHANTING). What a spell or a buff does on each
// sort of thing is worked out in src/enchantment.ts, and the chances in src/enchanting.ts.

import type { Buff, GemPower } from "../enchantment";
import type { SpellId } from "../magic";
import type { Gem } from "./minerals";

/** What each stone draws on: 1 for what suits it, less for what suits it in part. */
export const GEM_POWERS: Record<Gem, GemPower> = {
  onyx: { schools: { stealth: 1 }, buffs: { shade: 1, slipping: 1 } },
  jasper: { schools: { beasts: 1 }, buffs: { might: 1 } },
  amethyst: { schools: { summoning: 1 }, buffs: { depth: 1 } },
  // Every colour in it, and none of them strong.
  opal: { schools: { energy: 0.5, fire: 0.5, frost: 0.5, healing: 0.5, summoning: 0.5, beasts: 0.5, stealth: 0.5 }, every: 0.5, buffs: {} },
  beryl: { schools: { energy: 0.5, healing: 0.5 }, buffs: { guarding: 1, warding: 1 } },
  sapphire: { schools: { frost: 1 }, buffs: { springs: 1, warding: 1 } },
  emerald: { schools: { healing: 1 }, buffs: { heart: 1, health: 1 } },
  ruby: { schools: { fire: 1 }, buffs: { embers: 1, might: 1 } },
  diamond: { schools: { energy: 1 }, buffs: { swiftness: 1, haste: 1, power: 1 } },
};

/** Small lasting good, laid on anything. `rank` is how hard it is, as a spell's highest school level is. */
export const BUFFS: Record<string, Buff> = {
  shade: { name: "Shade", school: "stealth", rank: 2, charm: { veil: 0.12 } },
  warding: { name: "Warding", school: "energy", rank: 2, charm: { defense: 1, resist: { magic: 0.1 } } },
  depth: { name: "the Deep Well", school: "summoning", rank: 2, charm: { maxMe: 10 } },
  heart: { name: "Heart", school: "healing", rank: 2, charm: { maxHp: 10 } },
  guarding: { name: "Guarding", school: "energy", rank: 3, charm: { block: 0.05, defense: 1 } },
  might: { name: "Might", school: "beasts", rank: 3, charm: { damage: 0.08 } },
  embers: { name: "Embers", school: "fire", rank: 3, charm: { harm: { fire: 2 } } },
  springs: { name: "Springs", school: "frost", rank: 3, charm: { meRegen: 0.12 } },
  health: { name: "Health", school: "healing", rank: 4, charm: { ward: { poison: 0.3, bleed: 0.3, fever: 0.3 } } },
  slipping: { name: "Slipping", school: "stealth", rank: 5, charm: { dodge: 0.04 } },
  swiftness: { name: "Swiftness", school: "energy", rank: 5, charm: { speed: 0.05 } },
  haste: { name: "Haste", school: "energy", rank: 6, charm: { pace: 0.08 } },
  power: { name: "Power", school: "energy", rank: 7, charm: { spellPower: 0.08 } },
};

/** What a thing with a spell in it is a thing "of". */
export const SPELL_WORDS: Record<SpellId, string> = {
  magic_missile: "Darts", arcane_ward: "the Ward", repulse: "Repulsion", missile_volley: "the Volley", thunderclap: "Thunder", lightning_bolt: "Lightning",
  quicken: "Quickness", overcharge: "the Sluice", chain_lightning: "Storms", starfall: "Falling Stars",
  spark: "Sparks", kindle_blade: "Kindling", firebolt: "Flame", searing_dart: "Searing", fire_ward: "the Hearth", ring_of_fire: "the Fire Ring", fireball: "Wildfire",
  immolate: "Burning", flame_shroud: "the Flame Shroud", meteor: "the Meteor",
  frost_shard: "Shards", chill: "the Chill", binding: "Binding", ice_armour: "Ice", frost_nova: "the Hard Frost", ice_lance: "the Ice Lance", frostwalk: "the Frost Road", hailstorm: "Hail",
  glacial_prison: "the Glacier", blizzard: "the Blizzard",
  mend: "Mending", soothe_wounds: "Balm", cleanse: "Cleansing", blessing_of_vigour: "Vigour", healing_circle: "the Circle", aegis: "the Aegis", purity: "Purity",
  greater_mend: "Great Mending", renewal: "Renewal", restoration: "Restoration",
  will_o_wisp: "the Wisp", grey_hound: "the Grey Hound", fetch: "Fetching", lantern_of_stars: "the Star Lantern", blink: "Blinking", spider_kin: "Spiders",
  shadow_cat: "the Shadow Cat", stone_servant: "the Stone Servant", pack_of_hounds: "the Pack", great_bear: "the Great Bear",
  soothe_beast: "Soothing", wolfs_stride: "the Wolf", adders_bite: "the Adder", bears_hide: "the Bear", calm_the_herd: "Calm", thorn_snare: "Thorns", beast_friend: "Friendship",
  foxs_cunning: "the Fox", roar: "the Roar", hornet_swarm: "Hornets",
};

export const ENCHANTING = {
  /** The chance: `base`, and so much for each level of Enchanting and of the school. */
  chance: { base: 0.2, level: 0.012, school: 0.008, least: 0.05, most: 0.95 },
  /** Stones that suit it add up to `most`: each counts for `least` of itself however small and poor, the rest by its size and cut, and
   *  each after the best for `rest` as much. `wrong`: stones none of which suit it. `strays`: each that doesn't, beside one that does. */
  match: { most: 0.25, least: 0.35, size: 0.6, cut: { poor: 0, good: 0.2, fine: 0.4 }, rest: 0.4, wrong: -0.15, strays: -0.04 },
  /** What the thing is made of. The best of what is in it counts. */
  material: { copper_ingot: 0, iron_ingot: 0, sound_timber: 0, silver_ingot: 0.05, yew_stave: 0.05, gold_ingot: 0.08, mithril_ingot: 0.15 } as Record<string, number>,
  /** A stave or bow with mithril in it. */
  tipped: 0.12,
  /** Difficulty, taken off the chance: from the easiest magic to the hardest (`top` is the rank of that), and more for a second one: `extra`,
   *  and a share of its own. */
  difficulty: { least: 0.1, most: 0.6, top: 14, extra: 0.05, second: 0.5 },
  /** By how far the roll beat the chance: past `great` it is stronger, up to `strongest`, or (one time in two) has a buff of a stone's besides. */
  great: 0.35,
  strongest: 1.25,
  /** Failures: the share that leave other magic of a stone's school, up to `reach` ranks above what was tried; and the share that leave
   *  the same, at `weak` strength. The rest leave nothing. */
  stray: 0.25,
  reach: 2,
  faint: 0.25,
  weak: 0.6,
  secs: 6,
  practice: { base: 16, rank: 4, failed: 0.5, school: 2 },
};

/** What spells do on things, by the spell's rank: `[at rank 0, for each rank]`. */
export const SPELL_ON = {
  /** A bolt on a weapon or bow: harm of its kind a blow; and its chain (at the most) and burst. */
  harm: [2.2, 0.28], chain: 2, splash: 0.1,
  /** A bolt on armour: resistance to its kind. */
  resist: [0.12, 0.015],
  /** A blast or a rain of something on a weapon or bow: a burst; on armour, thorns. */
  burst: [0.15, 0.012], radius: 2, thorns: [1.5, 0.25],
  /** The share of a buff spell that lasts in a thing, and the most any one thing gives of what would add up too far. */
  buff: 0.25, limits: { defense: 2, hpRegen: 0.25, meRegen: 0.15, speed: 0.06, pace: 0.1, spellPower: 0.1, veil: 0.12, dodge: 0.05 } as Record<string, number>,
  /** Healing on a weapon, and on armour (HP a second). */
  drain: [0.04, 0.006], mends: [0.08, 0.015],
  /** An ailment a spell lays, on a weapon: the chance a blow, for a curse and for what comes with harm; and the most of its seconds and power. */
  curse: [0.2, 0.012], leaves: [0.12, 0.005], seconds: { root: 2, stun: 1.5, other: 6 }, power: 3,
  /** A curse on armour: a ward against its ailment. */
  ward: [0.3, 0.03],
  /** A light's share of the spell's radius. */
  light: 0.7,
  /** Charges in a stave or a ring: so much ME in all, and the seconds to come back. */
  charges: { me: 60, most: 10, rest: [10, 0.5], recharge: [2, 1.2] },
};
