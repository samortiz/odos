// What placed chests hold the first time they are opened: fixed lists by chest, and tiers of
// treasure (a map's `loot = "<tier>"`) drawn from by chance (treasure.ts).

/**
 * What a chest holds the first time it is opened, by its place id in the map (a placed chest,
 * asset prp_020, with an id). Chests with neither an entry nor a tier start empty; one with
 * both has these first.
 */
export const CHEST_CONTENTS: Record<string, [id: string, qty?: number][]> = {
  // The old camp in the cave under the Greyfells, where Tom (Maud's son) left his father's
  // horn when the spiders ran him off: the quest "horn", for Annot in the Arms.
  cave_camp: [["silver_rimmed_horn"], ["dried_meat", 2], ["jug_of_ale"]],
  // Orm's Hold, hidden in the Crowns: the bell of the Gannet, Sweyn's father's boat, that Black
  // Orm's wreckers took (the quest "crowns_gap"), behind the brood mother.
  hold_wreck_chest: [["gannets_bell"]],
  // And in Orm's own strongbox, at the very back, what they had off the earl's waggon: the pattern
  // book of Bartholomew's master (the quest "pattern_book").
  hold_strongbox: [["pattern_book"]],
  // The Sea Burrows, in the west of the Greyfells: Mildrith's herbal, that the goblins had with her
  // basket (the quest "herbal").
  burrows_basket_chest: [["mildriths_herbal"]],
  // The lowest level of the old mine above the Alder: the last ledger, that Wace's father kept (the
  // quest "mine_ledger").
  mine_ledger_chest: [["mine_ledger"]],
  // The nook behind the ettin elder's hall, at the very end of the Giant's Larder: what the last of the
  // old earl's spearmen carried.
  giants_hoard: [["twelfth_mans_shield"]],
  // The player's own cottage, once Thurkil the fisher's: the recipes he left in the chest by
  // the bed, two plain dishes and a draught against venom, for a first meal and a first fight.
  home_chest: [["recipe_fish_in_leaves"], ["recipe_dandelion_pottage"], ["recipe_potion_purging"]],
  // Three of the waystones (data/waystones.ts): the one Kit hid in the wildfowler's empty hut (the quest
  // "millbrook_waystone"), Brand's, that the goblins of the Root Cave took off a cart ("ashford_waystone"), and
  // Cuthred's, in the bag Leofwine's lad dropped in the Chalk Cave ("hillcrest_waystone").
  fowler_chest: [["millbrook_waystone"]],
  root_cave_chest_1: [["ashford_waystone"]],
  chalk_cave_chest_1: [["hillcrest_waystone"]],
  // Each of these holds a recipe no one teaches or sells and nothing drops: a reason to go.
  cave_nook: [["recipe_potion_keen_edges"]],
  burrows_chest_2: [["recipe_potion_hornet"]],
  wolf_cave_chest_4: [["recipe_potion_deep_winter"]],
  mine_3_locker_2: [["recipe_potion_stone_ward"]],       // the level above the stone golems
  larder_deep_chest_3: [["recipe_mixed_grill"]],
  hold_sea_chest: [["recipe_roast_sturgeon"]],           // off some wreck
  hold_deep_chest_1: [["recipe_potion_archmage"]],
  deeps_3_chest_4: [["recipe_potion_dragon_slayer"]],    // it takes a dragon's heart
};

/** An item a tier may hold: its weight against the tier's others, and how many (1). */
export type LootItem = [id: string, weight: number, qty?: number];

/** A tier of treasure: coins (copper, least and most), and how many different things are
 *  drawn from its items. */
export interface LootTier {
  coins: [number, number];
  draws: number;
  items: LootItem[];
  /** Drawn besides, from their own list: what keeps a body going (food, healing and other potions). */
  supplies?: { draws: number; items: LootItem[] };
}

const EARLY: LootItem[] = [
  ["healing_potion", 10], ["linen_bandage", 6, 3], ["antidote", 6], ["potion_spider_ward_weak", 4], ["potion_vigour_weak", 4], ["potion_mending_weak", 4],
  ["scroll_spark", 3], ["scroll_magic_missile", 3], ["scroll_will_o_wisp", 3], ["scroll_repulse", 2], ["scroll_mend", 2],
  ["recipe_potion_vermin_ward_regular", 3], ["recipe_potion_spider_ward_regular", 3], ["recipe_potion_vigour_regular", 3],
  ["rondel_dagger", 2], ["hunting_bow", 2], ["hazel_wand", 2], ["wand_of_sparks", 1], ["iron_falchion", 1],
  ["kettle_hat", 2], ["leather_helm", 3], ["foresters_tunic", 2], ["leather_bracers", 3], ["leather_leggings", 3], ["leather_buckler", 3], ["hobnailed_boots", 3],
  ["knotwork_ring", 4], ["hares_foot_charm", 4], ["pilgrims_token", 2], ["emerald", 1],
  ["iron_ingot", 2, 4], ["copper_ingot", 2, 6], ["rough_onyx_3", 2], ["rough_jasper_3", 2],
];

const MID: LootItem[] = [
  ["healing_potion", 8, 2], ["strong_healing_potion", 6], ["antidote", 3, 2], ["potion_mail_skin_regular", 3], ["potion_ox_regular", 3], ["potion_goblin_ward_regular", 3],
  ["scroll_searing_dart", 3], ["scroll_firebolt", 2], ["scroll_ice_armour", 2], ["scroll_soothe_wounds", 3], ["scroll_binding", 2], ["scroll_blink", 1], ["scroll_thunderclap", 1],
  ["recipe_potion_oak_skin_regular", 2], ["recipe_potion_bear_regular", 2], ["recipe_potion_wildfire_regular", 2], ["recipe_potion_cleansing_regular", 2], ["recipe_potion_embers_strong", 1], ["recipe_potion_mending_strong", 1],
  ["steel_sword", 2], ["horn_bow", 2], ["icicle_dirk", 2], ["ember_knife", 2], ["staff_of_frost", 2], ["rowan_wand", 2], ["wand_of_frost", 2], ["wand_of_searing", 2],
  ["mail_coif", 2], ["spangenhelm", 2], ["miners_kettle_hat", 2], ["padded_gambeson", 2], ["brigandine", 1], ["mail_gauntlets", 2], ["mail_chausses", 2], ["mountain_boots", 2], ["iron_buckler", 2], ["painted_round_shield", 1],
  ["ring_of_warding", 2], ["ring_of_might", 2], ["ring_of_thorns", 2], ["glowstone_pendant", 2], ["steel_gorget", 2], ["amulet_of_health", 2], ["emerald", 4], ["ruby", 3],
  ["iron_ingot", 2, 8], ["silver_ingot", 2, 3], ["rough_amethyst_8", 2], ["rough_beryl_5", 2], ["rough_sapphire_5", 1],
];

const LATE: LootItem[] = [
  ["strong_healing_potion", 8, 2], ["great_healing_potion", 4], ["potion_knight_strong", 3], ["potion_giant_ward_strong", 3], ["potion_salamander_strong", 3], ["potion_hedgehog_strong", 3],
  ["scroll_fireball", 2], ["scroll_shadow_cat", 2], ["scroll_greater_mend", 2], ["scroll_overcharge", 2], ["scroll_aegis", 2], ["scroll_chain_lightning", 1], ["scroll_glacial_prison", 1], ["scroll_stone_servant", 1],
  ["recipe_potion_giant_ward_strong", 2], ["recipe_potion_oak_skin_strong", 2], ["recipe_potion_soldier_strong", 1], ["recipe_potion_salamander_strong", 1], ["recipe_potion_huntsman_strong", 1], ["recipe_potion_wizard_strong", 1],
  ["yew_longbow", 2], ["goblin_cleaver", 2], ["shadowfang", 1], ["long_blade_of_the_watch", 1], ["wyvernhorn_bow", 1], ["knights_sword", 1], ["staff_of_storms", 2], ["wand_of_lightning", 2], ["wand_of_ice", 2], ["wand_of_volleys", 2],
  ["steel_helm", 2], ["bascinet", 2], ["mail_shirt", 2], ["scale_hauberk", 1], ["blued_gauntlets", 2], ["plate_greaves", 2], ["steel_sabatons", 2], ["iron_rimmed_shield", 2],
  ["ring_of_mending", 2], ["ember_ring", 2], ["rime_ring", 2], ["salamander_ring", 2], ["stoneheart_amulet", 2], ["storm_amulet", 2], ["emerald", 3, 2], ["ruby", 3, 2], ["gold_chalice", 2],
  ["silver_ingot", 2, 8], ["gold_ingot", 2], ["rough_emerald_8", 2], ["rough_ruby_8", 2], ["rough_diamond_5", 1],
];

const HARDEST: LootItem[] = [
  ["great_healing_potion", 8, 2], ["potion_dragon_ward_strong", 4], ["potion_dragon_slayer_strong", 2], ["potion_old_kings_strong", 2], ["potion_archmage_strong", 2],
  ["scroll_flame_shroud", 2], ["scroll_renewal", 2], ["scroll_pack_of_hounds", 2], ["scroll_starfall", 1], ["scroll_blizzard", 1], ["scroll_great_bear", 1], ["scroll_restoration", 1],
  ["recipe_potion_dragon_ward_strong", 2], ["recipe_potion_knight_strong", 2], ["recipe_potion_giant_killer_strong", 2], ["recipe_potion_pyromancer_strong", 1], ["recipe_potion_beastmaster_strong", 1],
  ["emberbrand", 1], ["stormbow", 1], ["frostbrand", 1], ["dwarven_war_axe", 1], ["rune_axe", 1], ["giant_slayer", 1], ["staff_of_the_burning_sky", 1], ["wand_of_chains", 2], ["wand_of_fireballs", 2],
  ["great_helm", 2], ["helm_of_the_salamander", 1], ["breastplate", 2], ["blackened_breastplate", 1], ["stone_gauntlets", 2], ["greaves_of_the_stag", 1], ["seven_league_boots", 1], ["salamander_shield", 1], ["mirror_shield", 1],
  ["bloodstone_amulet", 2], ["wyvern_tooth_necklace", 2], ["ring_of_the_leech", 2], ["emerald", 3, 4], ["ruby", 3, 4], ["gold_chalice", 4],
  ["gold_ingot", 2, 2], ["mithril_ingot", 1], ["rough_ruby_12", 1], ["rough_diamond_8", 2],
];

// What keeps a run in the sewers going (`supplies` of the sewer tiers): enough to stretch one, not to live on.
const RATIONS: LootItem[] = [
  ["dried_meat", 6, 2], ["loaf_of_bread", 5], ["wedge_of_cheese", 5], ["smoked_eel", 3], ["healing_potion", 6], ["linen_bandage", 4, 2], ["antidote", 5], ["potion_mending_weak", 2], ["flask_of_mead", 1],
];
const STORES: LootItem[] = [
  ["mutton_pie", 6, 2], ["dried_meat", 4, 3], ["smoked_eel", 3, 2], ["healing_potion", 6, 2], ["strong_healing_potion", 4], ["linen_bandage", 3, 3], ["antidote", 5, 2], ["potion_vigour_regular", 2], ["potion_purging_regular", 2], ["flask_of_mead", 2],
];
const DEEP_STORES: LootItem[] = [
  ["mutton_pie", 6, 3], ["dried_meat", 3, 4], ["strong_healing_potion", 6, 2], ["great_healing_potion", 4], ["antidote", 5, 2], ["potion_vigour_strong", 2], ["potion_mending_strong", 2], ["potion_oak_skin_strong", 1],
];

/**
 * Tiers of treasure, by name, for a map's `loot`. The bands are those of maps/MAPMAKING.md (Caves
 * and dungeons); the steps between are for long caves that grow harder toward the back, and
 * sewer_1 to sewer_10 for the Aldermouth sewers, five levels to each and the last for all below, with a
 * second list of supplies (nobody can rest or buy down there). Tuned with `npm run cavestats` and
 * `npm run sewers`: a level's chests together are worth about one to three times what its foes carry.
 */
export const CHEST_LOOT: Record<string, LootTier> = {
  early: { coins: [15, 50], draws: 2, items: EARLY },
  early_mid: { coins: [40, 100], draws: 2, items: [...EARLY, ...MID] },
  mid: { coins: [80, 200], draws: 2, items: MID },
  mid_late: { coins: [150, 350], draws: 2, items: [...MID, ...LATE] },
  late: { coins: [250, 600], draws: 3, items: LATE },
  late_hardest: { coins: [400, 900], draws: 3, items: [...LATE, ...HARDEST] },
  hardest: { coins: [700, 1500], draws: 3, items: HARDEST },
  sewer_1: { coins: [10, 40], draws: 1, items: EARLY, supplies: { draws: 1, items: RATIONS } },
  sewer_2: { coins: [20, 60], draws: 2, items: EARLY, supplies: { draws: 1, items: RATIONS } },
  sewer_3: { coins: [40, 90], draws: 2, items: [...EARLY, ...MID], supplies: { draws: 2, items: RATIONS } },
  sewer_4: { coins: [60, 140], draws: 2, items: MID, supplies: { draws: 1, items: STORES } },
  sewer_5: { coins: [90, 200], draws: 2, items: MID, supplies: { draws: 1, items: STORES } },
  sewer_6: { coins: [120, 260], draws: 3, items: MID, supplies: { draws: 1, items: STORES } },
  sewer_7: { coins: [160, 350], draws: 2, items: [...MID, ...LATE], supplies: { draws: 2, items: STORES } },
  sewer_8: { coins: [220, 480], draws: 2, items: LATE, supplies: { draws: 1, items: DEEP_STORES } },
  sewer_9: { coins: [300, 650], draws: 3, items: LATE, supplies: { draws: 1, items: DEEP_STORES } },
  sewer_10: { coins: [450, 1000], draws: 3, items: [...LATE, ...HARDEST], supplies: { draws: 2, items: DEEP_STORES } },
};
