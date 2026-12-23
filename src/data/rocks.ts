// The kinds of rock a pickaxe works: how each looks, what it gives, and where each is common. A
// boulder on a map (ROCK_SITE) is a place for a rock; which kind stands there is worked out in
// rocks.ts, and changes when the ground slides. What a strike gives is worked out in work.ts.

import type { Mineral } from "./minerals";

/** The landscape prop the maps place, which the game turns into a rock of some kind. */
export const ROCK_SITE = "prp_003";

/** The three drawings, and the states each has. */
export const ROCK_SHAPES = { plain: "prp_264", streaked: "prp_265", studded: "prp_266" };
export const ROCK_STATES = { fresh: "fresh", mined: "mined" };

/** How often each mineral turns up where nothing shows in the rock. */
export const RARITY: Record<Mineral, number> = {
  copper: 100, iron: 70, silver: 30, onyx: 22, jasper: 18, amethyst: 13, gold: 12, opal: 9, beryl: 6.5,
  sapphire: 4.5, emerald: 3, ruby: 2, mithril: 1.5, diamond: 1,
};

export interface RockDef {
  name: string;
  shape: keyof typeof ROCK_SHAPES;
  /** The shape's roles and the palette material each is painted (landscape.ts, assetOf). */
  paint: Record<string, string>;
  /** Added to the chance that a strike gives anything. */
  rich: number;
  /** The share of its finds that are its own minerals; the rest come by RARITY. */
  main: Partial<Record<Mineral, number>>;
  /** How often a patch of ground is of this kind. */
  common: number;
}

const both = (m: string) => ({ vein: m, vein_b: m });
const all = (m: string) => ({ crystal: m, crystal_b: m, crystal_c: m });

export const ROCKS: Record<string, RockDef> = {
  // Nothing showing: a little of anything.
  fieldstone: { name: "Fieldstone", shape: "plain", paint: {}, rich: 0, main: {}, common: 30 },
  dark_slate: { name: "Dark Slate", shape: "plain", paint: { stone: "rock_slate", scar: "slate_stone" }, rich: 0, main: {}, common: 14 },
  sandstone: { name: "Sandstone", shape: "plain", paint: { stone: "rock_sand", scar: "rock_quartz" }, rich: 0, main: { copper: 0.15, jasper: 0.1 }, common: 14 },
  // Streaked: ores, and the banded stones.
  greenstone: { name: "Greenstone", shape: "streaked", paint: both("ore_copper"), rich: 0.15, main: { copper: 0.6 }, common: 12 },
  rust_rock: { name: "Rust Rock", shape: "streaked", paint: both("ore_iron"), rich: 0.15, main: { iron: 0.65 }, common: 11 },
  ironspar: { name: "Ironspar", shape: "streaked", paint: { stone: "rock_dark", scar: "stone", vein: "ore_iron", vein_b: "ore_copper" }, rich: 0.15, main: { iron: 0.35, copper: 0.35 }, common: 7 },
  silver_veined: { name: "Silver-Veined Rock", shape: "streaked", paint: { stone: "rock_slate", scar: "slate_stone", ...both("ore_silver") }, rich: 0.12, main: { silver: 0.55 }, common: 5 },
  gold_quartz: { name: "Gold Quartz", shape: "streaked", paint: { stone: "rock_quartz", scar: "rock_marble", ...both("ore_gold") }, rich: 0.1, main: { gold: 0.45 }, common: 2.5 },
  electrum: { name: "Electrum Rock", shape: "streaked", paint: { stone: "rock_brown", scar: "rock_sand", vein: "ore_gold", vein_b: "ore_silver" }, rich: 0.1, main: { silver: 0.35, gold: 0.25 }, common: 2 },
  moonvein: { name: "Moonvein", shape: "streaked", paint: { stone: "rock_dark", scar: "stone", ...both("ore_mithril") }, rich: 0.08, main: { silver: 0.3, mithril: 0.2 }, common: 0.8 },
  banded_onyx: { name: "Banded Onyx", shape: "streaked", paint: { stone: "gem_onyx", scar: "rock_slate", ...both("gem_onyx_white") }, rich: 0.12, main: { onyx: 0.6 }, common: 4 },
  red_jasper: { name: "Red Jasper Rock", shape: "streaked", paint: { stone: "rock_sand", scar: "rock_quartz", ...both("gem_jasper") }, rich: 0.12, main: { jasper: 0.6 }, common: 4 },
  // Studded: gems.
  amethyst_rock: { name: "Amethyst Rock", shape: "studded", paint: all("gem_amethyst"), rich: 0.1, main: { amethyst: 0.55 }, common: 3 },
  opal_rock: { name: "Opal Rock", shape: "studded", paint: { stone: "rock_brown", scar: "rock_sand", ...all("gem_opal") }, rich: 0.1, main: { opal: 0.5 }, common: 2 },
  beryl_rock: { name: "Beryl Rock", shape: "studded", paint: { stone: "rock_pink", scar: "rock_quartz", ...all("gem_beryl"), crystal_c: "gem_amethyst" }, rich: 0.08, main: { beryl: 0.45, amethyst: 0.15 }, common: 1.6 },
  blue_schist: { name: "Blue Schist", shape: "studded", paint: { stone: "rock_pale", ...all("gem_sapphire") }, rich: 0.06, main: { sapphire: 0.4 }, common: 1.2 },
  green_schist: { name: "Green Schist", shape: "studded", paint: { stone: "rock_green", scar: "rock_pale", ...all("gem_emerald"), crystal_c: "gem_beryl" }, rich: 0.06, main: { emerald: 0.35, beryl: 0.15 }, common: 0.9 },
  ruby_marble: { name: "Ruby Marble", shape: "studded", paint: { stone: "rock_marble", ...all("gem_ruby") }, rich: 0.05, main: { ruby: 0.35 }, common: 0.7 },
  blue_ground: { name: "Blue Ground", shape: "studded", paint: { stone: "rock_blue", scar: "rock_pale", ...all("gem_diamond") }, rich: 0.04, main: { diamond: 0.25 }, common: 0.5 },
  kings_stone: { name: "King's Stone", shape: "studded", paint: { stone: "rock_dark", scar: "stone" }, rich: 0.05, main: { gold: 0.2, sapphire: 0.15, emerald: 0.15, ruby: 0.15, diamond: 0.08 }, common: 0.3 },
};

// ------------------------------------------------------------------ where each is found

/** A stretch of country: how much oftener (or less) each kind of rock is found there than its
 *  `common`. The kinds not named are found `other` times as often. */
export interface GroundDef {
  name: string;
  maps: string[];
  /** Kinds commoner or rarer here. */
  of: Partial<Record<string, number>>;
  other: number;
  /** How often plain rock is found, against elsewhere (1). */
  plain?: number;
}

export const GROUND: GroundDef[] = [
  {
    name: "The Greyfells", maps: ["greyfells", "greyfells_east", "greyfells_coast", "int_cave", "int_greyfells_west", "int_greyfells_east_1", "int_greyfells_east_2"],
    of: { greenstone: 2.2, rust_rock: 2.2, ironspar: 2, gold_quartz: 0.4, ruby_marble: 0.3, blue_ground: 0.3, kings_stone: 0.2, moonvein: 0.2 }, other: 0.8,
  },
  {
    name: "The Greyspine", maps: ["greyspine", "greyspine_north", "int_greyspine_cave"],
    of: { greenstone: 0.8, rust_rock: 0.9, silver_veined: 2.5, amethyst_rock: 2.5, blue_schist: 2.5, electrum: 1.5, moonvein: 1 }, other: 1,
  },
  {
    name: "The Crowns", maps: ["crowns", "crowns_east", "int_crowns_cave_1", "int_crowns_cave_2"],
    of: { greenstone: 0.6, rust_rock: 0.6, gold_quartz: 3, electrum: 2, ruby_marble: 3, kings_stone: 4, blue_ground: 1.5, green_schist: 2 }, other: 1,
  },
  { name: "The Old Mine, first level", maps: ["int_old_mine_1"], plain: 0.8, of: { silver_veined: 3, moonvein: 2 }, other: 1 },
  { name: "The Old Mine, second level", maps: ["int_old_mine_2"], plain: 0.6, of: { silver_veined: 5, electrum: 2, moonvein: 6 }, other: 1 },
  { name: "The Old Mine, third level", maps: ["int_old_mine_3"], plain: 0.45, of: { silver_veined: 7, electrum: 4, gold_quartz: 2, moonvein: 12 }, other: 1.2 },
  { name: "The Old Mine, lowest level", maps: ["int_old_mine_4"], plain: 0.25, of: { greenstone: 0.6, rust_rock: 0.6, silver_veined: 8, electrum: 6, gold_quartz: 3, moonvein: 28, kings_stone: 6 }, other: 1.5 },
  { name: "The dwarf workings", maps: ["int_dragon_deeps_1", "int_dragon_deeps_2", "int_dragon_deeps_3"], plain: 0.25, of: { greenstone: 0.6, rust_rock: 0.6, silver_veined: 6, electrum: 6, moonvein: 32, kings_stone: 10 }, other: 1.5 },
  { name: "The foothills", maps: ["grey_lake", "rushmere_fen_west", "aldermouth_fields_east", "vale_01"], of: { greenstone: 0.8, rust_rock: 0.8 }, other: 0.35 },
];
/** Everywhere else: field stones, and little in them. */
export const LOWLAND: GroundDef = { name: "The lowlands", maps: [], of: { greenstone: 0.3, rust_rock: 0.3 }, other: 0.12 };

/** The ground is in patches about this many metres across. */
export const PATCH = 32;
/** What the rocks of a patch are: the patch's own kind, any plain kind, or (the rest) any kind. */
export const MIX = { own: 0.5, plain: 0.35 };

/** Each evening at `hour` every patch has this `chance` of a landslide, which leaves new rocks in the
 *  places of the old ones: once in fourteen days, taking one with another. `back`: the most nights
 *  looked back for the last. */
export const SLIDES = { hour: 20, chance: 1 / 14, back: 120 };

/** A vein: some patches have one, a wandering line `width` metres to each side in which `share` of
 *  the rocks are of a second, better kind (each kind's odds to the power `lean`, plain rock left out). */
export const VEIN = { chance: 1 / 3, width: 3.5, wander: 5, turn: 14, share: 0.85, lean: 0.6 };

/** How rich a patch is: how often, what it adds to the chance of a find, and how much it gives. */
export const RICHNESS = [
  { name: "poor", odds: 50, find: 0, more: 0 },
  { name: "fair", odds: 35, find: 0.06, more: 0.25 },
  { name: "rich", odds: 15, find: 0.18, more: 0.9 },
];

// ------------------------------------------------------------------ what a strike gives

export const MINING = {
  /** Strikes in a rock, fewest and most. */
  strikes: [2, 5] as [number, number],
  /** Seconds a strike takes at level 1 (less with practice: PACE in data/skills.ts). */
  secs: 6,
  /** The chance a strike finds anything: at level 0, for each level, and at most. */
  find: { base: 0.2, per: 0.014, most: 0.92 },
  /** Practice leans the finds that aren't the rock's own to the rarer: a mineral's odds are multiplied
   *  by (RARITY's commonest / its own) to the power `per` × (level − `from`), so a beginner finds fewer
   *  of the rare ones than RARITY says. */
  lean: { per: 0.01, from: 20 },
  /** Units of ore a find gives: the fewest, and the most at level 50 (more yet on rich ground). */
  amount: { copper: [1, 5], iron: [1, 5], silver: [1, 4], gold: [4, 40], mithril: [3, 30] } as Record<string, [number, number]>,
  /** Bigger gems with practice: each size's odds are multiplied by 1 + level / this, once for every
   *  size above the smallest. */
  gems: 35,
  /** Practice: a strike that finds nothing, a find, and more for each halving of its odds (RARITY). */
  practice: { none: 2, find: 3, rare: 1.4 },
};
