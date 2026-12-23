// The words of combat: kinds of harm, families of creatures (for banes and wards), and ailments.

import type { Ailment, DamageKind, Kin, SheetKey } from "../defs";

export const DAMAGE_KINDS: Record<DamageKind, { name: string; what: string }> = {
  cut: { name: "Cut", what: "blades and axes" },
  pierce: { name: "Pierce", what: "arrows, daggers and points" },
  crush: { name: "Crush", what: "staves, fists and blunt blows" },
  fire: { name: "Fire", what: "fire" },
  frost: { name: "Frost", what: "frost" },
  shock: { name: "Shock", what: "lightning" },
  magic: { name: "Magic", what: "spellcraft" },
};

/** Lightning that leaps (a Stormbow's arrow, a storm blade, Lightning Bolt): the share of the
 *  first strike's harm that each leap in turn does, the first leap first. Leaps past the end of
 *  the list do its last share. A `steady` bolt (Chain Lightning) leaps at full strength. */
export const CHAIN_FALLOFF = [0.75, 0.5, 0.25];

/** The chance that an arrow loosed by someone hired is lost or broken: the rest they gather up again. */
export const ARROW_SPENT = 0.35;

export const KIN: Record<Kin, { name: string; of: SheetKey[] }> = {
  spiders: { name: "spiders", of: ["spider", "cave_spider", "hunting_spider", "brood_mother", "pale_spider"] },
  goblins: { name: "goblins", of: ["goblin", "goblin_swordsman", "goblin_archer", "goblin_chief", "goblin_shaman", "hobgoblin", "goblin_king"] },
  wolves: { name: "wolves", of: ["wolf", "wolf_chief"] },
  beasts: { name: "wild beasts", of: ["wolf", "wolf_chief", "brown_bear", "cougar", "wild_boar", "red_deer_stag", "badger", "goat", "farm_dog"] },
  mire: { name: "creatures of the mire", of: ["mire_toad", "giant_leech", "bog_lurker", "wisp", "adder", "sewer_leech", "gutter_lurker", "drowned_lurker"] },
  giants: { name: "giants", of: ["ogre", "troll", "ettin", "ettin_elder"] },
  stone: { name: "things of stone", of: ["stone_golem", "warden_golem"] },
  dragons: { name: "dragons and wyverns", of: ["dragon", "wyvern"] },
  outlaws: { name: "outlaws", of: ["brigand", "brigand_crossbow"] },
  vermin: { name: "vermin", of: ["giant_rat", "cave_bat", "giant_scorpion", "rat_swarm", "plague_rat", "rat_king", "giant_beetle", "giant_centipede", "centipede_queen"] },
  serpents: { name: "serpents", of: ["adder", "wyvern"] },
  deeps: { name: "things of the deep", of: ["kraken", "bog_lurker", "giant_leech", "gutter_lurker", "sewer_leech", "drowned_lurker", "cave_crayfish"] },
};

export const AILMENTS: Record<Ailment, { name: string; tint: string; text: string }> = {
  poison: { name: "Poisoned", tint: "#7fcf4a", text: "Venom: it hurts every second until it wears off. An antidote clears it." },
  bleed: { name: "Bleeding", tint: "#d8423a", text: "An open wound: it hurts every second until it closes. A bandage stops it." },
  slow: { name: "Slowed", tint: "#8fb0d8", text: "Heavy-limbed: you move more slowly for a while." },
  stun: { name: "Stunned", tint: "#ffe066", text: "Dazed: you can neither move nor strike for a moment." },
  root: { name: "Held fast", tint: "#7fd6e8", text: "Held to the spot: you can strike, but not move." },
  burn: { name: "Burning", tint: "#ff8a2a", text: "On fire: it hurts every second until it burns out. Step into water to put it out." },
  fever: { name: "Filth fever", tint: "#b8a84a", text: "Fevered from a filthy bite: food and rest mend nothing, and you move a little slower. An antidote clears it." },
};
