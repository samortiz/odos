// What an ingredient is, where attributes.ts cannot follow it from elsewhere (a good's sort and
// habitat, its plant's hours, a fish's waters, how many plants the maps place): colours the tint
// reads wrong for, kinds that are not what the sort says, what is poison or no food, scarcity
// given outright, and the steps a score is cut into scarcities at.

import type { Colour, Kind, MeatTag, Scarcity } from "../attributes";
import type { Waters } from "../rpg";

// ------------------------------------------------------------------ colour

/** Colours the tint reads wrong for (the tint is the icon's; the colour is what folk call it). */
export const COLOUR: Record<string, Colour> = {
  wild_thyme: "green", wall_pepper: "green", ash_keys: "green", cow_parsley_seed: "brown", hazelnuts: "brown", crab_apples: "yellow",
  slippery_elm_bark: "brown", fatwood: "brown", sundew: "red", heather_tips: "purple", corncockle_seed: "dark",
};

// ------------------------------------------------------------------ kind

/** A foraged good's kind from its sort (forage.ts), where the tables below don't say. */
export const SORT_KIND: Partial<Record<string, Kind>> = {
  herb: "herb", flower: "blossoms", berry: "berry", root: "root", mushroom: "fungus", sap: "sap", nut: "nut", bark: "bark", fish: "seafood", stone: "mineral",
};
/** Leaves: a plant's leaf, picked as a leaf. (A herb is a sweet or physic plant gathered whole
 *  or in sprigs.) */
export const LEAVES = new Set([
  "waybread_leaf", "dock_leaf", "foxglove_leaf", "mullein_leaf", "strawberry_leaf", "bramble_leaf", "holly_leaf", "box_leaves",
  "bilberry_leaf", "sea_kale", "sea_beet", "fat_hen", "pine_needles", "sundew", "ladys_mantle_leaf",
]);
/** Petals: picked from the flower head. (Blossoms are whole heads and sprays.) */
export const PETALS = new Set(["buttercup_petals", "poppy_petals", "cornflower_petals", "corncockle_petals", "kingcup_petals", "wild_rose_petals", "pasqueflower", "mountain_avens", "mountain_pansy"]);
/** Fruit: the fruit of a tree or a big shrub. (Berries are small and soft.) */
export const FRUIT = new Set(["crab_apples", "haws", "rose_hips", "sloes", "bullaces", "wild_cherries", "wild_pears", "medlars", "chequers"]);
/** Kinds that are not what their sort says. */
export const KIND: Record<string, Kind> = {
  cow_parsley_seed: "nut", fern_seed: "nut", wishing_clock_seeds: "nut", thistle_down: "nut", cattail_fluff: "nut",
  witchwood_twig: "bark",
};
/** Taken from a beast's carcass, or from a creature that drops it: a part. */
export const PARTS = new Set([
  "rat_tail", "boar_tusk", "bear_claw", "troll_tooth", "adder_venom_sac", "scorpion_venom", "wyvern_venom", "spider_silk", "chitin_plate",
  "leech_jaws", "lurkers_eye", "kraken_ink", "brood_mothers_eye", "mire_toad_skin", "wisp_light", "dragons_heart",
  "centipede_venom", "slime_jelly", "glowing_spores", "beetle_shell", "crayfish_claw",
]);

// ------------------------------------------------------------------ eating

/** Poison: nobody puts them in a pot to eat. */
export const POISON = new Set([
  "hemlock_root", "foxglove_leaf", "fairy_thimble_bells", "yew_berries", "fly_agaric_cap", "holly_berries", "bluebell_bulb",
  "spindle_berries", "crowfoot_sap", "buttercup_petals", "box_leaves", "poppy_milk",
  "lily_of_the_valley_bells", "corncockle_petals", "corncockle_seed", "pasqueflower", "truelove_berry", "dwale_berries", "dwale_root",
  "adder_venom_sac", "scorpion_venom", "centipede_venom", "wyvern_venom", "brimstone",
]);
/** Gathered with food, but no food: nobody eats it. (Every part is no food as well.) */
export const INEDIBLE = new Set([
  "nettle_fibre", "thistle_down", "cattail_fluff", "rush_pith", "horsetail_stems", "pine_resin",
  "tinder_fungus", "birch_polypore", "turkey_tail_bracket", "ghostlight_cap", "oak_gall", "brandy_bottle_seedhead",
  "four_leaf_clover", "white_heather_sprig", "fern_seed", "wishing_clock_seeds", "witchwood_twig",
  "elder_mothers_bark", "winter_berry_root", "hags_taper_spike", "flag_iris_root", "water_lily_root", "cushion_moss",
  "dewmoss", "mullein_leaf", "yellow_dock_root", "kingcup_petals",
  "fatwood", "sundew", "sea_pinks", "harebells", "valerian_root", "valerian_flowers",
  "marsh_orchid", "roseroot", "cowslip_root", "meadowsweet", "bladderwrack",
  "birch_bark", "alder_bark", "willow_bark", "cherry_gum", "moonwort",
  "rock_moss", "crottle", "mountain_avens", "purple_saxifrage", "moss_campion", "snow_gentian", "coal",
]);

// ------------------------------------------------------------------ scarcity

/** Scarcity a table gives outright (meat by the beast; bread and cheese are in every shop). */
export const SCARCITY: Record<string, Scarcity> = {
  jointed_hare: 1, dressed_fowl: 1, mutton: 1, pork: 2, beef: 2, goat_meat: 2, pheasant: 2,
  venison: 3, toad_legs: 3, boar_meat: 3, bear_meat: 4,
  loaf_of_bread: 1, wedge_of_cheese: 1, smoked_eel: 2,
};
/** Plant scores below these are uncommon, scarce, rare (attributes.ts, plantScore). */
export const PLANT_STEPS = [2.2, 1.6, 1.0];
/** Fish scores below these are uncommon, scarce, rare (attributes.ts, fishScore). */
export const FISH_STEPS = [0.6, 0.15, -0.35];
/** A part: by its worth, for it is priced by the danger of the beast that gives it. */
export const PART_STEPS = [5, 20, 60];

// ------------------------------------------------------------------ fish and meat

export const SMALL_FRY = new Set(["minnow", "bleak", "stone_loach", "sprat", "smelt"]);
export const MEAT_TAGS: Record<string, MeatTag[]> = {
  jointed_hare: ["game"], pheasant: ["game", "fowl"], venison: ["game"], bear_meat: ["game"], boar_meat: ["game"],
  toad_legs: ["game"], dressed_fowl: ["farm", "fowl"], mutton: ["farm"], pork: ["farm"], beef: ["farm"], goat_meat: ["farm"],
};
/** Salt waters: their fish are salt-water fish. */
export const SALT: Waters[] = ["sea", "estuary"];
