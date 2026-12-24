// The sewers under Aldermouth: everything the generator (sewers.ts) draws from. Themes, what lives in
// each and how deep, the shapes of a floor, how fast it all grows with depth, the bosses, and what
// quests want kept on a level. Tuned with `npm run sewers`.

import type { BossDef, DepthDef, FixedDef, ShapeDef, SewerTheme, SpaceStyle, SwarmDef } from "../sewers";

/** The permanent name every floor goes by in the journal, and where the way in is. */
export const SEWERS = {
  place: "sewers",
  name: "The Aldermouth sewers",
  /** The grate: the map it is in, and its id there. */
  town: "aldermouth",
  grate: "ald_grate",
  /** The levels people in town remark on, once reached. */
  marks: [10, 25, 50],
} as const;

/** The swarms (src/swarms.ts): creatures that come out of drain holes, or up out of the water, once the
 *  player sets them off. How many a floor has, from the first level with any to the full one; how many come
 *  all at once, and how many of the small kinds (those met three or more together) one after another, `every`
 *  so many seconds; the most of them on a floor (over and above DEPTH.most); and what the player is told. */
export const SWARMS: SwarmDef = {
  from: 3,
  count: { first: 0.8, full: 3.5 },
  together: [2, 4],
  stream: { count: [4, 7], every: [2, 3.5], chance: 0.4 },
  most: 16,
  when: { near: 3, door: 2, water: 2.5, back: 2.5 },
  say: {
    near: ["Something comes out of the drain!", "The drains are not empty!"],
    door: ["The door has woken something!", "Something heard the door!"],
    water: ["Something stirs in the water!", "The water moves!"],
    back: ["Something has come in behind you!", "This way is not empty any more!"],
    stream: ["They keep coming out of the drain!", "More and more of them come out of the wall!"],
  },
};

/** How the numbers grow. */
export const DEPTH: DepthDef = {
  /** The level the growth is measured to, and how much more than it there ever is past it. */
  full: 50,
  beyond: { most: 0.12, over: 15 },
  /** At the full level: HP, damage and XP are multiplied by this (1 at level 1). */
  strength: { hp: 3, damage: 2, xp: 3 },
  /** Packs on a middling floor (area below), at level 1 and at the full level; the share of them
   *  that roam; and the most foes on one floor. */
  packs: { first: 6, full: 13, area: 1700 },
  roaming: { first: 0.15, full: 0.5, reach: 14 },
  groups: { first: 0.75, full: 1.3 },
  most: 42,
  /** Metres about the arrival with no foe in them. */
  clear: 12,
  /** How far the well out is from the arrival, on foot, at the least and at the most. */
  well: [5, 20],
  /** Levels to each tier of treasure (`sewer_<n>`, chests.ts), how many tiers, and chests a level. */
  tiers: { levels: 5, count: 10 },
  chests: [2, 4],
  forage: [3, 8],
  /** Every so many levels a boss. */
  boss: 10,
  /** The chance that a level is a mix of themes, and that a mix has three. */
  mix: 0.25,
  three: 0.35,
};

/** The size of a floor (metres across), how it grows with depth, and how much it varies. */
export const SHAPES: ShapeDef = {
  size: { least: 60, most: 160, first: 72, full: 118, vary: 34 },
  /** A maze is walked at length, so it is kept smaller; a boss needs room for its chamber. */
  mazeMost: 104,
  bossLeast: 92,
  chamber: [20, 26],
  widths: [[2, 5], [3, 5], [4, 2], [6, 1]],
  loops: [[0.1, 1], [0.45, 1]],
  spurs: [3, 8],
};

const DAMP: [string, number][] = [["prp_101", 4], ["prp_102", 2], ["prp_033", 1]];

export const THEMES: Record<string, SewerTheme> = {
  drains: {
    name: "Mossy drains",
    levels: { peak: 2, spread: 11 },
    floor: "flagstones", patches: [["flagstones_mossy", 0.42], ["mud", 0.08]],
    wall: { tall: "prp_271?course=cloth_moss&course_alt=swamp_water", low: "prp_272?course=cloth_moss&course_alt=swamp_water" },
    hole: "prp_277?stone=cloth_moss",
    light: [148, 168, 150],
    water: { channels: 0.8, pools: 0.35, depth: 0.32, foul: true },
    down: "prp_238", doors: 0.3,
    passages: { straight: 3, winding: 2 },
    spaces: { rooms: 4, halls: 2, maze: 1.5, cistern: 0.5, blend: 2 },
    decor: { every: 14, of: [["prp_101", 5], ["prp_102", 1], ["prp_002", 2], ["prp_071", 1]] },
    dressing: { every: 60, of: [{ asset: "prp_023", w: 2 }, { asset: "prp_024", w: 1 }, { asset: "prp_248", w: 2 }, { asset: "prp_221", w: 1 }] },
    forage: DAMP,
    foes: [
      { kind: "giant_rat", levels: [1, 1, 20], group: [2, 4], w: 5 },
      { kind: "rat_swarm", levels: [3, 14, 70], group: [1, 2], w: 4 },
      { kind: "cave_bat", levels: [1, 3, 20], group: [1, 3], w: 1 },
      { kind: "sewer_leech", levels: [2, 8, 70], group: [1, 2], w: 2, wet: true },
      { kind: "mire_toad", levels: [6, 14, 60], group: [1, 3], w: 2 },
      { kind: "gutter_lurker", levels: [12, 34, 120], group: [1, 1], w: 1.5, wet: true },
    ],
  },
  brick: {
    name: "Dry brick vaults",
    levels: { peak: 6, spread: 11 },
    floor: "flagstones_brick", patches: [["dirt", 0.22], ["flagstones", 0.1]],
    wall: { tall: "prp_271", low: "prp_272" },
    hole: "prp_277?stone=brick",
    light: [168, 150, 138],
    down: "prp_243", doors: 0.6,
    passages: { straight: 4, winding: 1 },
    spaces: { rooms: 4, halls: 3, maze: 2, cistern: 0, blend: 2 },
    decor: { every: 18, of: [["prp_002", 4], ["prp_071", 1], ["prp_123", 0.4]] },
    dressing: { every: 48, of: [{ asset: "prp_165", w: 3 }, { asset: "prp_023", w: 2 }, { asset: "prp_024", w: 2 }, { asset: "prp_261", w: 1 }, { asset: "prp_205", w: 1, wall: true }] },
    forage: [["prp_102", 2], ["prp_143", 2]],
    foes: [
      { kind: "cave_spider", levels: [1, 4, 24], group: [2, 5], w: 4 },
      { kind: "giant_rat", levels: [1, 1, 14], group: [2, 3], w: 2 },
      { kind: "giant_centipede", levels: [5, 18, 80], group: [1, 3], w: 4 },
      { kind: "hunting_spider", levels: [3, 12, 44], group: [1, 3], w: 3 },
      { kind: "pale_spider", levels: [10, 30, 120], group: [3, 5], w: 3 },
      { kind: "spider", levels: [12, 28, 90], group: [1, 3], w: 2 },
    ],
  },
  fungus: {
    name: "Fungus galleries",
    levels: { peak: 14, spread: 10 },
    floor: "forest_floor", patches: [["mud", 0.2], ["cave_floor", 0.25]],
    wall: { tall: "prp_275", low: "prp_276" },
    hole: "prp_277?stone=mountain_rock",
    light: [104, 124, 138],
    water: { channels: 0.1, pools: 0.3, depth: 0.25, foul: true },
    down: "prp_243", doors: 0, rough: 0.4,
    passages: { straight: 1, winding: 5 },
    spaces: { rooms: 3, halls: 3, maze: 1, cistern: 0.5, blend: 2 },
    decor: { every: 7, of: [["prp_102", 5, 1], ["prp_128", 1], ["prp_101", 3], ["prp_033", 2]] },
    dressing: { every: 55, of: [{ asset: "prp_062", w: 2 }, { asset: "prp_248", w: 2 }, { asset: "prp_060", w: 1 }] },
    glow: { rgb: [90, 220, 190], reach: 3.4 },
    forage: [["prp_102", 5], ["prp_174", 3], ["prp_173", 1]],
    foes: [
      { kind: "spore_cap", levels: [4, 16, 120], group: [1, 3], w: 5 },
      { kind: "giant_beetle", levels: [7, 22, 120], group: [1, 2], w: 3 },
      { kind: "cave_bat", levels: [1, 8, 60], group: [2, 4], w: 2 },
      { kind: "slime", levels: [6, 18, 70], group: [1, 2], w: 1 },
      { kind: "cave_spider", levels: [1, 3, 16], group: [2, 4], w: 1.5 },
    ],
  },
  cisterns: {
    name: "Flooded cisterns",
    levels: { peak: 22, spread: 10 },
    floor: "flagstones_slate", patches: [["flagstones_mossy", 0.2]],
    wall: { tall: "prp_273?course=slate_stone&wall=slate&course_alt=slate", low: "prp_274?course=slate_stone&wall=slate&course_alt=slate" },
    hole: "prp_277?stone=slate_stone",
    light: [118, 138, 168],
    water: { channels: 0.4, pools: 0.7, depth: 0.42 },
    down: "prp_241", doors: 0.15,
    passages: { straight: 4, winding: 1 },
    spaces: { rooms: 1, halls: 3, maze: 0.5, cistern: 6, blend: 1.5 },
    decor: { every: 22, of: [["prp_101", 3], ["prp_002", 2]] },
    dressing: { every: 80, of: [{ asset: "prp_023", w: 2 }, { asset: "prp_248", w: 2 }, { asset: "prp_024", w: 1 }] },
    forage: DAMP,
    foes: [
      { kind: "sewer_leech", levels: [2, 14, 80], group: [1, 3], w: 3, wet: true },
      { kind: "cave_crayfish", levels: [7, 24, 120], group: [1, 2], w: 4, wet: true },
      { kind: "gutter_lurker", levels: [10, 28, 120], group: [1, 1], w: 3, wet: true },
      { kind: "giant_rat", levels: [1, 1, 16], group: [2, 5], w: 2 },
      { kind: "rat_swarm", levels: [3, 16, 60], group: [1, 2], w: 1.5 },
      { kind: "mire_toad", levels: [5, 20, 90], group: [1, 3], w: 2 },
    ],
  },
  dyers: {
    name: "Dyers' and tanners' drains",
    levels: { peak: 17, spread: 10 },
    floor: "flagstones", patches: [["flagstones_dyed", 0.34], ["mud", 0.1]],
    wall: { tall: "prp_271?course=slate_alt&course_alt=cloth_plum", low: "prp_272?course=slate_alt&course_alt=cloth_plum" },
    hole: "prp_277?stone=slate_alt",
    light: [160, 138, 158],
    water: { channels: 0.9, pools: 0.6, depth: 0.32, dye: "cloth_plum" },
    down: "prp_238", doors: 0.4,
    passages: { straight: 3, winding: 2 },
    spaces: { rooms: 4, halls: 3, maze: 1, cistern: 0.5, blend: 2 },
    decor: { every: 24, of: [["prp_002", 2], ["prp_071", 1]] },
    dressing: { every: 34, of: [{ asset: "prp_222?water=cloth_madder", w: 2 }, { asset: "prp_222?water=cloth_woad", w: 2 }, { asset: "prp_222?water=cloth_weld", w: 1 }, { asset: "prp_227", w: 1 }, { asset: "prp_023", w: 2 }, { asset: "prp_206", w: 1, wall: true }] },
    forage: [["prp_102", 2], ["prp_143", 2]],
    foes: [
      { kind: "slime", levels: [4, 18, 120], group: [1, 3], w: 5 },
      { kind: "plague_rat", levels: [5, 20, 120], group: [3, 5], w: 4 },
      { kind: "giant_rat", levels: [1, 2, 14], group: [3, 5], w: 3 },
      { kind: "rat_swarm", levels: [3, 16, 60], group: [1, 2], w: 1 },
      { kind: "brigand", levels: [10, 24, 80], group: [1, 2], w: 1 },
    ],
  },
  burrows: {
    name: "Broken burrows",
    levels: { peak: 28, spread: 10 },
    floor: "dirt", patches: [["cave_floor", 0.25], ["flagstones_brick", 0.2]],
    wall: { tall: "prp_275?wall=root_earth", low: "prp_276?wall=root_earth" },
    hole: "prp_277?stone=root_earth",
    light: [142, 128, 112],
    down: "prp_243", doors: 0, rough: 0.55,
    passages: { straight: 1, winding: 6 },
    spaces: { rooms: 4, halls: 2, maze: 1.5, cistern: 0, blend: 2 },
    decor: { every: 12, of: [["prp_002", 4], ["prp_071", 2], ["prp_070", 1], ["prp_123", 0.4]] },
    dressing: { every: 44, of: [{ asset: "prp_261", w: 3 }, { asset: "prp_061", w: 2 }, { asset: "prp_003", w: 2 }, { asset: "prp_165", w: 1 }] },
    forage: [["prp_102", 3], ["prp_174", 2], ["prp_173", 1]],
    foes: [
      { kind: "giant_centipede", levels: [5, 24, 120], group: [1, 3], w: 4 },
      { kind: "giant_beetle", levels: [7, 28, 120], group: [1, 2], w: 3 },
      { kind: "cave_bat", levels: [1, 10, 70], group: [2, 4], w: 2 },
      { kind: "cave_spider", levels: [1, 4, 24], group: [3, 6], w: 2 },
      { kind: "pale_spider", levels: [10, 32, 120], group: [3, 5], w: 1.5 },
      { kind: "spider", levels: [8, 24, 90], group: [1, 3], w: 1.5 },
      { kind: "brood_mother", levels: [18, 38, 120], group: [1, 1], w: 1.4 },
    ],
  },
  warrens: {
    name: "The Warrens",
    levels: { peak: 37, spread: 10 },
    floor: "dirt", patches: [["flagstones", 0.3], ["mud", 0.08]],
    wall: { tall: "prp_273", low: "prp_274" },
    hole: "prp_277?stone=rubble",
    light: [140, 122, 108],
    down: "prp_240", doors: 0.7,
    passages: { straight: 2, winding: 3 },
    spaces: { rooms: 6, halls: 2, maze: 1, cistern: 0, blend: 2 },
    decor: { every: 20, of: [["prp_071", 3], ["prp_002", 2], ["prp_209", 0.6], ["prp_123", 0.5]] },
    dressing: { every: 26, of: [{ asset: "prp_217", w: 4, glow: true }, { asset: "prp_024", w: 3 }, { asset: "prp_023", w: 3 }, { asset: "prp_221", w: 2 }, { asset: "prp_186", w: 1 }, { asset: "prp_155", w: 1, wall: true, back: [0, 90] }, { asset: "prp_195", w: 1, wall: true }, { asset: "prp_230", w: 1, wall: true }] },
    glow: { rgb: [255, 170, 90], reach: 5.5, up: 1.35, flicker: true },
    forage: [["prp_102", 2]],
    foes: [
      { kind: "goblin", levels: [1, 14, 50], group: [2, 4], w: 3 },
      { kind: "goblin_archer", levels: [6, 24, 90], group: [1, 2], w: 2, with: "goblin_swordsman" },
      { kind: "goblin_swordsman", levels: [8, 28, 90], group: [2, 3], w: 3 },
      { kind: "goblin_shaman", levels: [14, 32, 90], group: [1, 1], w: 1.4, with: "goblin_swordsman" },
      { kind: "goblin_chief", levels: [20, 40, 120], group: [1, 1], w: 1.2, with: "goblin_swordsman" },
      { kind: "brigand", levels: [10, 34, 90], group: [2, 3], w: 1.4 },
      { kind: "brigand_crossbow", levels: [14, 36, 90], group: [1, 2], w: 1, with: "brigand" },
      { kind: "hobgoblin", levels: [22, 44, 120], group: [1, 2], w: 1.5 },
    ],
  },
  works: {
    name: "The Old Works",
    levels: { peak: 50, spread: 11 },
    floor: "flagstones_dwarf", patches: [["flagstones_slate", 0.25]],
    wall: { tall: "prp_273?course=dwarf_stone&wall=dressed_stone&course_alt=dressed_stone", low: "prp_274?course=dwarf_stone&wall=dressed_stone&course_alt=dressed_stone" },
    hole: "prp_277?stone=dwarf_stone",
    light: [122, 130, 152],
    water: { channels: 0.25, pools: 0.1, depth: 0.3 },
    down: "prp_241", doors: 0.35,
    passages: { straight: 6, winding: 0.5 },
    spaces: { rooms: 2, halls: 6, maze: 1, cistern: 1.5, blend: 2 },
    decor: { every: 34, of: [["prp_002", 3], ["prp_123", 0.3]] },
    dressing: { every: 60, of: [{ asset: "prp_120", w: 4 }, { asset: "prp_121", w: 3 }, { asset: "prp_228", w: 1 }, { asset: "prp_175", w: 0.6 }] },
    glow: { rgb: [120, 170, 255], reach: 4 },
    forage: [["prp_143", 2], ["prp_102", 1]],
    foes: [
      { kind: "giant_scorpion", levels: [12, 34, 90], group: [1, 2], w: 3 },
      { kind: "stone_golem", levels: [24, 50, 150], group: [1, 1], w: 3 },
      { kind: "troll", levels: [18, 42, 120], group: [1, 1], w: 2 },
      { kind: "cave_bat", levels: [1, 10, 90], group: [2, 5], w: 1 },
      { kind: "hobgoblin", levels: [20, 44, 120], group: [1, 2], w: 1 },
    ],
  },
};

/** What each way of filling a floor with spaces is called. */
export const SPACES: Record<SpaceStyle, string> = {
  rooms: "small rooms", halls: "great halls", maze: "a maze", cistern: "a great cistern", blend: "a blend",
};

/** The first five in order; below them they come round again in any order. */
export const BOSSES: BossDef[] = [
  { kind: "rat_king", theme: "drains", with: [["giant_rat", 3], ["rat_swarm", 2]] },
  { kind: "centipede_queen", theme: "brick", with: [["giant_centipede", 4]] },
  { kind: "drowned_lurker", theme: "cisterns", with: [["sewer_leech", 3], ["cave_crayfish", 2]], pool: true },
  { kind: "goblin_king", theme: "warrens", with: [["goblin_swordsman", 3], ["goblin_archer", 2], ["goblin_shaman", 1]] },
  { kind: "warden_golem", theme: "works", with: [["stone_golem", 1]] },
];

/** Things kept on a level in every run, for quests. */
export const FIXED: FixedDef[] = [
  { level: 5, quest: "margerys_ring", step: "find", item: "margerys_ring", in: "chest" },
  { level: 30, quest: "old_works", step: "inscription", item: "old_works_rubbing", in: "stone", sign: "Rows of small square letters, cut deep, older than the city. You cannot read them." },
  { level: 50, quest: "old_works", step: "seal", item: "wardens_seal", in: "chest" },
];

/** The floor's own pieces. */
export const PIECES = {
  /** The well, seen from below: rungs up a shaft, with the day at the top. */
  well: "prp_245",
  wellGlow: { rgb: [215, 230, 255] as [number, number, number], reach: 5, up: 1.4 },
  chest: "prp_262",
  bossChest: "prp_020",
  door: "prp_246",
  stone: "prp_031",
};
