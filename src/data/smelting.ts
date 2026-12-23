// The furnace (the rules are in src/smelt.ts): what practice gives, how long each metal takes, what burns, what
// coin can be struck, and what everything made of metal gives back when it is melted down (MADE_OF).

import type { Metal } from "./minerals";
import type { Gain } from "./skills";

export const SMELTING = {
  /** The share of the metal in the ore that is got out of it. */
  ore: { base: 0.7, gain: { per: 0.005, most: 0.25 } as Gain },
  /** The share of a thing's metal that is got back from it. */
  scrap: { base: 0.75, gain: { per: 0.004, most: 0.2 } as Gain },
  /** Hours of the game to an ingot, at level 1 (less with practice: PACE). */
  hours: { copper: 0.5, iron: 0.75, silver: 1, gold: 2, mithril: 4 } as Record<Metal, number>,
  /** Melting down: this share of the time its metal would take from ore, and never less than `least` hours a piece. */
  melt: { share: 0.5, least: 0.1 },
  /** Ingots, or pieces, that go in at once. */
  load: 20,
  /** Practice for a load: so much, and a share of the worth of what comes out, up to `most` in all. */
  practice: { base: 3, worth: 0.25, most: 150 },
};

/** What burns, the first to be used first, and the hours one lasts. */
export const FUEL: Record<string, number> = { coal: 1.5, charcoal: 1 };

/** Coin: the ingots that go to a striking, what it is worth in copper, and the hours it takes at level 1. It always comes to
 *  less than the ingots are worth, so buying goods to coin never pays (`npm run minestats` checks it). */
export const STRIKING: Partial<Record<Metal, { ingots: number; coins: number; hours: number }>> = {
  copper: { ingots: 1, coins: 8, hours: 0.1 },
  silver: { ingots: 2, coins: 100, hours: 0.3 },
  gold: { ingots: 20, coins: 10000, hours: 3 },
};

/** What is in a thing: metal in its ore's units (METALS: pounds of copper and iron, ounces of silver, grains
 *  of gold and mithril), and stones by item id, which come out whole. Bronze and brass count as copper. What is not here
 *  cannot be melted. The metal is worth at most half of the thing (checked by `npm run maps`). */
export const MADE_OF: Record<string, Partial<Record<Metal, number>> & { gems?: string[] }> = {
  // Swords.
  rusty_falchion: { iron: 1.4 }, short_sword: { iron: 2.5 }, long_sword: { iron: 3.5 }, steel_sword: { iron: 3 }, iron_falchion: { iron: 3 },
  hunters_hanger: { iron: 2 }, duellists_sword: { iron: 2.5 }, goblin_cleaver: { iron: 3 }, fen_wardens_blade: { iron: 3 },
  emberbrand: { iron: 3 }, stormblade: { iron: 3 }, wolfsbane_sword: { iron: 3, silver: 1 }, knights_sword: { iron: 3, gold: 10 },
  thirsting_blade: { iron: 3 }, sunsteel_blade: { iron: 3, gold: 40 },
  // Two-handed swords.
  old_two_hander: { iron: 6 }, two_handed_sword: { iron: 7 }, iron_greatsword: { iron: 7 }, border_claymore: { iron: 6 },
  highland_claymore: { iron: 8 }, long_blade_of_the_watch: { iron: 7 }, flamberge: { iron: 7 }, frostbrand: { iron: 7 },
  gilded_greatsword: { iron: 7, gold: 40 }, giant_slayer: { iron: 9 }, stormcaller: { iron: 7 }, earthshaker: { iron: 10 }, wyrmslayer: { iron: 9 },
  // Axes and tools.
  felling_axe: { iron: 3 }, bearded_axe: { iron: 3 }, hatchet: { iron: 1.5 }, woodsmans_axe: { iron: 3 }, hand_axe: { iron: 2 },
  whirlwind_axe: { iron: 4 }, broad_axe: { iron: 4 }, hearth_axe: { iron: 3 }, long_hafted_axe: { iron: 3 }, frostbitten_axe: { iron: 3 },
  thunder_axe: { iron: 4 }, berserkers_axe: { iron: 3 }, troll_hewer: { iron: 4 }, rune_axe: { iron: 4 }, twinbite: { iron: 5 },
  dwarven_war_axe: { iron: 5 }, pickaxe: { iron: 4 }, smiths_hammer: { iron: 2 }, drawknife: { iron: 1 },
  // Daggers.
  rondel_dagger: { iron: 1.2 }, belt_knife: { iron: 0.5 }, poniard: { iron: 1 }, misericorde: { iron: 1.2 }, dagger_of_speed: { iron: 1 },
  spider_bane: { silver: 2.5 }, vipers_fang: { iron: 1 }, serrated_dirk: { iron: 1 }, thiefs_stiletto: { iron: 1 }, ember_knife: { iron: 1 },
  shadowfang: { iron: 1 }, starsilver_dagger: { silver: 3 },
  iron_shod_staff: { iron: 3 }, wand_of_lightning: { iron: 1 },
  // Helms.
  kettle_hat: { iron: 4 }, mail_coif: { iron: 5 }, steel_helm: { iron: 5 }, miners_kettle_hat: { iron: 4 }, bronze_helm: { copper: 4 },
  spangenhelm: { iron: 5 }, huntsmans_helm: { iron: 4 }, helm_of_the_salamander: { iron: 4 }, bascinet: { iron: 6 },
  gilded_helm: { iron: 5, gold: 30 }, great_helm: { iron: 8 }, helm_of_the_mountain_king: { mithril: 110 },
  // Bodies.
  rusted_hauberk: { iron: 10 }, mail_shirt: { iron: 20, copper: 1 }, breastplate: { iron: 18 }, blackened_breastplate: { iron: 18 },
  brigandine: { iron: 12 }, scale_hauberk: { copper: 20 }, knights_plate: { iron: 25 }, dragonscale_cuirass: { iron: 8 },
  // Arms, legs and feet.
  mail_gauntlets: { iron: 4 }, plate_vambraces: { iron: 5 }, bronze_vambraces: { copper: 5 }, gauntlets_of_precision: { iron: 4 },
  blued_gauntlets: { iron: 5 }, mail_chausses: { iron: 9 }, plate_greaves: { iron: 10 }, bronze_greaves: { copper: 8 }, scale_chausses: { copper: 10 },
  greaves_of_the_stag: { iron: 7 }, blued_greaves: { iron: 10 }, dragonscale_greaves: { iron: 5 }, iron_sabatons: { iron: 5 }, steel_sabatons: { iron: 5 },
  // Shields.
  wooden_buckler: { iron: 0.8 }, iron_buckler: { iron: 4 }, duelling_buckler: { iron: 3 }, spiked_buckler: { iron: 4 }, iron_rimmed_shield: { iron: 4 },
  mirror_shield: { iron: 6, silver: 5 }, earls_shield: { iron: 8 }, dragonscale_shield: { iron: 5 },
  // Rings.
  knotwork_ring: { copper: 0.2 }, copper_band: { copper: 0.2 }, ring_of_might: { iron: 0.2 }, ring_of_warding: { silver: 0.4 },
  ring_of_swiftness: { gold: 24 }, ring_of_quickness: { silver: 0.5 }, ring_of_precision: { gold: 20, gems: ["ruby"] }, ring_of_mending: { gems: ["jasper"], silver: 0.4 },
  ring_of_the_wellspring: { silver: 0.5, gems: ["sapphire"] }, ring_of_depths: { gold: 24 }, salamander_ring: { gold: 36 },
  ring_of_the_north_wind: { gold: 30 }, ring_of_the_lodestone: { iron: 0.2 }, wolfbane_ring: { silver: 0.5 }, spiderward_ring: { silver: 0.5 },
  ring_of_the_adder: { copper: 0.2 }, ring_of_the_eel: { silver: 0.3 }, ring_of_thorns: { silver: 0.5 }, foragers_ring: { silver: 0.2 },
  ember_ring: { gold: 20, gems: ["opal"] }, misers_ring: { gold: 28 },
  // Neck-pieces.
  chieftains_torc: { gold: 30 }, amulet_of_health: { gold: 24 }, amulet_of_the_mind: { silver: 1, gems: ["amethyst"] }, witchs_eye: { silver: 1 },
  torc_of_the_hearth: { copper: 2 }, steel_gorget: { iron: 3 }, collar_of_iron: { iron: 2 }, summoners_chain: { silver: 2 },
  wyvern_tooth_necklace: { gold: 30 }, tarn_pearl_pendant: { silver: 1.5 },
  // Treasure and odds and ends.
  hoard_crown: { gold: 140 }, gold_chalice: { gold: 30 }, goblin_kings_crown: { gold: 50 }, rat_kings_crown: { copper: 2 }, iron_shackle: { iron: 0.25 },
};
