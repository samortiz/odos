// Every creature, animal and townsperson: its sheet (SHEETS) and its gameplay tuning (DEFS): HP,
// reach, arc, damage, hit frame, speeds, AI radii, tricks, loot, carcass. Animation data
// (frames, fps, state machine) comes from the sprite sheet JSON; everything here is design. The
// fields are CharacterDef's (defs.ts).

import type { Activity, AnimalDef, AttackDef, CharacterDef, DenHabitat, HuntDef, SheetKey } from "../defs";

export const SHEETS = {
  explorer: "chr_001_explorer",
  goblin: "chr_002_goblin",
  goblin_swordsman: "chr_034_goblin_swordsman",
  goblin_archer: "chr_035_goblin_archer",
  goblin_chief: "chr_036_goblin_chief",
  wolf: "chr_003_gray_wolf",
  wolf_chief: "chr_037_wolf_chief",
  spider: "chr_004_giant_spider",
  giant_rat: "chr_044_giant_rat",
  brigand: "chr_052_brigand",
  brigand_crossbow: "chr_053_brigand_crossbowman",
  hobgoblin: "chr_054_hobgoblin",
  giant_scorpion: "chr_046_giant_scorpion",
  brown_bear: "chr_042_brown_bear",
  ogre: "chr_049_ogre",
  stone_golem: "chr_058_stone_golem",
  cougar: "chr_041_cougar",
  wild_boar: "chr_043_wild_boar",
  troll: "chr_048_troll",
  ettin: "chr_079_ettin",
  ettin_elder: "chr_079_ettin",  // the same sheet, in its "elder" colours (DEFS.variant)
  goblin_shaman: "chr_055_goblin_shaman",
  mire_toad: "chr_047_mire_toad",
  adder: "chr_040_adder",
  wisp: "chr_056_wisp",
  cave_bat: "chr_045_cave_bat",
  wyvern: "chr_059_wyvern",
  dragon: "chr_050_dragon",
  cave_spider: "chr_038_cave_spider",
  hunting_spider: "chr_069_hunting_spider",
  brood_mother: "chr_039_brood_mother",
  brown_hare: "chr_005_brown_hare",
  red_fox: "chr_006_red_fox",
  farm_dog: "chr_007_farm_dog",
  draft_horse: "chr_008_draft_horse",
  hen: "chr_009_hen",
  pig: "chr_010_pig",
  seagull: "chr_011_seagull",
  skylark: "chr_012_skylark",
  badger: "chr_013_badger",
  skunk: "chr_014_skunk",
  goat: "chr_015_goat",
  sheep: "chr_016_sheep",
  milk_cow: "chr_017_milk_cow",
  barn_cat: "chr_018_barn_cat",
  donkey: "chr_019_donkey",
  duck: "chr_020_duck",
  red_deer_hind: "chr_021_red_deer_hind",
  river_otter: "chr_024_river_otter",
  pheasant: "chr_060_pheasant",
  heron: "chr_061_grey_heron",
  giant_leech: "chr_063_giant_leech",
  bog_lurker: "chr_064_bog_lurker",
  kraken: "chr_080_kraken",
  riding_horse: "chr_025_riding_horse",
  red_deer_stag: "chr_026_red_deer_stag",
  farmer: "chr_027_farmer",
  goodwife: "chr_028_goodwife",
  blacksmith: "chr_029_blacksmith",
  village_elder: "chr_030_village_elder",
  village_maid: "chr_031_village_maid",
  village_child: "chr_032_village_child",
  labourer: "chr_065_labourer",
  townsman: "chr_066_townsman",
  market_woman: "chr_067_market_woman",
  lad: "chr_068_lad",
  // Four of the townsfolk, with the party's animations and what they hold as gear layers: drawn from these
  // only while they work for the player's company (ARMED in company.ts).
  labourer_armed: "chr_075_labourer_armed",
  farmer_armed: "chr_076_farmer_armed",
  lad_armed: "chr_077_lad_armed",
  village_maid_armed: "chr_078_village_maid_armed",
  // People who can join the player's party (party.ts), in their own colours and whatever gear
  // they wear: the explorer's own sheet, and others with the same animations and gear layers.
  adventurer: "chr_001_explorer",
  adventurer_woman: "chr_070_adventurer_woman",
  adventurer_youth: "chr_071_adventurer_youth",
  adventurer_elder: "chr_072_adventurer_elder",
  adventurer_big: "chr_073_adventurer_big",
  adventurer_matron: "chr_074_adventurer_matron",
} as const;

/** The den props (sprite_generator prp_ ids): what ground each belongs to, and how many may lie
 *  up in it at once (a rock den is a one-beast hole; earths in a bank are shared). */
export const DENS: Record<string, { habitat: DenHabitat; room: number }> = {
  prp_118: { habitat: "forest", room: 2 },
  prp_119: { habitat: "grass", room: 3 },
  prp_164: { habitat: "rock", room: 1 },
};

/** For animals that never fight: an attack that is never used. */
const NO_ATTACK: AttackDef = { state: "attack", hitFrame: 0, range: 0, arc: 0, damage: [0, 0], cooldown: 0, knockback: 0 };

/** An animal's definition, from the few numbers that differ between them. */
function animal(
  name: string,
  sheet: SheetKey,
  o: {
    hp: number;
    radius: number;
    pick: [number, number];
    temperament: AnimalDef["temperament"];
    flee?: number;
    wander?: number;
    acts?: string[];
    flies?: boolean;
    swims?: boolean;
    floatDepth?: number;
    kept?: boolean;
    /** Playback multipliers; run is raised so wild animals can outrun the player. */
    speed?: Record<string, number>;
    attack?: AttackDef;
    xp?: number;
    carcass?: CharacterDef["carcass"];
    active?: Activity;
    hunts?: HuntDef;
  },
): CharacterDef {
  return {
    name,
    sheet,
    maxHp: o.hp,
    radius: o.radius,
    animSpeed: { walk: 1.0, ...(o.speed ?? {}) },
    attack: o.attack ?? NO_ATTACK,
    pickBox: o.pick,
    aggroRadius: 0,
    leashRadius: 12,
    runWhenChasing: true,
    xp: o.xp ?? 1,
    carcass: o.carcass,
    active: o.active,
    hunts: o.hunts,
    animal: {
      temperament: o.temperament,
      fleeRadius: o.flee ?? 6,
      wander: o.wander ?? 4,
      acts: o.acts ?? [],
      flies: o.flies ?? false,
      swims: o.swims ?? false,
      floatDepth: o.floatDepth ?? 0,
      kept: o.kept ?? false,
    },
  };
}

/** A townsperson (the villager sheets): calm like farm stock, so they go about their
 *  business, now and then stopping to chat or kneel to some work, and run off when hurt. */
function villager(name: string, sheet: SheetKey, o: { child?: boolean; acts?: string[] } = {}): CharacterDef {
  return animal(name, sheet, {
    hp: o.child ? 10 : 20,
    radius: o.child ? 0.22 : 0.3,
    pick: o.child ? [16, 50] : [20, 70],
    temperament: "calm",
    acts: o.acts ?? ["talk", "work"],
    wander: 5,
    // The library walk is slow (0.76 m/s): stroll at about 1.2 m/s, flee at about 3.8.
    speed: { walk: 1.6, run: 1.1 },
    xp: 0,
  });
}

const bite = (damage: [number, number], hitFrame = 5): AttackDef => ({
  state: "attack", hitFrame, range: 0.6, arc: 90, damage, cooldown: 1.4, knockback: 1,
});
const butt = (damage: [number, number], knockback: number): AttackDef => ({
  state: "attack", hitFrame: 5, range: 0.7, arc: 100, damage, cooldown: 1.6, knockback,
});

/** Someone who can join the party, on one of the sheets with the explorer's gear layers. */
function companion(name: string, sheet: SheetKey): CharacterDef {
  return {
    ...animal(name, sheet, { hp: 100, radius: 0.3, pick: [20, 70], temperament: "calm", wander: 1.5, xp: 0 }),
    animSpeed: { walk: 2.0, walk_armed: 2.0, run: 1.4, run_armed: 1.3, crouch_walk: 1.5, draw: 1.6, sheathe: 1.6,
      swing: 1.9, chop: 1.7, stab: 1.5, staff_swing: 1.8, greatsword_swing: 1.5, shoot: 1.1, punch: 1.6 },
    attack: { state: "swing", hitFrame: 5, range: 0.9, arc: 140, damage: [9, 15], cooldown: 0.35, knockback: 2.5 },
  };
}

/** An ettin, young or old: a two-headed giant that throws from afar, runs its foe down, and
 *  stamps when it is crowded. */
function ettin(sheet: SheetKey, o: { name: string; hp: number; xp: number; smash: [number, number]; rock: [number, number]; loot: CharacterDef["loot"] }): CharacterDef {
  return {
    name: o.name,
    great: true,
    sheet,
    variant: "base",
    maxHp: o.hp,
    radius: 0.55,
    animSpeed: { walk: 1.2, run: 0.75, attack: 0.85, throw: 0.95, stomp: 1.0 },
    // Both fists together.
    attack: { state: "attack", hitFrame: 6, range: 1.2, arc: 120, damage: o.smash, cooldown: 2.0, knockback: 5, kind: "crush", heavy: true,
      inflicts: { ailment: "stun", chance: 0.4, seconds: 1 } },
    // A rock at anyone out of reach, near or far, and often.
    alt: { state: "throw", hitFrame: 7, range: 16, arc: 60, damage: o.rock, cooldown: 0.8, knockback: 3, kind: "crush",
      shot: { speed: 11, range: 18 }, missile: "boulder", every: [3, 5], when: "far" },
    alts: [
      { state: "stomp", hitFrame: 4, range: 2.5, arc: 360, damage: [8, 12], cooldown: 1.0, knockback: 5, kind: "crush",
        inflicts: { ailment: "stun", chance: 1, seconds: 0.8 }, every: [6, 9], when: "crowded" },
    ],
    resist: { crush: 0.7, magic: 1.5 },
    pickBox: [44, 150],
    aggroRadius: 11,
    leashRadius: 24,
    runWhenChasing: true,
    mends: 0.012,
    xp: o.xp,
    loot: o.loot,
  };
}

export const DEFS: Record<SheetKey, CharacterDef> = {
  explorer: {
    name: "Explorer",
    sheet: "explorer",
    maxHp: 100,
    radius: 0.3,
    animSpeed: {
      walk: 2.0, walk_armed: 2.0, run: 1.4, run_armed: 1.3, crouch_walk: 1.5, draw: 1.6, sheathe: 1.6,
      swing: 1.9, chop: 1.7, stab: 1.5, staff_swing: 1.8, greatsword_swing: 1.5, shoot: 1.1, punch: 1.6,
    },
    attack: { state: "swing", hitFrame: 5, range: 0.9, arc: 140, damage: [9, 15], cooldown: 0, knockback: 2.5 },
    pickBox: [20, 70],
    aggroRadius: 0,
    leashRadius: 0,
    runWhenChasing: true,
    xp: 0,
  },
  goblin: {
    name: "Goblin",
    sheet: "goblin",
    maxHp: 30,
    radius: 0.3,
    animSpeed: { walk: 2.8, run: 1.5, attack: 1.1 },
    attack: { state: "attack", hitFrame: 7, range: 0.7, arc: 110, damage: [5, 9], cooldown: 0.9, knockback: 1.5 },
    pickBox: [20, 62],
    aggroRadius: 6,
    leashRadius: 14,
    runWhenChasing: true,
    xp: 10,
    loot: {
      coins: [3, 14],
      items: [["goblin_ear", 0.6], ["loaf_of_bread", 0.12], ["rusty_falchion", 0.06], ["bone_charm", 0.05], ["leather_gloves", 0.05], ["wooden_buckler", 0.04], ["kettle_hat", 0.02], ["leather_bracers", 0.04], ["leather_coif", 0.04], ["madder_hose", 0.04], ["pale_turnshoes", 0.04], ["belt_knife", 0.04], ["copper_band", 0.03]],
    },
  },
  goblin_swordsman: {
    name: "Goblin Swordsman",
    sheet: "goblin_swordsman",
    kin: "goblin",
    maxHp: 38,
    radius: 0.3,
    animSpeed: { walk: 2.8, run: 1.5, attack: 1.25 },
    // Quicker and surer than a club, and the shield takes some of the sting out of a blow.
    attack: { state: "attack", hitFrame: 6, range: 0.75, arc: 120, damage: [6, 10], cooldown: 0.8, knockback: 1.2, kind: "cut", inflicts: { ailment: "bleed", chance: 0.15, seconds: 4, power: 1 } },
    pickBox: [22, 62],
    aggroRadius: 6,
    leashRadius: 14,
    runWhenChasing: true,
    xp: 14,
    loot: {
      coins: [4, 18],
      items: [["goblin_ear", 0.6], ["rusty_falchion", 0.18], ["wooden_buckler", 0.1], ["leather_helm", 0.05], ["leather_bracers", 0.06], ["loaf_of_bread", 0.1], ["bone_charm", 0.04], ["iron_falchion", 0.05], ["serrated_dirk", 0.03]],
    },
  },
  goblin_archer: {
    name: "Goblin Archer",
    sheet: "goblin_archer",
    kin: "goblin",
    maxHp: 22,
    radius: 0.28,
    animSpeed: { walk: 2.8, run: 1.4, attack: 1.0, run_attack: 1.4 },
    // Shoots from up to about ten metres; crow-fletched arrows, slower than a hunting bow's.
    attack: { state: "attack", hitFrame: 7, range: 0.5, arc: 60, damage: [4, 8], cooldown: 1.6, knockback: 0.6, shot: { speed: 16, range: 11 } },
    pickBox: [20, 62],
    aggroRadius: 9,
    leashRadius: 16,
    runWhenChasing: true,
    xp: 12,
    loot: {
      coins: [2, 12],
      items: [["goblin_ear", 0.6], ["hunting_bow", 0.04], ["yew_stave", 0.08], ["leather_bracers", 0.06], ["leather_coif", 0.05], ["dried_meat", 0.12], ["short_bow", 0.06], ["poachers_bow", 0.02], ["archers_bracer", 0.04]],
    },
  },
  goblin_chief: {
    name: "Goblin Chief",
    great: true,
    sheet: "goblin_chief",
    kin: "goblin",
    leader: true,
    maxHp: 110,
    radius: 0.36,
    animSpeed: { walk: 2.4, run: 1.3, attack: 0.95 },
    // A great axe: slow, wide, and it knocks a body back.
    attack: { state: "attack", hitFrame: 7, range: 0.95, arc: 140, damage: [12, 20], cooldown: 1.3, knockback: 3, kind: "cut", inflicts: { ailment: "stun", chance: 0.25, seconds: 0.8 } },
    pickBox: [26, 76],
    aggroRadius: 7,
    leashRadius: 16,
    runWhenChasing: true,
    xp: 60,
    loot: {
      coins: [30, 90],
      items: [["goblin_ear", 1], ["chieftains_torc", 0.5], ["bearded_axe", 0.3], ["kettle_hat", 0.15], ["rusted_hauberk", 0.1], ["healing_potion", 0.25], ["knotwork_ring", 0.12], ["steel_helm", 0.03], ["goblin_cleaver", 0.1], ["ring_of_might", 0.08], ["bear_claw_necklace", 0.05], ["recipe_potion_berserker_strong", 0.15]],
    },
  },
  wolf: {
    name: "Gray Wolf",
    sheet: "wolf",
    maxHp: 24,
    radius: 0.35,
    animSpeed: { walk: 1.4, run: 2.07, attack: 1.2 },
    attack: { state: "attack", hitFrame: 5, range: 0.8, arc: 90, damage: [4, 7], cooldown: 1.4, knockback: 1 },
    pickBox: [28, 48],
    aggroRadius: 8,
    leashRadius: 18,
    runWhenChasing: true,
    xp: 12,
    // Wolves lie up by day and hunt at night, roaming as a pack (ai.ts, Brain).
    active: "night",
    hunts: { prey: ["red_deer_hind", "sheep", "goat", "brown_hare", "pig"], sight: 20, range: 60, every: [70, 160] },
    // A torn-off pelt now and then; skinning the carcass gets one far more often.
    loot: { items: [["wolf_pelt", 0.3]] },
    carcass: { hide: "wolf_pelt" },
  },
  wolf_chief: {
    name: "Wolf Chief",
    great: true,
    sheet: "wolf_chief",
    kin: "wolf",
    leader: true,
    maxHp: 70,
    radius: 0.45,
    animSpeed: { walk: 1.3, run: 1.78, attack: 1.15 },
    attack: { state: "attack", hitFrame: 5, range: 0.95, arc: 100, damage: [8, 13], cooldown: 1.3, knockback: 2 },
    pickBox: [36, 60],
    aggroRadius: 10,
    leashRadius: 22,
    runWhenChasing: true,
    xp: 45,
    active: "night",
    hunts: { prey: ["red_deer_hind", "red_deer_stag", "sheep", "goat", "pig"], sight: 24, range: 70, every: [60, 140] },
    loot: { items: [["wolf_pelt", 0.8], ["wolfhide_collar", 0.1], ["wolfbane_ring", 0.03]] },
    carcass: { hide: "wolf_pelt" },
  },
  spider: {
    name: "Giant Spider",
    sheet: "spider",
    maxHp: 45,
    radius: 0.45,
    animSpeed: { walk: 1.2, run: 2.45, attack: 1.0 },
    attack: { state: "attack", hitFrame: 5, range: 0.8, arc: 120, damage: [8, 13], cooldown: 1.8, knockback: 2, inflicts: { ailment: "poison", chance: 0.3, seconds: 5, power: 1 } },
    resist: { fire: 1.5 },
    pickBox: [34, 50],
    aggroRadius: 5,
    leashRadius: 10,
    runWhenChasing: true,
    xp: 20,
    spins: { webs: 3, reach: 7 },
    // Its larder holds what its last victims carried.
    loot: {
      coins: [0, 25],
      items: [["spider_silk", 0.6], ["healing_potion", 0.1], ["knotwork_ring", 0.04], ["madder_tunic", 0.04], ["leather_leggings", 0.04], ["painted_round_shield", 0.03], ["woodsmans_shield", 0.02], ["mail_coif", 0.015], ["mail_shirt", 0.015], ["rusted_hauberk", 0.03], ["breastplate", 0.006], ["long_sword", 0.01]],
    },
  },
  cave_spider: {
    name: "Cave Spider",
    sheet: "cave_spider",
    kin: "spider",
    maxHp: 12,
    radius: 0.22,
    animSpeed: { walk: 1.3, run: 2.4, attack: 1.2 },
    // Weak alone; they come in swarms.
    attack: { state: "attack", hitFrame: 5, range: 0.45, arc: 120, damage: [2, 5], cooldown: 1.2, knockback: 0.5, inflicts: { ailment: "poison", chance: 0.2, seconds: 4, power: 1 } },
    resist: { fire: 1.5 },
    pickBox: [20, 26],
    aggroRadius: 5,
    leashRadius: 10,
    runWhenChasing: true,
    xp: 5,
    loot: { items: [["spider_silk", 0.25], ["spiderward_ring", 0.02]] },
  },
  // Between the cave spider and the giant: the size of a hound. One sometimes runs with a cave
  // spiders' nest, and it is what makes the cave under the Greyfells a real first fight.
  hunting_spider: {
    name: "Hunting Spider",
    sheet: "hunting_spider",
    kin: "spider",
    maxHp: 26,
    radius: 0.32,
    animSpeed: { walk: 1.25, run: 2.4, attack: 1.1 },
    attack: { state: "attack", hitFrame: 5, range: 0.6, arc: 120, damage: [4, 8], cooldown: 1.5, knockback: 1.2, inflicts: { ailment: "poison", chance: 0.25, seconds: 5, power: 1 } },
    resist: { fire: 1.5 },
    pickBox: [28, 38],
    aggroRadius: 5,
    leashRadius: 10,
    runWhenChasing: true,
    xp: 12,
    loot: { coins: [0, 8], items: [["spider_silk", 0.45], ["healing_potion", 0.05], ["spiderward_ring", 0.03]] },
  },
  brood_mother: {
    name: "Brood Mother",
    great: true,
    sheet: "brood_mother",
    kin: "spider",
    maxHp: 160,
    radius: 0.75,
    animSpeed: { walk: 1.0, run: 1.75, attack: 0.9 },
    attack: { state: "attack", hitFrame: 5, range: 1.1, arc: 140, damage: [14, 24], cooldown: 1.9, knockback: 3.5, inflicts: { ailment: "poison", chance: 0.6, seconds: 8, power: 3 } },
    resist: { fire: 1.5 },
    pickBox: [60, 84],
    aggroRadius: 6,
    leashRadius: 9,
    runWhenChasing: true,
    xp: 90,
    loot: {
      coins: [20, 80],
      items: [["spider_silk", 1], ["spider_silk", 0.8], ["brood_mothers_eye", 0.7], ["antidote", 0.4], ["healing_potion", 0.3], ["mail_coif", 0.08], ["mail_shirt", 0.06], ["long_sword", 0.05], ["breastplate", 0.02], ["knotwork_ring", 0.15], ["spiderward_ring", 0.25], ["spider_bane", 0.1], ["recipe_potion_spider_ward_strong", 0.35], ["recipe_potion_hawk_strong", 0.25]],
    },
  },
  // ------------------------------------------------------------ phase 2 foes (TODO-odos.md)
  giant_rat: {
    name: "Giant Rat",
    sheet: "giant_rat",
    maxHp: 10,
    radius: 0.18,
    animSpeed: { walk: 1.5, run: 2.4, attack: 1.3 },
    // A filthy bite: now and then a fever that stops all mending for a minute.
    attack: { state: "attack", hitFrame: 5, range: 0.4, arc: 100, damage: [2, 4], cooldown: 1.0, knockback: 0.3, kind: "pierce",
      inflicts: { ailment: "fever", chance: 0.2, seconds: 60 } },
    pickBox: [16, 22],
    aggroRadius: 5,
    leashRadius: 10,
    runWhenChasing: true,
    xp: 3,
    flees: 0.15,
    loot: { items: [["rat_tail", 0.5]] },
  },
  brigand: {
    name: "Brigand Cutthroat",
    sheet: "brigand",
    maxHp: 45,
    radius: 0.3,
    animSpeed: { walk: 2.0, run: 1.4, attack: 1.4 },
    attack: { state: "attack", hitFrame: 4, range: 0.65, arc: 60, damage: [5, 9], cooldown: 0.7, knockback: 0.8, kind: "pierce",
      inflicts: { ailment: "bleed", chance: 0.4, seconds: 5, power: 2 } },
    pickBox: [20, 70],
    aggroRadius: 8,
    leashRadius: 20,
    runWhenChasing: true,
    xp: 30,
    dodge: 0.25,
    flees: 0.25,
    loot: {
      coins: [10, 40],
      items: [["loaf_of_bread", 0.2], ["wedge_of_cheese", 0.2], ["linen_bandage", 0.3], ["knotwork_ring", 0.06], ["bone_charm", 0.06], ["rondel_dagger", 0.04], ["leather_jerkin", 0.03], ["poniard", 0.06], ["misericorde", 0.03], ["poachers_boots", 0.04], ["thiefs_stiletto", 0.03], ["thiefs_locket", 0.02], ["misers_ring", 0.02], ["shadow_ring", 0.01], ["shadowfang", 0.01], ["recipe_potion_road_warden_strong", 0.02]],
    },
  },
  brigand_crossbow: {
    name: "Brigand Crossbowman",
    sheet: "brigand_crossbow",
    maxHp: 35,
    radius: 0.3,
    animSpeed: { walk: 2.0, run: 1.3, run_attack: 1.3 },
    // A heavy bolt, then a long reload (the sheet's reload state) while it is open.
    attack: { state: "attack", hitFrame: 4, range: 0.5, arc: 40, damage: [9, 15], cooldown: 0.6, knockback: 2, kind: "pierce", shot: { speed: 26, range: 14 } },
    pickBox: [20, 70],
    aggroRadius: 10,
    leashRadius: 20,
    runWhenChasing: true,
    xp: 28,
    flees: 0.25,
    loot: { coins: [8, 30], items: [["loaf_of_bread", 0.2], ["dried_meat", 0.2], ["kettle_hat", 0.05], ["padded_gambeson", 0.04], ["leather_bracers", 0.06], ["composite_bow", 0.04], ["archers_bracer", 0.06], ["hobnailed_boots", 0.05]] },
  },
  hobgoblin: {
    name: "Hobgoblin Spearman",
    sheet: "hobgoblin",
    kin: "goblin",
    maxHp: 55,
    radius: 0.32,
    animSpeed: { walk: 2.0, run: 1.15, attack: 1.15 },
    // A long thrust that out-reaches a sword, behind a tall shield: come at it from the side.
    attack: { state: "attack", hitFrame: 6, range: 1.4, arc: 40, damage: [8, 13], cooldown: 1.2, knockback: 1.5, kind: "pierce" },
    guard: { arc: 90, mult: 0.3 },
    pickBox: [24, 84],
    aggroRadius: 8,
    leashRadius: 16,
    runWhenChasing: true,
    xp: 40,
    loot: { coins: [10, 35], items: [["goblin_ear", 0.6], ["lacquered_cuirass", 0.06], ["leather_helm", 0.06], ["painted_round_shield", 0.04], ["dried_meat", 0.15], ["spangenhelm", 0.05], ["brigandine", 0.04], ["bascinet", 0.03]] },
  },
  giant_scorpion: {
    name: "Giant Scorpion",
    sheet: "giant_scorpion",
    maxHp: 55,
    radius: 0.45,
    animSpeed: { walk: 1.4, run: 2.7, attack: 1.1, sting: 1.0 },
    attack: { state: "attack", hitFrame: 5, range: 0.7, arc: 90, damage: [6, 10], cooldown: 1.2, knockback: 1.5, kind: "crush" },
    // Every few seconds, the sting over its back: always poisons.
    alt: { state: "sting", hitFrame: 5, range: 1.0, arc: 60, damage: [4, 6], cooldown: 0.8, knockback: 1, kind: "pierce",
      inflicts: { ailment: "poison", chance: 1, seconds: 8, power: 3 }, every: [4, 6] },
    // Plated: blades and points glance off; a club or a staff does full harm.
    resist: { cut: 0.6, pierce: 0.5, frost: 1.5 },
    pickBox: [36, 44],
    aggroRadius: 6,
    leashRadius: 12,
    runWhenChasing: true,
    xp: 35,
    active: "night",
    loot: { items: [["scorpion_venom", 0.6], ["chitin_plate", 0.8], ["antidote", 0.1], ["ring_of_the_adder", 0.03]] },
  },
  ogre: {
    name: "Ogre",
    great: true,
    sheet: "ogre",
    leader: true,
    maxHp: 130,
    radius: 0.5,
    animSpeed: { walk: 2.0, attack: 0.9, stomp: 1.0 },
    attack: { state: "attack", hitFrame: 7, range: 1.1, arc: 120, damage: [16, 26], cooldown: 2.0, knockback: 4, kind: "crush", heavy: true,
      inflicts: { ailment: "stun", chance: 0.6, seconds: 1.2 } },
    // Hemmed in, it stamps: everyone near is knocked off their feet.
    alt: { state: "stomp", hitFrame: 6, range: 2.5, arc: 360, damage: [6, 10], cooldown: 1.0, knockback: 5, kind: "crush",
      inflicts: { ailment: "stun", chance: 1, seconds: 0.8 }, every: [6, 9], when: "crowded" },
    resist: { pierce: 0.75, shock: 1.5 },
    pickBox: [40, 120],
    aggroRadius: 7,
    leashRadius: 16,
    runWhenChasing: false,
    // Big and slow to mend: it takes over a minute going home to heal from near death.
    mends: 0.012,
    xp: 90,
    loot: { coins: [30, 100], items: [["mutton_pie", 0.5], ["iron_shackle", 0.8], ["healing_potion", 0.2], ["strong_healing_potion", 0.25], ["bearded_axe", 0.05], ["mail_shirt", 0.03], ["broad_axe", 0.05], ["stone_gauntlets", 0.04], ["collar_of_iron", 0.04], ["stoneheart_amulet", 0.03], ["earthshaker", 0.02], ["thirsting_blade", 0.015], ["recipe_potion_berserker_strong", 0.2]] },
  },
  stone_golem: {
    name: "Stone Golem",
    great: true,
    sheet: "stone_golem",
    maxHp: 180,
    radius: 0.55,
    animSpeed: { walk: 1.05, attack: 0.85, stomp: 0.9 },
    attack: { state: "attack", hitFrame: 7, range: 1.1, arc: 120, damage: [16, 24], cooldown: 2.2, knockback: 4, kind: "crush", heavy: true },
    // Every eight seconds or so it slams the ground: a ring that knocks everyone down.
    alt: { state: "stomp", hitFrame: 6, range: 5, arc: 360, damage: [8, 12], cooldown: 1.2, knockback: 3, kind: "crush",
      inflicts: { ailment: "stun", chance: 1, seconds: 1.0 }, every: [7, 9] },
    // Stone: blades and arrows hardly mark it; maces, staves and spells do.
    resist: { cut: 0.2, pierce: 0.1, crush: 1.0, magic: 1.2, shock: 0.5 },
    unmending: true,
    pickBox: [44, 124],
    aggroRadius: 6,
    leashRadius: 6,
    runWhenChasing: false,
    xp: 160,
    loot: { items: [["rune_stone", 1], ["granite_block", 1], ["granite_block", 0.6], ["ring_of_the_lodestone", 0.04], ["helm_of_the_mountain_king", 0.03], ["rune_axe", 0.03], ["dwarven_war_axe", 0.03]] },
  },
  // ------------------------------------------------------------ phase 3 foes (TODO-odos.md)
  // A stalker: creeps up at a walk, then springs from a few paces off. Fast for a few seconds,
  // then it tires.
  cougar: {
    name: "Cougar",
    sheet: "cougar",
    maxHp: 40,
    radius: 0.38,
    // Its sheet walks 0.54 m/s and gallops 2.75: a 1.3 m/s prowl and a 5.3 m/s sprint.
    animSpeed: { walk: 2.4, run: 1.92, attack: 1.2, pounce: 1.0 },
    attack: { state: "attack", hitFrame: 6, range: 0.7, arc: 100, damage: [7, 12], cooldown: 1.5, knockback: 1.2, kind: "cut" },
    // From three to six paces it springs, lands on you with half again the harm, and knocks you down.
    alt: { state: "pounce", hitFrame: 8, range: 0.7, arc: 90, damage: [11, 18], cooldown: 1.0, knockback: 3, kind: "cut",
      inflicts: { ailment: "stun", chance: 1, seconds: 0.8 }, leap: { from: 2.5, to: 5.5, air: [0.28, 0.54] }, every: [5, 8] },
    sprint: { seconds: 4, tired: 0.66 },
    stalks: 6,
    pickBox: [40, 52],
    aggroRadius: 7,
    leashRadius: 18,
    runWhenChasing: true,
    xp: 30,
    flees: 0.25,
    active: "twilight",
    hunts: { prey: ["red_deer_hind", "goat", "sheep", "brown_hare"], sight: 18, range: 50, every: [90, 200] },
    loot: { items: [["cougar_pelt", 0.15]] },
    carcass: { hide: "cougar_pelt" },
  },
  // A sounder rooting in the woods: leave it be, and it leaves you be. Hurt one, and it charges.
  wild_boar: {
    ...animal("Wild Boar", "wild_boar", { hp: 50, radius: 0.4, pick: [36, 44], temperament: "defensive", acts: ["graze"], wander: 5,
      // Its sheet walks 0.53 m/s and gallops 2.7: a rooting amble, a 4.1 m/s run, and a
      // charge of 5.7 (Character.charging: the run's speed times the charge's).
      speed: { walk: 1.0, run: 1.5, attack: 1.1 },
      attack: { state: "attack", hitFrame: 5, range: 0.7, arc: 100, damage: [8, 14], cooldown: 1.6, knockback: 2.5, kind: "pierce" },
      xp: 25, carcass: { meat: ["boar_meat", 3], hide: "boar_hide" }, active: "twilight" }),
    // Head down and straight at you: step aside and it thunders past; into a tree, and it is dazed.
    charge: { from: 4, to: 10, speed: 1.4, length: 13, damage: [10, 16], knockback: 5, kind: "pierce", daze: 1.5, every: [5, 8] },
    leashRadius: 16,
    loot: { items: [["boar_tusk", 0.5]] },
  },
  // Slow, dodgeable, and it heals faster than steel can wound it: only fire stops that.
  troll: {
    name: "Troll",
    great: true,
    sheet: "troll",
    maxHp: 150,
    radius: 0.55,
    // About 1.2 m/s: it never runs, so it can be walked away from.
    animSpeed: { walk: 1.15, attack: 0.85, throw: 0.9 },
    attack: { state: "attack", hitFrame: 7, range: 1.2, arc: 140, damage: [18, 28], cooldown: 2.4, knockback: 5, kind: "crush", heavy: true },
    // Kept out of reach, it heaves a rock.
    alt: { state: "throw", hitFrame: 6, range: 11, arc: 60, damage: [10, 16], cooldown: 1.0, knockback: 3, kind: "crush",
      shot: { speed: 9, range: 13 }, missile: "boulder", every: [5, 8], when: "far" },
    regen: { perSecond: 4, stoppedBy: "fire", pause: 10 },
    resist: { pierce: 0.33, crush: 0.7, fire: 1.25 },
    pickBox: [44, 140],
    aggroRadius: 7,
    leashRadius: 14,
    runWhenChasing: false,
    xp: 110,
    active: "night",
    loot: { coins: [40, 120], items: [["troll_hide", 1], ["troll_tooth", 0.6], ["healing_potion", 0.2], ["strong_healing_potion", 0.25], ["troll_hide_jerkin", 0.05], ["troll_hide_shield", 0.04], ["ring_of_mending", 0.04], ["bloodstone_amulet", 0.02], ["troll_hewer", 0.02], ["recipe_potion_giant_ward_strong", 0.25], ["recipe_potion_knight_strong", 0.15], ["recipe_potion_giant_killer_strong", 0.15]] },
  },
  // Two heads, so little gets past it. It throws from far off and comes on at a run: it can be
  // outrun, but not walked away from. No regeneration, and spells find the gap between its two minds.
  ettin: ettin("ettin", { name: "Ettin", hp: 220, xp: 170, smash: [20, 30], rock: [12, 18],
    loot: { coins: [60, 180], items: [["mutton_pie", 0.6], ["granite_block", 0.5], ["strong_healing_potion", 0.4], ["great_healing_potion", 0.1], ["stone_gauntlets", 0.05], ["collar_of_iron", 0.05], ["stoneheart_amulet", 0.04], ["earthshaker", 0.03], ["two_headed_club", 0.05], ["ettin_hide_cloak", 0.06], ["recipe_potion_giant_ward_strong", 0.25], ["recipe_potion_giant_killer_strong", 0.2]] } }),
  // The old one at the back of the caves under the Greyfells: badly hurt, it hurls twice as often.
  ettin_elder: { ...ettin("ettin_elder", { name: "Ettin Elder", hp: 360, xp: 380, smash: [24, 34], rock: [14, 21],
    loot: { coins: [250, 700], items: [["great_healing_potion", 1], ["recipe_potion_old_kings", 1], ["twinbite", 0.35], ["ettin_hide_cloak", 0.25], ["two_headed_club", 0.2], ["earthshaker", 0.08], ["stoneheart_amulet", 0.15], ["giant_slayer", 0.05], ["ruby", 0.6], ["emerald", 0.6], ["recipe_potion_giant_killer_strong", 0.5]] } }),
    variant: "elder", enrage: { below: 0.3, faster: 2 } },
  // Hangs back behind its band, throwing bolts and mending whoever is worst hurt.
  goblin_shaman: {
    name: "Goblin Shaman",
    sheet: "goblin_shaman",
    kin: "goblin",
    maxHp: 28,
    radius: 0.3,
    animSpeed: { walk: 2.8, run: 1.4, attack: 1.1, cast: 1.1 },
    attack: { state: "attack", hitFrame: 7, range: 0.7, arc: 110, damage: [3, 6], cooldown: 1.0, knockback: 1, kind: "crush" },
    spells: [
      { spell: "magic_missile", every: [4, 6], range: 9 },
      { spell: "mend", every: [8, 9], range: 9, power: 0.84 },
    ],
    resist: { magic: 0.6 },
    pickBox: [20, 64],
    aggroRadius: 8,
    leashRadius: 16,
    runWhenChasing: true,
    xp: 30,
    loot: {
      coins: [5, 25],
      items: [["goblin_ear", 0.6], ["bone_charm", 0.2], ["scroll_spark", 0.06], ["scroll_magic_missile", 0.04], ["soldiers_woundwort", 0.3], ["wand_of_missiles", 0.03], ["scroll_chill", 0.08], ["scroll_searing_dart", 0.06], ["scroll_adders_bite", 0.06], ["wand_of_sparks", 0.05], ["hedge_witchs_staff", 0.03], ["witchs_eye", 0.02], ["recipe_potion_kindler_regular", 0.04], ["recipe_potion_thunderclap_regular", 0.03]],
    },
  },
  // Squats in the reeds; its tongue snatches you in from three paces, and its skin is venom.
  mire_toad: {
    name: "Mire Toad",
    sheet: "mire_toad",
    maxHp: 65,
    radius: 0.38,
    animSpeed: { walk: 1.0, attack: 1.0, tongue: 1.0 },
    attack: { state: "attack", hitFrame: 5, range: 0.6, arc: 100, damage: [6, 10], cooldown: 1.5, knockback: 1.5, kind: "crush" },
    alt: { state: "tongue", hitFrame: 5, range: 3, arc: 30, damage: [2, 4], cooldown: 0.4, knockback: 0, kind: "crush", pull: 2,
      inflicts: { ailment: "root", chance: 1, seconds: 1 }, every: [4, 6], when: "far" },
    venomSkin: { ailment: "poison", chance: 1, seconds: 6, power: 2 },
    resist: { fire: 0.5, shock: 2 },
    pickBox: [34, 32],
    aggroRadius: 4,
    leashRadius: 10,
    runWhenChasing: false,
    xp: 35,
    active: "twilight",
    loot: { items: [["mire_toad_skin", 0.7], ["fen_walkers_charm", 0.02]] },
    carcass: { meat: ["toad_legs", 2] },
  },
  // A metre of leech in the bog pools. It lies hidden in the water until someone comes near,
  // then swims out at them and latches on: the wound bleeds.
  giant_leech: {
    name: "Giant Leech",
    sheet: "giant_leech",
    maxHp: 34,
    radius: 0.28,
    // Its sheet crawls about 0.7 m/s: a slow crawl, and a quicker surge when it hunts.
    animSpeed: { walk: 1.0, run: 1.6, attack: 1.0 },
    attack: { state: "attack", hitFrame: 5, range: 0.6, arc: 70, damage: [4, 7], cooldown: 1.6, knockback: 0.2, kind: "pierce",
      inflicts: { ailment: "bleed", chance: 0.8, seconds: 6, power: 2 } },
    resist: { crush: 0.6, cut: 1.2, fire: 1.5 },
    lurks: { sink: 0.33, ring: 0.3, shore: 3 },
    // Run 0.92 m/s on its clip: 4.6 m/s in the water, under 0.3 m/s on land.
    paces: { water: 5, land: 0.3 },
    // ...but it wiggles at a third of the rate those paces would play its clips.
    stride: 0.35,
    respawn: 180,
    remains: { item: "leech_bait" },
    pickBox: [30, 20],
    aggroRadius: 3.5,
    leashRadius: 8,
    runWhenChasing: true,
    xp: 18,
    loot: { items: [["leech_jaws", 0.7], ["ring_of_the_leech", 0.02]] },
  },
  // A warty mound sunk in the deep fen, ringed with tentacles: only two of them show, standing
  // out of the water, until someone comes near. Its long arms snatch whoever comes within
  // five paces, aimed where they are running to, and drag them in to be lashed. It humps
  // along quickly enough on land, but soon goes back to its pool if nobody stands to fight
  // it there; and it burns.
  bog_lurker: {
    name: "Bog Lurker",
    sheet: "bog_lurker",
    maxHp: 150,
    radius: 0.6,
    animSpeed: { walk: 1.0, attack: 1.0, grab: 1.0 },
    attack: { state: "attack", hitFrame: 6, range: 1.3, arc: 130, damage: [10, 16], cooldown: 1.8, knockback: 2, kind: "crush" },
    alt: { state: "grab", hitFrame: 5, range: 5, arc: 30, damage: [3, 6], cooldown: 0.4, knockback: 0, kind: "crush", pull: 3.5,
      reach: "tentacle", leads: true, inflicts: { ailment: "root", chance: 1, seconds: 1.5 }, every: [5, 8], when: "far" },
    resist: { crush: 0.7, pierce: 0.8, fire: 1.6 },
    lurks: { sink: 0.58, state: "lurk", ring: 0.4, ambush: true, calm: true, shore: 2.5, bored: 6 },
    // Its creep is 0.41 m/s on its clip: 3.7 m/s through the water, 1.65 m/s on land (quicker
    // than a walk, slower than a run).
    paces: { water: 9, land: 4 },
    pickBox: [60, 50],
    aggroRadius: 5,
    leashRadius: 9,
    runWhenChasing: false,
    xp: 110,
    loot: { items: [["lurkers_eye", 0.8], ["mire_toad_skin", 0.3], ["marsh_boots", 0.06], ["waders_leggings", 0.04], ["fen_wardens_blade", 0.04], ["fen_striders_boots", 0.04], ["recipe_potion_lamprey_strong", 0.08], ["recipe_potion_fen_walker_strong", 0.05]] },
  },
  // Lies in the deep of Cold Tarn and never leaves it. Sunk, it is a ripple coming across the
  // water; then it rises, flings three tentacles as far as a bow shoots, drags whoever they catch
  // into the shallows and bites. It can be hurt only while it is up: by arrows and spells, or by
  // a blade from the shallows. Blunt blows sink into it; lightning, in the water, does not.
  kraken: {
    name: "Kraken",
    great: true,
    sheet: "kraken",
    maxHp: 420,
    radius: 1.0,
    animSpeed: { bite: 1.0, lash: 1.0, surface: 1.0, sink: 1.0 },
    attack: { state: "bite", hitFrame: 5, range: 1.8, arc: 80, damage: [24, 34], cooldown: 2.0, knockback: 0, kind: "pierce", heavy: true },
    alt: { state: "lash", hitFrame: 5, range: 14, arc: 30, damage: [12, 18], cooldown: 1.0, knockback: 0, kind: "crush", leads: true,
      tentacles: { count: 3, spread: 12, speed: 20, seconds: 6.5, breaks: 45 }, every: [3.5, 5.5], when: "far" },
    deep: { depth: 1.0, sight: 35, swim: 4.5, drift: 1.6, up: [8, 11], under: [3, 5] },
    resist: { crush: 0.6, frost: 0.6, fire: 0.8, shock: 1.5 },
    pickBox: [62, 100],
    aggroRadius: 14,
    leashRadius: 40,
    runWhenChasing: false,
    xp: 480,
    loot: { items: [["kraken_beak", 1], ["kraken_ink", 1], ["kraken_ink", 1], ["kraken_ink", 0.5], ["black_pearl", 0.6], ["tarn_pearl_pendant", 0.35], ["great_healing_potion", 0.6], ["fishers_charm", 0.3], ["waders_leggings", 0.2],
      ["recipe_potion_lamprey_strong", 0.4], ["recipe_potion_fen_walker_strong", 0.4]] },
  },
  // ------------------------------------------------------------ phase 4 foes (TODO-odos.md)
  // Lies coiled in the long grass and strikes at whoever treads too near, then slips away.
  // Basks by day; in its burrow by night.
  adder: {
    ...animal("Adder", "adder", { hp: 8, radius: 0.15, pick: [16, 14], temperament: "defensive", wander: 3,
      // Its sheet slithers 0.48 m/s: that glide, and a 1.2 m/s dash for cover.
      speed: { walk: 1.0, run: 2.5, attack: 1.0 },
      attack: { state: "attack", hitFrame: 4, range: 0.6, arc: 70, damage: [2, 4], cooldown: 1.6, knockback: 0.3, kind: "pierce",
        inflicts: { ailment: "poison", chance: 0.7, seconds: 6, power: 2 } },
      xp: 6, active: "day" }),
    strikes: 2.5,
    dens: ["rock", "grass"],
    leashRadius: 4,
    loot: { items: [["adder_skin", 0.8], ["adder_venom_sac", 0.3]] },
  },
  // A cold light over the marsh by night. It leads the unwary into the deep water and the
  // toads' reeds before it turns on them; blades pass through it, and it blinks out when struck.
  wisp: {
    name: "Will-o'-the-Wisp",
    sheet: "wisp",
    maxHp: 30,
    radius: 0.25,
    // Its sheet drifts 0.9 m/s: a 1.6 m/s glide, just under a walking player's pace.
    animSpeed: { walk: 1.8, attack: 1.0, cast: 1.1 },
    // It flares in your face: a shock.
    attack: { state: "attack", hitFrame: 4, range: 0.5, arc: 120, damage: [6, 10], cooldown: 1.4, knockback: 1.5, kind: "magic" },
    spells: [{ spell: "spark", every: [3, 5], range: 6 }],
    resist: { cut: 0.4, pierce: 0.4, crush: 0.4, magic: 1.5 },
    floats: 1,
    glow: "#a8d4ff",
    vanishes: true,
    blinks: 2,
    lures: { sight: 16, ahead: 7, patience: 40 },
    pickBox: [18, 72],
    aggroRadius: 3,
    leashRadius: 30,
    runWhenChasing: false,
    xp: 30,
    active: "night",
    loot: { items: [["wisp_light", 0.6], ["glowstone_pendant", 0.05], ["ring_of_the_wellspring", 0.03]] },
  },
  // ------------------------------------------------------------ phase 5 foes (TODO-odos.md)
  // A swarm of them out of the dark: in on you, a bite, and away again before you can swing.
  // Strike as one bites, or shoot them. Fire scatters them for a while.
  cave_bat: {
    name: "Cave Bat",
    sheet: "cave_bat",
    maxHp: 6,
    radius: 0.18,
    // Its sheet flies 6 m/s; it darts about at that.
    animSpeed: { fly: 1.0, attack: 1.0 },
    attack: { state: "attack", hitFrame: 3, range: 0.4, arc: 120, damage: [1, 3], cooldown: 0.8, knockback: 0.2, kind: "pierce" },
    flyer: { air: ["idle", "fly", "attack", "hurt", "death"], high: ["fly"], always: true, climb: [1, 2.2], wheel: 5,
      erratic: 0.6, fearsFire: true, shunsLight: true },
    pickBox: [26, 90],
    aggroRadius: 6,
    leashRadius: 18,
    runWhenChasing: false,
    xp: 2,
    // By day they hang from the roof of the cave, out of sight and reach; they come out at dusk.
    active: "night",
    vanishes: true,
    loot: { items: [["bat_wing", 0.4]] },
  },
  // The first true boss: fights on the ground with jaws and a venomous tail, and as its
  // blood runs takes to the air to swoop on you, where only arrows and spells can reach it.
  wyvern: {
    name: "Wyvern",
    great: true,
    sheet: "wyvern",
    maxHp: 280,
    radius: 0.9,
    animSpeed: { walk: 2.2, attack: 1.0, sting: 1.0, swoop: 1.0, take_off: 0.8, land: 0.8 },
    attack: { state: "attack", hitFrame: 4, range: 1.4, arc: 90, damage: [16, 24], cooldown: 1.8, knockback: 3, kind: "pierce", heavy: true },
    // The tail lashed round from the side: venom that burns for ten seconds.
    alt: { state: "sting", hitFrame: 5, range: 2.6, arc: 160, damage: [8, 12], cooldown: 1.2, knockback: 2, kind: "pierce",
      inflicts: { ailment: "poison", chance: 1, seconds: 10, power: 4 }, every: [6, 9] },
    flyer: {
      air: ["take_off", "fly", "swoop", "land", "death_flying"], high: ["take_off", "fly", "land"],
      takeOffAt: [0.75, 0.5, 0.25], airTime: 15,
      // Down out of the sky, talons first: you are knocked off your feet.
      swoop: { state: "swoop", hitFrame: 5, range: 1.2, arc: 120, damage: [14, 20], cooldown: 0.5, knockback: 4, kind: "cut", heavy: true,
        inflicts: { ailment: "stun", chance: 1, seconds: 1 }, leap: { from: 4, to: 11, air: [0.15, 0.55] }, every: [3, 4.5] },
    },
    resist: { pierce: 0.8, fire: 0.7, shock: 1.5 },
    pickBox: [90, 200],
    aggroRadius: 12,
    leashRadius: 28,
    runWhenChasing: false,
    xp: 400,
    loot: {
      coins: [200, 600],
      items: [["strong_healing_potion", 0.5], ["wyvern_scale", 1], ["wyvern_scale", 1], ["wyvern_scale", 1], ["wyvern_scale", 0.7], ["wyvern_scale", 0.5], ["wyvern_scale", 0.3],
        ["wyvern_venom", 1], ["wyvern_sting", 1], ["wyvern_tooth_necklace", 0.1], ["wyvern_scale_shirt", 0.05], ["wyvernhorn_bow", 0.05], ["vipers_fang", 0.05], ["bloodstone_amulet", 0.03], ["recipe_potion_beastmaster_strong", 0.5]],
    },
  },
  // ------------------------------------------------------------ phase 6: the last boss
  // The dragon in its lair under the Greyspine. On the ground: jaws, a claw it lunges behind,
  // a full turn with the tail that only standing clear of escapes (it coils first, and a ring
  // shows its reach), and a jet of fire the length of its hall every ten seconds or so (its
  // throat glows first). Below 60% it takes to the air and burns the floor in passes (keep behind the
  // pillars; only arrows and spells reach it up there), landing with a slam. Below 30% it
  // stays down, enraged, and breathes twice as often.
  dragon: {
    name: "Dragon",
    great: true,
    sheet: "dragon",
    maxHp: 450,
    radius: 1.3,
    animSpeed: { walk: 2.0, attack: 1.0, claw: 1.0, breath: 1.0, spin: 1.0, slam: 1.0, take_off: 0.85, land: 0.85, strafe: 1.0 },
    attack: { state: "attack", hitFrame: 4, range: 1.9, arc: 80, damage: [22, 32], cooldown: 1.6, knockback: 4, kind: "pierce", heavy: true },
    alts: [
      { state: "claw", hitFrame: 5, range: 2.2, arc: 100, damage: [16, 24], cooldown: 0.8, knockback: 3, kind: "cut", heavy: true,
        inflicts: { ailment: "bleed", chance: 0.5, seconds: 6, power: 3 },
        leap: { from: 0, to: 3.6, air: [0.3, 0.5] }, every: [3, 5] },
      { state: "spin", hitFrame: 11, range: 3.2, arc: 360, damage: [32, 44], cooldown: 1.0, knockback: 9, kind: "crush", heavy: true,
        unavoidable: true, hits: 99, inflicts: { ailment: "stun", chance: 1, seconds: 0.8 }, every: [8, 11] },
      { state: "breath", hitFrame: 4, range: 34, arc: 60, damage: [6, 6], cooldown: 1.0, knockback: 0.5, kind: "fire",
        inflicts: { ailment: "burn", chance: 1, seconds: 4, power: 3 }, breath: { length: 34, width: 4, seconds: 2, sweep: 4 },
        every: [10, 14] },
    ],
    enrage: { below: 0.3, faster: 2 },
    flyer: {
      air: ["take_off", "fly", "strafe", "land", "death_flying"], high: ["take_off", "fly", "strafe", "land"],
      takeOffAt: [0.6, 0.45], airTime: 18, groundBelow: 0.3,
      // A pass over the floor, burning a line along it.
      swoop: { state: "strafe", hitFrame: 1, range: 2, arc: 60, damage: [6, 6], cooldown: 0.5, knockback: 0.5, kind: "fire",
        inflicts: { ailment: "burn", chance: 1, seconds: 4, power: 3 }, breath: { length: 5, width: 3, seconds: 2, sweep: 10 },
        leap: { from: 3, to: 12, air: [0.05, 0.95] }, every: [3.5, 5] },
      // Down with a slam: a ring that knocks everyone off their feet.
      landing: { state: "slam", hitFrame: 6, range: 4, arc: 360, damage: [10, 16], cooldown: 0.8, knockback: 6, kind: "crush", heavy: true, hits: 99,
        inflicts: { ailment: "stun", chance: 1, seconds: 1.2 }, every: [0, 0] },
    },
    resist: { fire: 0, pierce: 0.5, cut: 0.7, frost: 1.5 },
    pickBox: [120, 240],
    aggroRadius: 14,
    leashRadius: 30,
    runWhenChasing: false,
    xp: 800,
    loot: {
      coins: [800, 2000],
      items: [["great_healing_potion", 1], ["dragon_scale", 1], ["dragon_scale", 1], ["dragon_scale", 1], ["dragon_scale", 1], ["dragon_scale", 1], ["dragon_scale", 1],
        ["dragon_scale", 0.75], ["dragon_scale", 0.5], ["dragon_scale", 0.5], ["dragon_scale", 0.25],
        ["dragons_heart", 1], ["dragonbone_greatsword", 1], ["hoard_crown", 1], ["ruby", 1], ["ruby", 0.5], ["emerald", 1], ["emerald", 0.5],
        ["gold_chalice", 0.8], ["salamander_ring", 0.4], ["dragonscale_cuirass", 0.35], ["dragonscale_shield", 0.3], ["dragonscale_greaves", 0.3], ["helm_of_the_salamander", 0.3], ["wyrmslayer", 0.2], ["sunsteel_blade", 0.2], ["staff_of_the_burning_sky", 0.2], ["wand_of_fireballs", 0.2], ["scroll_meteor", 0.3], ["recipe_potion_dragon_ward_strong", 1], ["recipe_potion_salamander_strong", 1]],
    },
  },
  // ------------------------------------------------------------ neutral animals
  // Top running speeds (sheet run speed x run multiplier), so each kind feels different;
  // the explorer runs about 4.9 m/s (4.5 armed). Fastest first: hare 5.7, wolf chief 5.2, wolf 5.1
  // (a little faster than the player), red deer 5.0-5.1 (bounding), riding horse 4.6, crossbowman
  // 4.5, fox 4.4, boar 4.1, chief goblin 4.0, hobgoblin 3.9, dog 3.9, goblin 3.8, rat 3.6, goblin
  // archer and shaman 3.6, goat 3.5, spider 3.4, cat 3.3, otter 3.3, draft horse 3.3, scorpion 3.2,
  // brood mother 3.0, sheep 2.6, donkey 2.5, badger 2.5, cow 2.4, cave spider 2.3, hen 2.3,
  // pig 2.0, skunk 1.8. Goblins all run slower than the player.
  // A bear keeps to itself, but goes for anyone near its den, and gives up when badly hurt.
  brown_bear: {
    ...animal("Brown Bear", "brown_bear", { hp: 140, radius: 0.6, pick: [56, 80], temperament: "defensive", wander: 6,
      // Its legs take short strides (0.24 m/s walking, 1.44 galloping, as drawn): a lumbering
      // walk, and a gallop of about 3.7 m/s that a running player can just outpace.
      speed: { walk: 2.2, run: 2.6, attack: 1.0 },
      attack: { state: "attack", hitFrame: 9, range: 1.1, arc: 150, damage: [14, 22], cooldown: 2.2, knockback: 4, kind: "cut", heavy: true },
      xp: 70, carcass: { meat: ["bear_meat", 4], hide: "bear_pelt" }, active: "day" }),
    leashRadius: 18,
    flees: 0.3,
    territory: 6,
    loot: { items: [["bear_claw", 0.6], ["bear_claw_necklace", 0.06]] },
  },
  brown_hare: { ...animal("Brown Hare", "brown_hare", { hp: 4, radius: 0.15, pick: [14, 22], temperament: "skittish", flee: 7, wander: 5, speed: { run: 1.6 }, carcass: { meat: ["jointed_hare", 1], hide: "hare_pelt" }, active: "twilight" }), dens: ["grass"] },
  red_fox: { ...animal("Red Fox", "red_fox", { hp: 10, radius: 0.22, pick: [18, 26], temperament: "skittish", flee: 8, wander: 6, speed: { run: 2.0 }, xp: 3, carcass: { hide: "fox_pelt" }, active: "night", attack: bite([3, 5]), hunts: { prey: ["brown_hare", "hen", "duck", "skylark", "pheasant"], sight: 14, range: 40, every: [50, 140] } }), dens: ["forest", "grass", "rock"] },
  farm_dog: { ...animal("Farm Dog", "farm_dog", { kept: true, hp: 18, radius: 0.28, pick: [22, 36], temperament: "defensive", wander: 5, speed: { run: 1.55 }, attack: bite([3, 6]), xp: 3, active: "always", hunts: { prey: ["red_fox"], sight: 11, range: 16, every: [4, 10] } }), guards: 40 },
  draft_horse: animal("Draft Horse", "draft_horse", { kept: true, hp: 60, radius: 0.55, pick: [44, 100], temperament: "calm", acts: ["graze"], wander: 3, speed: { run: 0.87 }, xp: 4, active: "day" }),
  riding_horse: animal("Riding Horse", "riding_horse", { kept: true, hp: 45, radius: 0.5, pick: [42, 96], temperament: "calm", acts: ["graze"], wander: 3, speed: { run: 1.27 }, xp: 4, active: "day" }),
  donkey: animal("Donkey", "donkey", { kept: true, hp: 35, radius: 0.4, pick: [32, 70], temperament: "calm", acts: ["graze"], wander: 3, speed: { run: 0.75 }, xp: 3, active: "day" }),
  milk_cow: animal("Milk Cow", "milk_cow", { kept: true, hp: 50, radius: 0.55, pick: [44, 84], temperament: "calm", acts: ["graze"], wander: 4, speed: { run: 1.0 }, xp: 3, carcass: { meat: ["beef", 4], hide: "cowhide" }, active: "day" }),
  sheep: animal("Sheep", "sheep", { kept: true, hp: 14, radius: 0.32, pick: [24, 36], temperament: "calm", acts: ["graze"], wander: 4, speed: { run: 2.0 }, xp: 2, carcass: { meat: ["mutton", 2], hide: "sheepskin" }, active: "day" }),
  pig: animal("Pig", "pig", { kept: true, hp: 18, radius: 0.32, pick: [26, 34], temperament: "calm", acts: ["graze"], wander: 3, speed: { run: 1.0 }, xp: 2, carcass: { meat: ["pork", 3], hide: "pigskin" }, active: "day" }),
  goat: animal("Goat", "goat", { kept: true, hp: 16, radius: 0.3, pick: [22, 38], temperament: "defensive", acts: ["graze"], wander: 5, speed: { run: 1.2 }, attack: butt([3, 6], 3), xp: 3, carcass: { meat: ["goat_meat", 2], hide: "goatskin" }, active: "day" }),
  red_deer_hind: animal("Red Deer Hind", "red_deer_hind", { hp: 28, radius: 0.4, pick: [32, 74], temperament: "skittish", flee: 10, acts: ["graze"], wander: 6, speed: { run: 1.5 }, xp: 5, carcass: { meat: ["venison", 3], hide: "deer_hide" }, active: "twilight" }),
  red_deer_stag: animal("Red Deer Stag", "red_deer_stag", { hp: 40, radius: 0.45, pick: [40, 100], temperament: "skittish", flee: 9, acts: ["graze"], wander: 6, speed: { run: 1.4 }, attack: butt([6, 11], 3.5), xp: 8, carcass: { meat: ["venison", 4], hide: "stag_hide" }, active: "twilight" }),
  badger: { ...animal("Badger", "badger", { hp: 20, radius: 0.25, pick: [22, 22], temperament: "defensive", wander: 4, speed: { run: 1.5 }, attack: bite([4, 8]), xp: 4, carcass: { hide: "badger_pelt" }, active: "night" }), dens: ["grass", "forest"] },
  skunk: { ...animal("Skunk", "skunk", { hp: 8, radius: 0.18, pick: [18, 22], temperament: "skittish", flee: 5, wander: 4, speed: { run: 1.6 }, xp: 2, active: "night" }), dens: ["grass", "forest"] },
  river_otter: animal("River Otter", "river_otter", { hp: 10, radius: 0.2, pick: [22, 18], temperament: "skittish", flee: 6, wander: 6, swims: true, floatDepth: 0.1, speed: { run: 2.1 }, xp: 2, carcass: { hide: "otter_pelt" }, active: "twilight" }),
  // A mouser: it hunts the giant rats round about (Millbrook's midden) and bites them dead.
  // A rat it kills is the cat's (no XP or loot), but counts for the player's rat quest.
  barn_cat: animal("Barn Cat", "barn_cat", { kept: true, hp: 6, radius: 0.14, pick: [14, 20], temperament: "calm", wander: 4, speed: { run: 2.1 }, xp: 1, active: "always",
    attack: bite([3, 5], 6), hunts: { prey: ["giant_rat"], sight: 10, range: 40, every: [40, 120], forQuests: true } }),
  hen: animal("Hen", "hen", { kept: true, hp: 4, radius: 0.15, pick: [14, 22], temperament: "calm", acts: ["peck"], wander: 3, speed: { walk: 1.4, run: 2.4 }, xp: 1, carcass: { meat: ["dressed_fowl", 1] }, active: "day" }),
  duck: animal("Duck", "duck", { hp: 5, radius: 0.17, pick: [16, 22], temperament: "skittish", flee: 5, acts: ["peck"], wander: 6, flies: true, swims: true, floatDepth: 0.07, speed: { walk: 1.4, run: 2.6 }, xp: 1, carcass: { meat: ["dressed_fowl", 1] }, active: "day" }),
  // Stands motionless in the shallows and stabs at fish; lifts off on slow wings when you near.
  heron: animal("Grey Heron", "heron", { hp: 8, radius: 0.2, pick: [18, 50], temperament: "skittish", flee: 10, acts: ["peck"], wander: 5, flies: true, speed: { walk: 1.1, run: 2.4 }, xp: 2, carcass: { meat: ["dressed_fowl", 2] }, active: "day" }),
  // Fells saplings and dams the brooks; slaps its tail and dives when startled.
  seagull: animal("Seagull", "seagull", { hp: 5, radius: 0.17, pick: [16, 22], temperament: "skittish", flee: 5, acts: ["peck"], wander: 4, flies: true, speed: { walk: 1.4, run: 2.8 }, xp: 1, active: "day" }),
  // A pheasant runs from you through the grass, and bursts up and flies only when hard pressed.
  pheasant: animal("Pheasant", "pheasant", { hp: 6, radius: 0.18, pick: [18, 26], temperament: "skittish", flee: 6, acts: ["peck"], wander: 5, flies: true, speed: { walk: 1.3, run: 2.4 }, xp: 2, carcass: { meat: ["pheasant", 1] }, active: "day" }),
  skylark: animal("Skylark", "skylark", { hp: 2, radius: 0.08, pick: [10, 10], temperament: "skittish", flee: 5, acts: ["peck"], wander: 4, flies: true, speed: { walk: 1.6, run: 2.6 }, xp: 1, active: "day" }),
  // ------------------------------------------------------------ townsfolk
  farmer: villager("Farmer", "farmer"),
  goodwife: villager("Goodwife", "goodwife"),
  blacksmith: villager("Blacksmith", "blacksmith"),
  village_elder: villager("Village Elder", "village_elder", { acts: ["talk"] }),
  village_maid: villager("Village Maid", "village_maid"),
  village_child: villager("Village Child", "village_child", { child: true }),
  labourer: villager("Labourer", "labourer"),
  townsman: villager("Townsman", "townsman"),
  market_woman: villager("Market Woman", "market_woman"),
  lad: villager("Lad", "lad"),
  labourer_armed: companion("Labourer", "labourer_armed"),
  farmer_armed: companion("Farmer", "farmer_armed"),
  lad_armed: companion("Lad", "lad_armed"),
  village_maid_armed: companion("Village Maid", "village_maid_armed"),
  // ------------------------------------------------------------ companions
  // Someone who can join the party (a person with a `companion` definition). Out of the
  // party they stand about like townsfolk; in it they follow and fight (CompanionBrain), with
  // the attack of the weapon they hold and stats from their kit.
  adventurer: companion("Adventurer", "adventurer"),
  adventurer_woman: companion("Adventurer", "adventurer_woman"),
  adventurer_youth: companion("Adventurer", "adventurer_youth"),
  adventurer_elder: companion("Adventurer", "adventurer_elder"),
  adventurer_big: companion("Adventurer", "adventurer_big"),
  adventurer_matron: companion("Adventurer", "adventurer_matron"),

};
