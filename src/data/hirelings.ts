// What people for hire are made from (strangers.ts puts one together): their builds, colours,
// names, callings, how good they are, their tempers, and the gear each would have. What they
// say is in people/hireling.ts; what they ask to be paid is worked out in hiring.ts.

import type { SheetKey } from "../defs";
import type { GiftTaste } from "../gifts";
import type { School, SpellId } from "../magic";
import type { SkillId, Slot } from "../rpg";

/** How good someone is at their calling, worst first. */
export type Rank = "green" | "able" | "seasoned" | "master";

export interface RankDef {
  /** Their level, and by how much their main skill is above it. */
  level: [number, number];
  ahead: [number, number];
  /** How old they are, by [least, most]. */
  age: [number, number];
  /** Pieces of armour (a shield is one) that a fighter of this rank has of their own, besides a weapon. */
  pieces: [number, number];
  /** Most spells known, for a calling that has them. */
  spells: number;
  /** How far they are to be counted on, from 0 to 1 (company/character.ts). */
  steady: number;
}

/** How common each is depends on the inn (INNS, ranks). */
export const RANKS: Record<Rank, RankDef> = {
  green: { level: [1, 2], ahead: [0, 1], age: [15, 33], pieces: [1, 1], spells: 2, steady: 0.66 },
  able: { level: [3, 5], ahead: [1, 2], age: [18, 99], pieces: [1, 2], spells: 3, steady: 0.74 },
  seasoned: { level: [6, 9], ahead: [1, 3], age: [27, 99], pieces: [2, 3], spells: 5, steady: 0.81 },
  master: { level: [10, 14], ahead: [2, 4], age: [36, 99], pieces: [3, 3], spells: 7, steady: 0.87 },
};

/** Pieces of plain clothes that someone who lives by a trade has of their own, whatever their rank. */
export const PLAIN_PIECES: [number, number] = [2, 2];

/** ME a caster has for each level of their best school, over what anyone starts with. */
export const ME_PER_SCHOOL = 4;

// ------------------------------------------------------------------ looks

export interface Build {
  /** Their sheet (DEFS): one with the explorer's gear layers and animations. */
  kind: SheetKey;
  weight: number;
  names: "men" | "women" | "either";
  age: [number, number];
  /** Added to a skill's level (to the level of one who has it). */
  knack?: Partial<Record<SkillId, number>>;
}

export const BUILDS: Build[] = [
  { kind: "adventurer", weight: 26, names: "men", age: [22, 50] },
  { kind: "adventurer_woman", weight: 28, names: "women", age: [19, 44] },
  { kind: "adventurer_youth", weight: 18, names: "either", age: [15, 18] },
  { kind: "adventurer_elder", weight: 9, names: "men", age: [56, 71] },
  { kind: "adventurer_big", weight: 12, names: "men", age: [21, 52], knack: { toughness: 1 } },
  { kind: "adventurer_matron", weight: 12, names: "women", age: [44, 64], knack: { cooking: 3 } },
];

/** Four bands each, dark to light, as the sheets are drawn (sprite_generator). */
type Bands = [string, string, string, string];

export const SKINS: Bands[] = [
  ["#94553f", "#cb8862", "#efb78a", "#fbd9b2"],
  ["#8f4f3f", "#c47f5d", "#e8ad80", "#f7d0a6"],
  ["#844a38", "#b87452", "#dca074", "#f0c498"],
  ["#744030", "#a56647", "#cb8d64", "#e6b388"],
  ["#5a3024", "#865038", "#ac7150", "#cd9672"],
  ["#42241c", "#653b2b", "#875540", "#a9745a"],
];

/** Hair by the age it goes with: the grey ones from GREY_FROM on, for good from GREY_BY. */
export const HAIR: Bands[] = [
  ["#1a1418", "#2c2226", "#433436", "#5f4c4a"],
  ["#2e1f1a", "#4c3426", "#6d4c34", "#8f6a48"],
  ["#3a2820", "#5f4029", "#845c38", "#a97f50"],
  ["#4a2418", "#7c3a20", "#ac5a2e", "#d48048"],
  ["#5a2e1a", "#8e5628", "#bd803c", "#deab62"],
  ["#665030", "#97794a", "#c6a569", "#e6cc94"],
];
export const GREY_HAIR: Bands[] = [
  ["#3e3836", "#67605c", "#918a84", "#b8b2aa"],
  ["#5a5654", "#86817c", "#b0aaa2", "#d2cdc4"],
  ["#6e6a66", "#9c9890", "#c6c2b8", "#e6e2d8"],
];
export const GREY_FROM = 46;
export const GREY_BY = 58;

/** Shoulder capes, in dyes a traveller could pay for. */
export const CAPES: Bands[] = [
  ["#4d1b26", "#7a2b2c", "#a3412f", "#c7653f"],
  ["#26332a", "#3c5040", "#58705a", "#7e947a"],
  ["#2a2f3c", "#434b5a", "#626c7a", "#8a939c"],
  ["#33281f", "#54422f", "#776044", "#9c8560"],
  ["#3c2438", "#5c3a52", "#7e566e", "#a07c90"],
  ["#4a3a18", "#766024", "#a48838", "#c9ae60"],
  ["#1e2c40", "#2f4a66", "#4a6c8a", "#7694a8"],
  ["#221f22", "#363236", "#504a4c", "#706866"],
];

/** The plain hose and shoes they are drawn in, where they have no better on. */
export const HOSE: Bands[] = [
  ["#3a2c20", "#58442f", "#7a6145", "#9c8260"],
  ["#2c2f36", "#454a54", "#626975", "#858d98"],
  ["#4a4232", "#6e654e", "#94896c", "#b8ad8c"],
  ["#2f3a2a", "#48563f", "#667659", "#889878"],
];
export const SHOES: Bands[] = [
  ["#1f1612", "#36271e", "#51392a", "#70523c"],
  ["#2a1a17", "#46291f", "#68412b", "#8a5c3a"],
];

/** The blanket or bedroll they carry. */
export const BLANKETS: Bands[] = [
  ["#35292a", "#52423b", "#715c4b", "#927a62"],
  ["#2c3630", "#46544a", "#647466", "#889884"],
  ["#46262a", "#6c3c3a", "#925850", "#b47e70"],
  ["#4e4636", "#746a52", "#9a8f72", "#beb498"],
];

// ------------------------------------------------------------------ names

// None of these is anyone's in src/people (checkHirelings says if one is).
export const MEN = ["Wat", "Simkin", "Dickon", "Hodge", "Colin", "Perkin", "Gib", "Jankin", "Adkin", "Randal", "Giles", "Miles", "Fergus", "Oliver", "Reynard",
  "Lucas", "Tibalt", "Bevis", "Guy", "Osbert", "Saxon", "Torold", "Ingram", "Ewan", "Corbin", "Asketil", "Madoc", "Davy", "Blaise", "Crispin", "Harding", "Elias"];
export const WOMEN = ["Isolde", "Sybil", "Maddy", "Rosamund", "Philippa", "Katherine", "Amabel", "Elena", "Marian", "Tamsin", "Jennet", "Ellen", "Gwenllian", "Meg",
  "Astrid", "Sunniva", "Idony", "Linnet", "Hester", "Damaris", "Frideswide", "Evelina", "Morwenna", "Aude", "Bess", "Thea", "Wynfrith", "Cristina", "Dionisia", "Parnell"];
/** What half of them are called besides. */
export const BYNAMES = ["Reed", "Thorn", "Blackwater", "Longstride", "Crow", "Marsh", "Tanner", "Fletcher", "Hale", "Underhill", "Ash", "Holloway", "Pike", "Stone", "Fenn",
  "Barrow", "Lightfoot", "Wade", "Rook", "Harrow", "Sparrow", "Kettle", "Oakes", "Tallow", "Drake", "Winter", "Coldwell", "Brook", "Hazel", "Starling"];

/** Where they come from: the island's towns, or (the last four) over the water. */
export const FROM = ["Millbrook", "Ashford", "Hillcrest", "Gullhaven", "Aldermouth", "Carrow", "Saltmere", "Winterbourne", "Highcross"];

/** A place kept for a visitor at an inn, as "<map>/<spot>": their seat in the tavern, their bed,
 *  and where they take a turn about the town. Nobody else's day uses the seat or the bed. */
export interface Place {
  seat: string;
  bed: string;
  walk: string;
  /** Only for those who come about a notice of the player's (company/notices.ts). */
  kept?: true;
}

export interface Inn {
  /** Who keeps it (a person id): their death-fees go to them. */
  keeper: string;
  /** Copper for a bed: once for the player, who has it any night after (people/inn.ts), and a head
   *  each night for their company's people. */
  bed: number;
  places: Place[];
  /** How common each rank is among those who stay there. */
  ranks: Record<Rank, number>;
  /** Callings seen there more (or less) than elsewhere: their weight is multiplied by this. */
  callings?: Partial<Record<CallingId, number>>;
}

/** The inns people for hire stay at and hire out from. Cheap beginners are common and experts
 *  rare and dear, the more so the smaller the town: go to the city for a master. */
export const INNS: Record<string, Inn> = {
  millbrook: {
    keeper: "maud",
    bed: 3,
    places: [
      { seat: "int_hall/guest_a", bed: "int_hall_chambers/guest_bed_a", walk: "vale_03/square" },
      { seat: "int_hall/guest_b", bed: "int_hall_chambers/guest_bed_b", walk: "vale_03/well" },
      { seat: "int_hall/guest_c", bed: "int_hall_chambers/guest_bed_c", walk: "vale_03/market" },
      { seat: "int_hall/guest_d", bed: "int_hall_chambers/guest_bed_d", walk: "vale_03/market", kept: true },
      { seat: "int_hall/guest_e", bed: "int_hall_chambers/guest_bed_e", walk: "vale_03/square", kept: true },
    ],
    ranks: { green: 78, able: 20, seasoned: 2, master: 0 },
    callings: { labourer: 2, woodcutter: 1.5, scholar: 0.5, forager: 2, cook: 1.5 },
  },
  holly_bush: {
    keeper: "wigmund",
    bed: 3,
    places: [
      { seat: "int_holly_bush/guest_a", bed: "int_holly_bush_chambers/guest_bed_a", walk: "hollin_wood/inn_yard" },
      { seat: "int_holly_bush/guest_b", bed: "int_holly_bush_chambers/guest_bed_b", walk: "hollin_wood/hill_road" },
      { seat: "int_holly_bush/guest_c", bed: "int_holly_bush_chambers/guest_bed_c", walk: "hollin_wood/inn_yard" },
      { seat: "int_holly_bush/guest_d", bed: "int_holly_bush_chambers/guest_bed_d", walk: "hollin_wood/hill_road", kept: true },
      { seat: "int_holly_bush/guest_e", bed: "int_holly_bush_chambers/guest_bed_e", walk: "hollin_wood/inn_yard", kept: true },
    ],
    ranks: { green: 48, able: 38, seasoned: 13, master: 1 },
    callings: { wagon_guard: 2.5, poacher: 2, pedlar: 2.5, fisher: 0.4 },
  },
  ashford: {
    keeper: "leofric",
    bed: 4,
    places: [
      { seat: "int_ash_inn/guest_a", bed: "int_ash_inn_chambers/guest_bed_a", walk: "ashford/square" },
      { seat: "int_ash_inn/guest_b", bed: "int_ash_inn_chambers/guest_bed_b", walk: "ashford/market" },
      { seat: "int_ash_inn/guest_c", bed: "int_ash_inn_chambers/guest_bed_c", walk: "ashford/market_d" },
      { seat: "int_ash_inn/guest_d", bed: "int_ash_inn_chambers/guest_bed_d", walk: "ashford/market_d", kept: true },
      { seat: "int_ash_inn/guest_e", bed: "int_ash_inn_chambers/guest_bed_e", walk: "ashford/square", kept: true },
    ],
    ranks: { green: 45, able: 40, seasoned: 13, master: 2 },
    callings: { wagon_guard: 1.5, cook: 1.5, brewer: 1.5 },
  },
  gullhaven: {
    keeper: "ragna",
    bed: 3,
    places: [
      { seat: "int_gull_tavern/guest_a", bed: "int_gull_tavern/guest_bed_a", walk: "gullhaven/harbour" },
      { seat: "int_gull_tavern/guest_b", bed: "int_gull_tavern/guest_bed_b", walk: "gullhaven/square" },
      { seat: "int_gull_tavern/guest_c", bed: "int_gull_tavern/guest_bed_c", walk: "gullhaven/green" },
      { seat: "int_gull_tavern/guest_d", bed: "int_gull_tavern/guest_bed_d", walk: "gullhaven/green", kept: true },
      { seat: "int_gull_tavern/guest_e", bed: "int_gull_tavern/guest_bed_e", walk: "gullhaven/harbour", kept: true },
    ],
    ranks: { green: 45, able: 40, seasoned: 13, master: 2 },
    callings: { cutpurse: 1.5, sellsword: 1.5, fisher: 3 },
  },
  hillcrest: {
    keeper: "swithun",
    bed: 4,
    places: [
      { seat: "int_hill_inn/guest_a", bed: "int_hill_inn_chambers/guest_bed_a", walk: "hillcrest/square" },
      { seat: "int_hill_inn/guest_b", bed: "int_hill_inn_chambers/guest_bed_b", walk: "hillcrest/market" },
      { seat: "int_hill_inn/guest_c", bed: "int_hill_inn_chambers/guest_bed_c", walk: "hillcrest/market_c" },
      { seat: "int_hill_inn/guest_d", bed: "int_hill_inn_chambers/guest_bed_d", walk: "hillcrest/market_c", kept: true },
      { seat: "int_hill_inn/guest_e", bed: "int_hill_inn_chambers/guest_bed_e", walk: "hillcrest/square", kept: true },
    ],
    ranks: { green: 32, able: 40, seasoned: 23, master: 5 },
    callings: { hunter: 2, beast_caller: 2, forager: 1.5, fisher: 0.4 },
  },
  aldermouth: {
    keeper: "fulk",
    bed: 6,
    places: [
      { seat: "int_ald_inn/guest_a", bed: "int_ald_inn_chambers/guest_bed_a", walk: "aldermouth/square" },
      { seat: "int_ald_inn/guest_b", bed: "int_ald_inn_chambers/guest_bed_b", walk: "aldermouth/market_b" },
      { seat: "int_ald_inn/guest_c", bed: "int_ald_inn_chambers/guest_bed_c", walk: "aldermouth/harbour" },
      { seat: "int_ald_inn/guest_d", bed: "int_ald_inn_chambers/guest_bed_d", walk: "aldermouth/harbour", kept: true },
      { seat: "int_ald_inn/guest_e", bed: "int_ald_inn_chambers/guest_bed_e", walk: "aldermouth/square", kept: true },
    ],
    ranks: { green: 14, able: 32, seasoned: 36, master: 18 },
    callings: { labourer: 0.4, woodcutter: 0.4, scholar: 2, prizefighter: 1.5, brewer: 2, pedlar: 1.5 },
  },
};

/** How visitors come and go. */
export const STAYS = {
  /** Nights stayed, least and most, and by someone back from the player's party. */
  nights: [1, 7],
  back: [3, 5],
  /** The hours people set out in, and the hours they arrive in. */
  leaveHour: [8, 9.5],
  comeHour: [13, 20],
  /** A place stays empty at least this many hours, and now and then (this share of the time) a
   *  day longer. */
  gap: 4,
  slow: 0.2,
  /** Share of the places taken when a game begins. */
  full: 0.85,
  /** Game hours on the road for someone who leaves the party away from their inn. */
  travel: 3,
} as const;

/** A visitor's day, for each place at an inn (by its index), so that they are not all out at
 *  once: up, out for a turn about the town and back, and to bed. Otherwise they are in their
 *  seat, waiting for work. */
export const VISITOR_HOURS: { up: number; out: number; back: number; bed: number }[] = [
  { up: 6.5, out: 10, back: 12, bed: 22.5 },
  { up: 7, out: 13.5, back: 15.5, bed: 23 },
  { up: 7.5, out: 16.5, back: 18, bed: 23.5 },
];

// ------------------------------------------------------------------ gear

/** For each slot, the things one is picked from. */
export type Wardrobe = Partial<Record<Slot, string[]>>;

const POOR: Wardrobe = { body: ["woad_tunic", "madder_tunic"], legs: ["wool_hose", "linen_breeches", "madder_hose"], feet: ["pale_turnshoes"] };

const WORK: Wardrobe = { ...POOR, head: ["woollen_hood"], body: ["woad_tunic", "madder_tunic", "travellers_coat"], feet: ["pale_turnshoes", "hobnailed_boots"] };

/** Clothes and armour by the way someone fights, and by rank: a few of them are what one comes with (strangers.ts,
 *  dressFor). */
export const DRESS: Record<"work" | "plain" | "light" | "heavy" | "robes", Record<Rank, Wardrobe>> = {
  // For those who live by a trade.
  work: { green: WORK, able: WORK, seasoned: WORK, master: WORK },
  // For those who wear no armour by choice.
  plain: {
    green: POOR,
    able: { head: ["woollen_hood"], body: ["travellers_coat", "padded_gambeson"], hands: ["leather_gloves"], legs: ["leather_leggings"], feet: ["hobnailed_boots"] },
    seasoned: { head: ["leather_coif"], body: ["leather_jerkin"], hands: ["leather_bracers"], legs: ["leather_leggings", "padded_chausses"], feet: ["hobnailed_boots"] },
    master: { head: ["leather_helm"], body: ["leather_jerkin", "brigandine"], hands: ["brawlers_wraps"], legs: ["mail_chausses"], feet: ["mountain_boots"] },
  },
  // For the woods and the dark.
  light: {
    green: { ...POOR, head: ["woollen_hood"] },
    able: { head: ["woollen_hood", "leather_coif"], body: ["foresters_tunic", "leather_jerkin"], hands: ["archers_bracer"], legs: ["leather_leggings"], feet: ["riding_boots"] },
    seasoned: { head: ["leather_coif", "leather_helm"], body: ["leather_jerkin"], hands: ["leather_bracers", "archers_bracer"], legs: ["leather_leggings"], feet: ["poachers_boots", "huntsmans_boots"] },
    master: { head: ["owl_feather_hood", "leather_helm"], body: ["brigandine", "leather_jerkin"], hands: ["quickhand_gloves", "leather_bracers"], legs: ["shadow_hose", "leather_leggings"], feet: ["huntsmans_boots"] },
  },
  // For standing in front.
  heavy: {
    green: { ...POOR, head: ["leather_coif"], feet: ["pale_turnshoes", "riding_boots"] },
    able: { head: ["leather_helm", "kettle_hat"], body: ["padded_gambeson", "leather_jerkin"], hands: ["leather_bracers"], legs: ["padded_chausses", "leather_leggings"], feet: ["hobnailed_boots", "riding_boots"] },
    seasoned: { head: ["mail_coif", "bronze_helm", "kettle_hat"], body: ["rusted_hauberk", "brigandine"], hands: ["leather_bracers", "mail_gauntlets"], legs: ["mail_chausses", "padded_chausses"], feet: ["hobnailed_boots"] },
    master: { head: ["spangenhelm", "steel_helm"], body: ["brigandine", "lacquered_cuirass"], hands: ["bronze_vambraces", "plate_vambraces"], legs: ["scale_chausses", "bronze_greaves"], feet: ["iron_sabatons", "hobnailed_boots"] },
  },
  // For those who fight by magic.
  robes: {
    green: { ...POOR, head: ["woollen_hood"] },
    able: { head: ["woollen_hood"], body: ["travellers_coat"], hands: ["leather_gloves"], legs: ["wool_hose", "padded_chausses"], feet: ["riding_boots"] },
    seasoned: { head: ["scholars_cap", "woollen_hood"], body: ["mages_robe", "travellers_coat"], legs: ["padded_chausses"], feet: ["pilgrims_sandals", "riding_boots"] },
    master: { head: ["scholars_cap"], body: ["mages_robe"], hands: ["leather_gloves"], legs: ["padded_chausses"], feet: ["pilgrims_sandals"] },
  },
};

// ------------------------------------------------------------------ callings

export type CallingId = "labourer" | "apprentice" | "woodcutter" | "wagon_guard" | "sellsword" | "old_soldier" | "prizefighter"
  | "hunter" | "poacher" | "cutpurse" | "hedge_wizard" | "scholar" | "healer" | "beast_caller"
  | "cook" | "brewer" | "pedlar" | "fisher" | "forager";

export interface Calling {
  /** How common they are beside the other callings. */
  weight: number;
  /** What they are called, at each rank the calling has. */
  title: Partial<Record<Rank, string>>;
  /** Only these builds (by kind). */
  builds?: SheetKey[];
  /** Their skills and schools of magic, as a share of their main level. */
  skills: Partial<Record<SkillId, number>>;
  schools?: Partial<Record<School, number>>;
  /** Spells they may know, easiest first: always the first, then the hardest they can cast. */
  spells?: SpellId[];
  /** For those who fight: the weapon they come with, by rank ("": their fists), and what goes in the other hand.
   *  Left out, they live by a trade, and fight only if they must, with what the player gives them. */
  main?: Partial<Record<Rank, string[]>>;
  off?: Partial<Record<Rank, string[]>>;
  dress: keyof typeof DRESS;
  gifts: Pick<GiftTaste, "love" | "like" | "dislike" | "hint">;
}

const FIGHTERS_TASTE: Calling["gifts"] = {
  love: ["@weapons", "@armour"], like: ["@drink", "@food", "@dishes"], dislike: ["@trinkets"],
  hint: "good steel, sound armour, and after that a full plate and something to wash it down.",
};
const WOODS_TASTE: Calling["gifts"] = {
  love: ["@hides", "@dishes"], like: ["@meat", "@food", "@drink"], dislike: ["@trinkets"],
  hint: "a good hide, or a hot dish somebody else cooked. I'm sick of my own.",
};
const BOOKISH_TASTE: Calling["gifts"] = {
  love: ["@trinkets", "@dishes"], like: ["@food", "@drink"], dislike: ["@weapons"],
  hint: "small bright things with a story to them, and a proper supper.",
};
const HUNGRY_TASTE: Calling["gifts"] = {
  love: ["@weapons", "@dishes"], like: ["@food", "@drink", "@armour"],
  hint: "anything hot to eat, or a blade of my own. I've never had either for long.",
};

const TRADES_TASTE: Calling["gifts"] = {
  love: ["@drink", "@armour"], like: ["@food", "@dishes", "@trinkets"], dislike: ["@weapons"],
  hint: "a drink at the end of the day, and something warm to wear to work in the morning.",
};

export const CALLINGS: Record<CallingId, Calling> = {
  labourer: {
    weight: 12, title: { green: "farmhand looking for better" },
    skills: { staff: 1, brawling: 1, foraging: 1, cooking: 0.6 },
    main: { green: ["quarterstaff", "shepherds_crook"] }, dress: "plain",
    gifts: HUNGRY_TASTE,
  },
  apprentice: {
    weight: 11, title: { green: "runaway apprentice" }, builds: ["adventurer_youth"],
    skills: { dagger: 1, stealth: 1 },
    main: { green: ["belt_knife", "poniard"] }, dress: "plain",
    gifts: HUNGRY_TASTE,
  },
  woodcutter: {
    weight: 7, title: { green: "woodcutter's hand", able: "woodcutter", seasoned: "forester" },
    skills: { axe: 1, woodcutting: 1.1, toughness: 0.6, brawling: 0.5 },
    main: { green: ["felling_axe"], able: ["hatchet", "felling_axe"], seasoned: ["woodsmans_axe", "bearded_axe"] }, dress: "plain",
    gifts: WOODS_TASTE,
  },
  wagon_guard: {
    weight: 9, title: { green: "wagoner's hand", able: "wagon guard", seasoned: "captain of wagons" },
    skills: { axe: 1, shield: 0.8, toughness: 0.7, trading: 0.6 },
    main: { green: ["felling_axe"], able: ["hatchet", "hand_axe"], seasoned: ["bearded_axe", "broad_axe"] },
    off: { able: ["wooden_buckler"], seasoned: ["painted_round_shield", "woodsmans_shield"] }, dress: "heavy",
    gifts: FIGHTERS_TASTE,
  },
  sellsword: {
    weight: 12, title: { green: "would-be sellsword", able: "sellsword", seasoned: "veteran sellsword", master: "master-at-arms" },
    skills: { sword: 1, shield: 0.8, toughness: 0.7, brawling: 0.4 },
    main: { green: ["rusty_falchion"], able: ["iron_falchion", "short_sword", "hunters_hanger"], seasoned: ["steel_sword", "long_sword"], master: ["duellists_sword", "long_sword"] },
    off: { able: ["wooden_buckler", "leather_buckler"], seasoned: ["iron_buckler", "painted_round_shield"], master: ["iron_rimmed_shield"] }, dress: "heavy",
    gifts: FIGHTERS_TASTE,
  },
  old_soldier: {
    weight: 6, title: { able: "discharged soldier", seasoned: "old campaigner", master: "champion of three wars" },
    builds: ["adventurer", "adventurer_big", "adventurer_elder", "adventurer_woman", "adventurer_matron"],
    skills: { greatsword: 1, toughness: 0.9, sword: 0.5, cooking: 0.6 },
    main: { able: ["ironwood_waster", "iron_greatsword"], seasoned: ["border_claymore", "old_two_hander"], master: ["two_handed_sword", "highland_claymore"] }, dress: "heavy",
    gifts: FIGHTERS_TASTE,
  },
  prizefighter: {
    weight: 5, title: { green: "fairground wrestler", able: "prizefighter", seasoned: "champion of the fairs" },
    builds: ["adventurer", "adventurer_big", "adventurer_woman", "adventurer_matron"],
    skills: { brawling: 1.2, toughness: 1 },
    main: { green: [""], able: [""], seasoned: [""] }, dress: "plain",
    gifts: FIGHTERS_TASTE,
  },
  hunter: {
    weight: 9, title: { green: "hunter's apprentice", able: "hunter", seasoned: "huntsman of many seasons", master: "famous shot" },
    skills: { bow: 1, skinning: 0.8, butchery: 0.8, foraging: 0.5, stealth: 0.5, cooking: 0.5 },
    main: { green: ["short_bow"], able: ["ash_flatbow", "hunting_bow"], seasoned: ["elm_longbow", "horn_bow"], master: ["yew_longbow", "composite_bow"] }, dress: "light",
    gifts: WOODS_TASTE,
  },
  poacher: {
    weight: 6, title: { green: "poacher, lately caught", able: "poacher, retired", seasoned: "gamekeeper turned out" },
    skills: { bow: 0.9, dagger: 0.7, stealth: 1.1, skinning: 0.6 },
    main: { green: ["short_bow"], able: ["ash_flatbow", "poachers_bow"], seasoned: ["poachers_bow", "deerstalkers_bow"] }, dress: "light",
    gifts: WOODS_TASTE,
  },
  cutpurse: {
    weight: 5, title: { green: "pickpocket, reformed", able: "knife for hire", seasoned: "duellist of the alleys" },
    skills: { dagger: 1, stealth: 1, brawling: 0.5, toughness: 0.3, trading: 0.5 },
    main: { green: ["poniard"], able: ["rondel_dagger", "misericorde"], seasoned: ["thiefs_stiletto", "serrated_dirk"] }, dress: "light",
    gifts: FIGHTERS_TASTE,
  },
  hedge_wizard: {
    weight: 7, title: { green: "wizard's pupil", able: "hedge-wizard", seasoned: "fire-caller", master: "master of fire" },
    skills: { staff: 0.4 }, schools: { fire: 1, energy: 0.6 },
    spells: ["spark", "magic_missile", "arcane_ward", "firebolt", "searing_dart", "ring_of_fire", "fireball", "immolate", "flame_shroud", "meteor"],
    main: { green: ["hazel_wand"], able: ["hazel_wand", "blackthorn_wand"], seasoned: ["blackthorn_wand"], master: ["magisters_staff"] }, dress: "robes",
    gifts: BOOKISH_TASTE,
  },
  scholar: {
    weight: 5, title: { green: "failed student", able: "wandering scholar", seasoned: "doctor of frost", master: "archmage in disgrace" },
    skills: { staff: 0.5, brewing: 0.6 }, schools: { frost: 1, energy: 0.6 },
    spells: ["frost_shard", "magic_missile", "chill", "binding", "ice_armour", "frost_nova", "ice_lance", "hailstorm", "glacial_prison", "blizzard"],
    main: { green: ["quarterstaff"], able: ["pilgrims_staff", "iron_shod_staff"], seasoned: ["apprentices_staff"], master: ["magisters_staff"] }, dress: "robes",
    gifts: BOOKISH_TASTE,
  },
  healer: {
    weight: 7, title: { green: "novice of the infirmary", able: "wandering healer", seasoned: "infirmarian", master: "healer to two courts" },
    skills: { staff: 0.6, foraging: 0.8, brewing: 0.8 }, schools: { healing: 1, energy: 0.3 },
    spells: ["mend", "soothe_wounds", "cleanse", "blessing_of_vigour", "healing_circle", "aegis", "greater_mend", "renewal"],
    main: { green: ["quarterstaff"], able: ["pilgrims_staff"], seasoned: ["friars_staff"], master: ["wardens_staff"] }, dress: "robes",
    gifts: BOOKISH_TASTE,
  },
  beast_caller: {
    weight: 4, title: { able: "beast-caller", seasoned: "hound-caller", master: "voice of the wild" },
    skills: { staff: 0.6, foraging: 0.7 }, schools: { summoning: 1, beasts: 1 },
    spells: ["grey_hound", "adders_bite", "bears_hide", "thorn_snare", "spider_kin", "shadow_cat", "hornet_swarm", "pack_of_hounds"],
    main: { able: ["hedge_witchs_staff", "shepherds_crook"], seasoned: ["hedge_witchs_staff"], master: ["hedge_witchs_staff"] }, dress: "robes",
    gifts: WOODS_TASTE,
  },
  // Those who live by a trade, and fight only if they must.
  cook: {
    weight: 7, title: { green: "kitchen hand", able: "cook", seasoned: "cook to three inns", master: "cook to the best tables" },
    skills: { cooking: 1.2, butchery: 0.8, dagger: 0.5, foraging: 0.4 },
    dress: "work",
    gifts: TRADES_TASTE,
  },
  brewer: {
    weight: 6, title: { green: "washer of bottles", able: "brewer of potions", seasoned: "travelling apothecary", master: "apothecary of renown" },
    skills: { brewing: 1.2, foraging: 0.6, staff: 0.5 },
    dress: "work",
    gifts: BOOKISH_TASTE,
  },
  pedlar: {
    weight: 6, title: { green: "pedlar's bag-carrier", able: "pedlar", seasoned: "travelling merchant", master: "merchant fallen on hard times" },
    skills: { trading: 1.2, staff: 0.6, toughness: 0.4 },
    dress: "work",
    gifts: TRADES_TASTE,
  },
  fisher: {
    weight: 7, title: { green: "mender of nets", able: "fisher", seasoned: "fisher of deep water", master: "fisher the whole coast talks of" },
    skills: { fishing: 1.2, dagger: 0.6, cooking: 0.5, toughness: 0.4 },
    dress: "work",
    gifts: TRADES_TASTE,
  },
  forager: {
    weight: 7, title: { green: "picker of berries", able: "forager", seasoned: "gatherer of rare herbs", master: "root-finder to the apothecaries" },
    skills: { foraging: 1.2, staff: 0.6, stealth: 0.6, brewing: 0.4 },
    dress: "work",
    gifts: WOODS_TASTE,
  },
};

// ------------------------------------------------------------------ tempers

export type TemperId = "blunt" | "cheerful" | "earnest" | "grand" | "weary";

export const TEMPERS: Record<TemperId, {
  weight: number;
  /** What they make of a stranger, how much they mind not being paid (CompanionDef.pride), and
   *  what they ask beside others as good. */
  opinion: number;
  pride: number;
  ask: number;
  /** What an innkeeper makes of them after a night or two (one is theirs). */
  word: [string, string];
  /** What it adds to how far they are to be counted on (RankDef.steady). */
  steady: number;
}> = {
  blunt: { weight: 3, opinion: 0, pride: 1.4, ask: 1, word: ["steady; says little, and means it", "straight as a rule, and about as soft"], steady: 0.05 },
  cheerful: { weight: 3, opinion: 8, pride: 0.7, ask: 1, word: ["good company; sings on the stairs", "up before the hens, and tells them so"], steady: 0 },
  earnest: { weight: 3, opinion: 4, pride: 0.6, ask: 0.92, word: ["willing; washes the cup after", "honest to a fault, and frets about it"], steady: 0.07 },
  grand: { weight: 2, opinion: 0, pride: 1.3, ask: 1.15, word: ["able, to hear it told", "asked for the better pillow, and got it"], steady: -0.05 },
  weary: { weight: 2, opinion: -2, pride: 1, ask: 1, word: ["fond of a warm bed, but knows the work", "slow to rise; hasn't dropped anything yet"], steady: -0.1 },
};
