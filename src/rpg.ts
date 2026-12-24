// The player's role-playing side: purse, bag, worn gear, skills, level, and the stats that
// come from them (HP, attack, defence). Pure data and rules; the panel (panel.ts) shows it
// and the game (game.ts) feeds it combat, kills and loot. Saved by storage.ts.

import { type Ailment, type DamageKind, type Inflict, type WeaponKind } from "./defs";
import { AILMENTS } from "./data/combat";
import { WEAPONS } from "./data/weapons";
import { CHARTS } from "./data/charts";
import { MAX_ME, MAX_SCHOOL, MINOR_SHARE, SCHOOL_IDS, START_ME, type School, type SpellId, meNeed, meRegen, schoolNeed } from "./magic";
import { SCHOOLS, SPELLS } from "./data/spells";
import { FORAGE_TIME, forageDouble, forageSpoil } from "./forage";
import { FORAGE_ITEMS } from "./data/forage";
import { ANIMAL_NEEDS, DISH_GROUPS, type FedDef, MADE_ITEMS, primeDish } from "./dishes";
import { DISHES } from "./data/dishes";
import { type Draught, WRITTEN_RECIPES, effectCount, writtenName } from "./potions";
import { POTION_BASES, VARIANT_VALUE } from "./data/potions";
import { type Charm, charmLines, charmScore, type Edge, sumCharms } from "./gear";
import { GEAR_ITEMS } from "./data/gear";
import { DAY_PARTS, type DayPart, dayPart } from "./daytime";
import { ARROWS, BAGS, PROVISIONS, TOOLS, TROPHIES, WOOD_ITEMS } from "./data/items";
import { FISH, FISH_ITEMS } from "./data/fish";
import { MINERAL_ITEMS } from "./data/minerals";
import { FIXTURE_ITEMS } from "./data/fixtures";
import { MINING } from "./data/rocks";
import { PRIME_VALUE, carcassGoods } from "./data/carcass";
import { CHEST_CONTENTS } from "./data/chests";
import { treasureOf } from "./treasure";
import { CRAFT, type Gain, PACE, TRADE } from "./data/skills";
import { oreYield, scrapYield } from "./smelt";
import { cutChance, cutSecs, qualityOdds } from "./gemcut";
import { formOf, madeDef } from "./made";
import { makeChance, makeSecs } from "./making";
import { ENCHANTING } from "./data/enchanting";
import { AUTOSAVE, autosaved, writeRecords } from "./storage";

/** Coin values: everything is counted in copper and shown as gold, silver and copper. */
export const COPPER_PER_SILVER = 100;
export const SILVER_PER_GOLD = 100;
const COPPER_PER_GOLD = COPPER_PER_SILVER * SILVER_PER_GOLD;

export function splitCoins(copper: number): { gold: number; silver: number; copper: number } {
  return {
    gold: Math.floor(copper / COPPER_PER_GOLD),
    silver: Math.floor((copper % COPPER_PER_GOLD) / COPPER_PER_SILVER),
    copper: copper % COPPER_PER_SILVER,
  };
}

/** "1g 3s 4c", leaving out leading zero denominations. */
export function coinText(copper: number): string {
  const c = splitCoins(copper);
  const parts: string[] = [];
  if (c.gold) parts.push(`${c.gold}g`);
  if (c.silver) parts.push(`${c.silver}s`);
  if (c.copper || !parts.length) parts.push(`${c.copper}c`);
  return parts.join(" ");
}

// ------------------------------------------------------------------- items

/** Where things are worn. A ring goes on either hand: items say "ring", and are worn in
 *  "ring" or "ring2" (Hero.slotFor, fitsSlot). */
export type Slot = "head" | "neck" | "body" | "hands" | "legs" | "feet" | "main" | "off" | "ring" | "ring2";

export const SLOT_NAMES: Record<Slot, string> = {
  head: "Head", neck: "Neck", body: "Body", hands: "Hands", legs: "Legs", feet: "Feet",
  main: "Main hand", off: "Off hand", ring: "Ring", ring2: "Ring",
};

/** Whether an item can be worn in a slot (a ring in either ring slot). */
export function fitsSlot(def: ItemDef | undefined, slot: Slot): boolean {
  return !!def?.slot && (def.slot === slot || (def.slot === "ring" && slot === "ring2"));
}

export type Icon =
  | "sword" | "shield" | "helm" | "tunic" | "glove" | "legs" | "boot" | "ring" | "amulet"
  | "bread" | "potion" | "pouch" | "mug" | "cheese" | "horn" | "parcel" | "mail" | "cuirass" | "dagger" | "axe" | "pick" | "hammer" | "staff" | "greatsword" | "bow"
  | "rod" | "knife" | "fish" | "log" | "hide" | "meat" | "scroll" | "wand"
  | "herb" | "flower" | "berry" | "root" | "mushroom" | "sap" | "nut" | "bark"
  | "petals" | "bells" | "spike" | "umbel" | "daisy" | "puff" | "clover" | "leaf" | "moss" | "fern" | "stems" | "needles"
  | "seeds" | "grain" | "acorn" | "keys" | "bulb" | "apple" | "bracket" | "twig" | "resin" | "shell" | "weed"
  | "bowl" | "roast" | "plated_fish" | "skillet" | "pudding" | "porridge" | "pot" | "jar" | "trencher"
  | "arrows" | "satchel" | "chest"
  // Goods drawn as what they are (each with its `sort`, the general kind it counts as).
  | "tusk" | "claw" | "gem" | "eye" | "heart" | "scale" | "chitin" | "wing" | "snakeskin" | "toadskin" | "ear" | "tail"
  | "shackle" | "stone" | "rune" | "skein" | "jaws" | "bandage" | "vial" | "sac" | "crown" | "chalice"
  | "flask" | "charcoal" | "stave" | "timber" | "pelt" | "fleece" | "fowl" | "toad_legs" | "eel" | "flatfish" | "jerky"
  | "fish_slim" | "fish_deep" | "fish_spiny" | "fish_whiskered" | "fish_pike" | "fish_spotted" | "fish_sail" | "fish_barred" | "fish_plated"
  | "ore" | "ingot" | "rough" | "furnace" | "gemtable" | "anvil" | "bench" | "drawknife" | "enchtable"
  | "pie" | "letter" | "recipe" | "map" | "gobbet" | "bell" | "book";

/** Material recolours, each material's four toon bands dark to light (see recolourWith). */
export type Look = Record<string, string[]>;

export interface ItemDef {
  name: string;
  /** Where it is worn; items without a slot are carried (food, potions, trophies). */
  slot?: Slot;
  attack?: number;
  defense?: number;
  maxHp?: number;
  /** Eaten or drunk from the bag: restores this much HP, over `mends` seconds (food), or at
   *  once (`instant`: a healing potion). */
  heal?: number;
  /** Seconds food takes to mend its `heal` (MEAL_SECS when not given). Raw things are a
   *  quick mouthful; a cooked dish heals far more, for longer. */
  mends?: number;
  /** Heals at once when drunk, not over time as food does. */
  instant?: boolean;
  /** Ailments it ends when used (an antidote, poison; a bandage, bleeding). */
  cures?: Ailment[];
  /** Several to one bag square. */
  stacks?: boolean;
  /** Worth, in copper. */
  value: number;
  icon: Icon;
  /** What kind of thing it counts as, where its icon draws it as something more particular:
   *  a foraged good's kind (herb, flower, root...) for a bell or a bulb, "meat" for a fowl,
   *  "hide" for a pelt or a scale, "pouch" for a trophy (a tusk, an eye). The kitchen, gifts,
   *  bag's tabs and almanac go by it (`sortOf`), never by the icon. */
  sort?: Icon;
  /** How it shows on the explorer when worn: new colours for the sheet's materials. Only
   *  materials that belong to this slot's gear (see SLOT_MATERIAL); none means as drawn. */
  look?: Look;
  /** Added chance of a critical hit (weapons). */
  crit?: number;
  /** A weapon whose blows may leave an ailment (a wyvern's sting: poison). */
  inflicts?: Inflict;
  /** What kind of weapon it is (main hand): picks its animations and attack (defs.ts). */
  weapon?: WeaponKind;
  /** A tool a trade needs (fishing, skinning...), used from the bag or the hand. A dagger
   *  also serves as a knife and any axe as an axe; a rod must be in the hand (see Hero.hasTool). */
  tool?: Tool;
  /** The gear sheet drawn over the explorer when it is worn (a layer of the explorer's sheet,
   *  see SheetMeta.layers); with `look`, that layer is what gets recoloured. */
  layer?: string;
  /** Set up in a building of the player's, to work at (data/fixtures.ts): the landscape asset it stands as, and its craft. */
  fixture?: { asset: string; craft: SkillId };
  /** Made by the player (made.ts): whether an enchantment can still be tried on it. Nothing else has this, and nothing else can be enchanted. */
  enchantable?: boolean;
  /** There is magic in it that the player put there. */
  enchanted?: true;
  /** While it is worn, this spell can be cast from the hotbar, for a charge and no ME. Charges come back as a charged item's do. */
  casts?: Charged;
  /** Not for sale: no shop buys it (something a quest needs). */
  keep?: true;
  /** A scroll: reading it (a click in the bag) writes this spell into the book (magic.ts). */
  spell?: SpellId;
  /** A written recipe: reading it (a click in the bag) teaches how to make this dish or
   *  potion ("hunters_stew", "potion_embers") (recipes.ts, teachRecipe). */
  recipe?: string;
  /** A map of part of the island: reading it (a click in the bag) shows that part on the player's own (data/charts.ts). */
  chart?: string;
  /** A magic staff or wand: shoots a spell's bolt like a bow shoots an arrow, while it has
   *  charges (no ME, no book). Spent, it regains them slowly once left unused (Hero.charges). */
  charged?: Charged;
  /** A wand of travel: used (a click in the bag), it opens the map, and a place clicked there
   *  takes the player to it for a charge. Charges come back as a charged item's do. */
  travels?: Recharge;
  /** Gathered from a plant (forage.ts): plant lore, for selling and for potions. */
  forage?: true;
  /** A potion: drinking it puts its charm in force for a while (potions.ts, Draught). */
  draught?: Draught;
  /** ME it gives back over its `mends` seconds when eaten (a dish), as `heal` gives HP. */
  restoresMe?: number;
  /** Cooked in the pot (dishes.ts). */
  dish?: true;
  /** A dish's good for a while after eating it (Hero.fed). */
  fed?: FedDef;
  /** Bait: used (a click in the bag), it raises fishing by `level` for `secs` (Hero.bait). */
  bait?: { level: number; secs: number };
  /** An arrow: a bow looses one from the bag a shot (Hero.nock). `damage` is added to the
   *  bow's; `kind` is what it harms by (pierce if not given); it may leave `inflicts`. */
  ammo?: Ammo;
  /** Magic it works while worn (gear.ts): added up over everything worn. */
  charm?: Charm;
  /** A weapon's own magic (gear.ts): banes, extra harm, bursts, cleaving, breaking. */
  edge?: Edge;
  /** Icon colour. */
  tint: string;
  text: string;
}

/** What an arrow adds to a bow's shot. */
export interface Ammo {
  damage?: number;
  kind?: DamageKind;
  inflicts?: Inflict;
}

/** A charged item's magic: the spell it shoots (a bolt), how many charges it holds, the
 *  seconds it must be left unused before it starts to recharge, and the seconds each charge then
 *  takes. `power` scales the spell's damage. */
export interface Charged extends Recharge {
  spell: SpellId;
  power?: number;
}

/** How many charges an item holds, the seconds it must be left unused before it starts to
 *  recharge, and the seconds each charge then takes. */
export interface Recharge {
  charges: number;
  rest: number;
  recharge: number;
}

/** An item's charges, if it has any (a charged staff or wand, a wand of travel, an enchanted ring). */
export function chargesOf(id: string): Recharge | undefined {
  const d = ITEMS[id];
  return d?.charged ?? d?.travels ?? d?.casts;
}

/**
 * Which of the explorer sheet's materials each slot's gear recolours. Slots not listed have
 * nothing on the sprite to show (no helmet or shield is drawn); see sprite_generator for the
 * materials. Every material belongs to one piece of the outfit, so the swap is exact.
 */
export const SLOT_MATERIAL: Partial<Record<Slot, string[]>> = {
  body: ["tunic"],    // the tunic and its sleeves
  legs: ["hose"],
  feet: ["shoes"],
};

/** The slots whose items can be layers, in the order merged (layers.ts keeps the nearest
 *  pixel of any; the order only settles exact ties). */
/** The explorer's shoulder cape: a layer of its own, so armour can be worn without it. */
export const CAPE_LAYER = "cape";
/** The explorer's hair: a layer of its own, so headgear sits on a bare head with none poking
 *  through. */
const HAIR_LAYER = "hair";

const LAYER_ORDER: Slot[] = ["legs", "body", "hands", "head", "main", "off"];

const SKIN = ["#8f4f3f", "#c47f5d", "#e8ad80", "#f7d0a6"];
/** How a slot looks with nothing in it: a plain linen shirt, bare legs and feet. */
const BARE: Partial<Record<Slot, Look>> = {
  body: { tunic: ["#7d7360", "#a89c80", "#cfc3a3", "#ebe2c8"] },
  legs: { hose: SKIN },
  feet: { shoes: SKIN },
};

/** The kinds of things there are tools for. */
export type Tool = "rod" | "knife" | "axe" | "pick" | "hammer" | "drawknife";

export const ITEMS: Record<string, ItemDef> = {
  // The everyday things (data/items.ts), in the order the almanac and the shops list them.
  ...ARROWS,
  ...BAGS,
  ...PROVISIONS,
  // Scrolls: each writes a spell into the book when read (and is used up).
  ...scrolls(),
  // Recipes: each teaches a dish or a potion when read (and is used up).
  ...recipeItems(),
  // Maps of the island: each shows a part of it on the player's own when read (and is used up).
  ...chartItems(),
  ...TROPHIES,
  ...TOOLS,
  ...FISH_ITEMS,
  // Ore, ingots and gems, rough and cut (data/minerals.ts).
  ...MINERAL_ITEMS,
  ...FIXTURE_ITEMS,
  ...WOOD_ITEMS,
  // Meat and hides from carcasses, each with its prime grade (data/carcass.ts).
  ...carcassGoods(),
  // Plants (foraging): roots, leaves, flowers, berries, saps, fungi (data/forage.ts).
  ...FORAGE_ITEMS,
  // Cooked and brewed (data/dishes.ts, data/potions.ts; the rules are in recipes.ts).
  ...MADE_ITEMS,
  // Every weapon, piece of armour and jewellery (data/weapons.ts, armour.ts, jewellery.ts).
  ...GEAR_ITEMS,
};
/** Is it the id of something the player made (made.ts)? (Here, as ITEMS is read while made.ts may still be loading.) */
export function isMade(id: string): boolean {
  return id.startsWith("made:");
}
/** What the player makes is not listed: its id says what it is, and its definition is worked out from it (made.ts). Lists
 *  of all items never see these. */
Object.setPrototypeOf(ITEMS, new Proxy({}, {
  get: (_, id) => (typeof id === "string" && isMade(id) ? madeDef(id) : undefined),
  has: (_, id) => typeof id === "string" && isMade(id) && !!madeDef(id),
}));

/** The player's bag has no limit: it shows at least this many squares, and always a row of
 *  empty ones at its end (Hero.tidy), growing a row as the last is taken. */
export const BAG_SIZE = 24;
/** The bag grows and shrinks a row of this many squares at a time: the wide bag's row (the panel's
 *  columns), shown as two when a chest or kit narrows it. */
export const BAG_ROW = 12;
/** The Equip squares under the gear: main-hand items kept ready, gone round by the hotbar's
 *  hand list and Q (Hero.ready). Not in the bag, so never offered to a shop. */
export const READY_SIZE = 4;
/** Said when something not for the main hand is put in an Equip square. */
export const NOT_READY: Note = { text: "Only what is held in the main hand goes in Equip" };
/** The Arrows squares under Equip: the sheaves a bow shoots from, a kind to a square (Hero.arrows).
 *  Not in the bag, so never offered to a shop. */
export const ARROWS_SIZE = 4;
/** Said when something else is put in an Arrows square. */
export const NOT_ARROWS: Note = { text: "Only arrows go there" };

/** What kind of thing an item counts as (its `sort`, else its icon). */
export function sortOf(d: ItemDef): Icon {
  return d.sort ?? d.icon;
}

export interface Stack {
  id: string;
  qty: number;
}

// ------------------------------------------------------------------ skills

export type SkillId =
  | "sword" | "greatsword" | "axe" | "dagger" | "staff" | "bow" | "brawling"
  | "shield" | "toughness" | "stealth" | "riding"
  | "fishing" | "woodcutting" | "mining" | "smelting" | "gemcutting" | "smithing" | "bowyery" | "enchanting" | "butchery" | "skinning" | "foraging"
  | "cooking" | "brewing" | "trading";

export interface SkillDef {
  name: string;
  /** Where the panel lists it. */
  group: "weapons" | "body" | "trades";
  /** How it is trained. */
  train: string;
  /** What its level gives, at that level. */
  effect: (level: number) => string;
  /** A trade: starts unknown (level 0) until someone teaches it; who, for the panel. */
  taughtBy?: string;
  /** Known from the start, and listed from the start (not only once practised). */
  known?: true;
  /** Who gives lessons that raise it (the `boost` effect), for the panel. */
  lessons?: string;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;
/** The same to a tenth, for what grows by less than 1% a level. */
const pct1 = (n: number) => `${Math.round(n * 1000) / 10}%`;
/** What a level of a skill gives of something in data/skills.ts. */
export function gain(g: Gain, level: number): number {
  return Math.min(g.most, g.per * level);
}
/** Chances with a few of a craft's forms, easy to hard: of a metal, or as they come. */
const makingEffect = (forms: string[], metal: string | null, l: number) => {
  const plans = forms.map((form) => ({ form, stuff: metal ?? formOf(form)!.stuffs[0], gems: [] }));
  return `${plans.map((p) => `${formOf(p.form)!.name} ${pct1(makeChance(p, l))}`).join(", ")}${metal ? ` in ${metal}` : ""}; the first in ${makeSecs(plans[0], l).toFixed(0)}s`;
};
const craftEffect = (more: string, better: string) => (l: number) =>
  `${more} ${pct1(gain(CRAFT.extra, l))}, an ingredient left over ${pct1(gain(CRAFT.saved, l))}, ${better} ${pct1(gain(CRAFT.better, l))}`;
const weaponSkill = (name: string): SkillDef => ({
  name, group: "weapons", train: "Use it",
  effect: (l) => `+${pct(weaponDamage(l) - 1)} damage, +${pct(weaponRate(l) - 1)} attack speed`,
});

export const SKILLS: Record<SkillId, SkillDef> = {
  sword: weaponSkill("Sword"),
  greatsword: weaponSkill("Two-Handed Sword"),
  axe: weaponSkill("Axe"),
  dagger: weaponSkill("Dagger"),
  staff: weaponSkill("Staff"),
  bow: weaponSkill("Bow"),
  brawling: weaponSkill("Brawling"),
  shield: { name: "Shield", group: "body", train: "Take blows with a shield", effect: (l) => `${pct(blockChance(l))} chance to block, a blocked blow does ${pct(1 - BLOCK_STOPS)}` },
  toughness: {
    name: "Toughness", group: "body", train: "Take blows",
    lessons: "Wystan in Millbrook, Dunstan in Ashford, Captain Edric in Hillcrest, Sergeant Wymar in Aldermouth",
    effect: (l) => `+${toughnessHp(l)} max HP`,
  },
  riding: {
    name: "Riding", group: "body", train: "Ride (click a riding horse; X to get down)", taughtBy: "Hob, the groom at the Millbrook paddock; Osgod, a farmer by Aldermouth",
    lessons: "Osgod, by Aldermouth",
    effect: (l) => `Ride ${pct(rideScale(l) - 1)} faster`,
  },
  stealth: {
    name: "Stealth", group: "body", train: "Sneak about", taughtBy: "Ailith, a huntress in Millbrook; Dodda, the Aldermouth ratcatcher",
    lessons: "Dodda, in Aldermouth",
    effect: (l) => `Noticed ${Math.round((1 - stealthScale(l)) * 100)}% less far while sneaking`,
  },
  fishing: {
    name: "Fishing", group: "trades", train: "Fish (hold a rod, click water)", taughtBy: "Edwin, an old fisherman at the Millbrook dock; Alnoth in Ashford; Rowena in Hillcrest; Aelfwine in Gullhaven; Gerard in Aldermouth",
    lessons: "Aelfwine in Gullhaven, Gerard in Aldermouth",
    effect: (l) => `Casts ${castReach(l).toFixed(1)} m, bites ${pct(1 - workScale("fishing", l))} sooner, ${strikeWindow(l).toFixed(2)}s to strike, lands ${pct(fishLand(l))}${l >= FISH.at(-1)!.min ? "" : `; ${FISH.find((f) => f.min > l)!.name.toLowerCase()} from level ${FISH.find((f) => f.min > l)!.min}`}`,
  },
  woodcutting: {
    name: "Woodcutting", group: "trades", train: "Chop trees (click one with an axe)", taughtBy: "Godric, a woodcutter in Greystone Pines; Hubert, a carpenter in Aldermouth",
    lessons: "Hubert, in Aldermouth",
    effect: (l) => `A load in ${(CHOP_TIME * workScale("woodcutting", l)).toFixed(1)}s, timber ${pct(timberChance(l))}${l >= YEW_MIN ? `, yew staves ${pct(yewChance(l))}` : `; yew staves from level ${YEW_MIN}`}`,
  },
  mining: {
    name: "Mining", group: "trades", train: "Mine boulders (click one with a pickaxe)", taughtBy: "Brand, the Ashford mason; Gamel, a Hillcrest hedger; Wace, the Aldermouth lamplighter",
    lessons: "Brand, Gamel and Wace",
    effect: (l) => `A strike in ${(MINING.secs * workScale("mining", l)).toFixed(1)}s, finds something in plain rock ${pct(mineFind(l))}; rarer things and bigger gems with practice`,
  },
  smelting: {
    name: "Smelting", group: "trades", train: "Smelt ore, melt down metal or strike coin at a furnace of your own",
    taughtBy: "Cynric, the charcoal burner in Greystone Pines; Juliana, the armourer's wife in Ashford; Hawise, the weaponsmith's wife in Hillcrest; Sibyl, the swordsmith's wife in Aldermouth",
    lessons: "Juliana, Hawise and Sibyl",
    effect: (l) => `${pct1(oreYield(l))} of the metal out of ore, ${pct1(scrapYield(l))} out of old metal, in ${pct1(workScale("smelting", l))} of the time`,
  },
  gemcutting: {
    name: "Gem Cutting", group: "trades", train: "Cut rough gems at a table of your own",
    taughtBy: "Ysolde, the net-maker in Gullhaven; Emma, the mayor's wife in Hillcrest; Simon, the banker's clerk in Aldermouth",
    lessons: "Ysolde, Emma and Simon",
    effect: (l) => `A stone in ${cutSecs(l).toFixed(1)}s; a small onyx cut ${pct1(cutChance({ gem: "onyx", carats: 1 }, l))}, a big diamond ${pct1(cutChance({ gem: "diamond", carats: 12 }, l))}; cut fine ${pct1(qualityOdds(l).fine)}`,
  },
  smithing: {
    name: "Smithing", group: "trades", train: "Forge things at an anvil of your own, hammer in hand",
    taughtBy: "Osric, the Millbrook smith; Ralf, the weaponsmith's journeyman in Ashford; Baldric, the weaponsmith in Hillcrest",
    lessons: "Ralf, Baldric and Bartholomew, the armourer in Aldermouth",
    effect: (l) => makingEffect(["dagger", "long_sword", "breastplate"], "iron", l),
  },
  bowyery: {
    name: "Bowyery", group: "trades", train: "Make staves, bows and arrows at a bowyer's bench of your own, drawknife in hand",
    taughtBy: "Hereward, the boatman in Ashford; Ailward, the bowyer in Hillcrest; Hamon, the bowyer in Aldermouth",
    lessons: "Hereward, Ailward and Hamon",
    effect: (l) => makingEffect(["walking_staff", "hunting_bow", "longbow"], null, l),
  },
  enchanting: {
    name: "Enchanting", group: "trades", train: "Lay spells and buffs on things you have made, at a table of your own",
    taughtBy: "Ebba, a wise old widow in Ashford; Matilda, the harbourmaster's wife in Gullhaven; Wido, the mage's apprentice in Aldermouth",
    lessons: "Ebba, Matilda and Aelfgifu, the mage of Aldermouth",
    effect: (l) => `+${pct1(ENCHANTING.chance.level * l)} on the chance of any enchantment; the rest is the school, the stones and what the thing is made of`,
  },
  butchery: {
    name: "Butchery", group: "trades", train: "Butcher carcasses (click one with a knife)", taughtBy: "Ailith in Millbrook; the butchers Hamo (Ashford), Roger (Hillcrest) and Herbert (Aldermouth)",
    lessons: "Hamo, Roger and Herbert, the butchers",
    effect: (l) => `${pct(meatShare(l))} of the meat in ${(DRESS_TIME * workScale("butchery", l)).toFixed(1)}s, prime cuts ${pct(primeChance(l))}`,
  },
  skinning: {
    name: "Skinning", group: "trades", train: "Skin carcasses (click one with a knife)", taughtBy: "Ailith in Millbrook; Hamo in Ashford; Wybert, Hillcrest's forester; Drogo, the Aldermouth tanner",
    lessons: "Wybert in Hillcrest, Drogo in Aldermouth",
    effect: (l) => `Hide saved ${pct(hideChance(l))} in ${(DRESS_TIME * workScale("skinning", l)).toFixed(1)}s, fine hides ${pct(primeChance(l))}`,
  },
  foraging: {
    name: "Foraging", group: "trades", known: true, train: "Gather plants (click a flower, herb, shrub or tree)",
    lessons: "Ailith the huntress, Hedda the weaver, Gilbert the pedlar, and Godgifu the Aldermouth herbalist",
    effect: (l) => `A small plant in ${(FORAGE_TIME.small * workScale("foraging", l)).toFixed(1)}s, spoiled ${pct(forageSpoil(l))}, two at once ${pct(forageDouble(l))}; the rarer parts come with practice`,
  },
  cooking: {
    name: "Cooking", group: "trades", known: true, train: "Cook (K, or the book's Cooking tab)",
    lessons: "Maud in Millbrook, Edith in Ashford, Ragna in Gullhaven, Elfleda in Hillcrest, Petronel in Aldermouth, and Aediva at the Holly Bush",
    effect: craftEffect("An extra portion", "a prime dish from plain things"),
  },
  brewing: {
    name: "Brewing", group: "trades", known: true, train: "Brew potions (K, or the book's Cooking tab)",
    lessons: "The apothecaries Elfric (Ashford), Gisela (Hillcrest) and Aelred (Aldermouth)",
    effect: craftEffect("An extra potion", "a stronger potion"),
  },
  trading: {
    name: "Trading", group: "trades", known: true, train: "Sell things",
    lessons: "Gilbert the pedlar, and Hugo the Aldermouth wine-merchant",
    effect: (l) => `Pay ${pct1(gain(TRADE.share, l))} less, and be paid ${pct1(gain(TRADE.share, l))} more`,
  },
};

/** The chance a strike finds anything in plain rock on poor ground. */
function mineFind(level: number): number {
  return Math.min(MINING.find.most, MINING.find.base + MINING.find.per * level);
}

/** The skill each kind of weapon trains and draws on. */
export const WEAPON_SKILL: Record<WeaponKind, SkillId> = {
  // A wand is held and thrust like a dagger (its skill only paces the thrust; its bolts are
  // magic and train nothing).
  sword: "sword", greatsword: "greatsword", axe: "axe", dagger: "dagger", staff: "staff", bow: "bow", wand: "dagger", fist: "brawling",
  // Swung like an axe.
  pick: "axe", hammer: "axe",
};

function freshSchools(): Record<School, { level: number; xp: number }> {
  return Object.fromEntries(SCHOOL_IDS.map((id) => [id, { level: 1, xp: 0 }])) as Record<School, { level: number; xp: number }>;
}

function freshSkills(): Record<SkillId, { level: number; xp: number }> {
  const out = {} as Record<SkillId, { level: number; xp: number }>;
  for (const [id, def] of Object.entries(SKILLS) as [SkillId, SkillDef][]) out[id] = { level: def.taughtBy ? 0 : 1, xp: 0 };
  return out;
}

export const MAX_SKILL = 50;
/** Practice needed to go from a skill level to the next. */
export function skillNeed(level: number): number {
  return Math.round(10 * Math.pow(level, 1.5));
}
/** Stealth is taught: unknown (level 0) it gives nothing. */
function stealthScale(level: number): number {
  return Math.max(0.4, 1 - 0.03 * level);
}
function toughnessHp(level: number): number {
  return level * 6;
}
/** Health does not come back by itself: food mends it for a while after eating (its `mends`
 *  seconds, this when not given; a potion heals at once), and a night's sleep mends all of it. */
export const MEAL_SECS = 20;

/** How an item heals, for its tooltip and the note on eating: "40 HP", "80 HP over 60s". */
export function healText(def: ItemDef): string {
  return def.instant || def.draught ? `${def.heal ?? 0} HP` : `${def.heal ?? 0} HP over ${def.mends ?? MEAL_SECS}s`;
}
/** How much faster a horse goes under a practised rider: 1% a level, up to 40%. */
function rideScale(level: number): number {
  return Math.min(1.4, 1 + 0.01 * (level - 1));
}
/** A riding horse's speed at a walk and at a gallop, m/s, under a new rider. */
export const RIDE_SPEED = { walk: 1.8, run: 6.2 };
/** A weapon skill's damage multiplier: 3% a level. */
function weaponDamage(level: number): number {
  return 1 + 0.03 * (level - 1);
}
/** A weapon skill's attack speed multiplier: 0.8% a level. */
function weaponRate(level: number): number {
  return 1 + 0.008 * (level - 1);
}
/** A blocked blow loses this share of its damage. */
export const BLOCK_STOPS = 0.6;
/** The share of a heavy blow it stops (AttackDef.heavy), and how much harder a critical blow lands. */
export const BLOCK_STOPS_HEAVY = 0.5;
export const CRIT_HARM = 1.75;
function blockChance(level: number): number {
  return Math.min(0.45, 0.05 + 0.01 * (level - 1));
}

/**
 * Practice for one swing or shot with a weapon skill at `level`. Swinging at nothing teaches
 * the first few levels; then hitting peaceful creatures a few more; past that only foes,
 * the harder the better (their kill XP is their `challenge`), and a foe much weaker than the
 * skill teaches little. Past a challenge of 100 it grows with the square root, so the
 * mightiest foes (wyvern, dragon) do not give a level a blow.
 */
export function weaponPractice(level: number, what: "air" | "tame" | "foe", challenge = 0): number {
  if (what === "air") return level < 4 ? 3 : 0.05;
  if (what === "tame") return level < 8 ? 6 : 0.4;
  const full = 4 + (challenge <= 100 ? 0.8 * challenge : 8 * Math.sqrt(challenge));
  return level > challenge ? full * Math.max(0.15, challenge / level) : full;
}

// ------------------------------------------------------------------ trades

/** How long a trade's work takes at a level, as a share of the base time: shorter with
 *  practice, down to a floor (PACE in data/skills.ts). */
export function workScale(skill: keyof typeof PACE, level: number): number {
  const { per, least } = PACE[skill];
  return Math.max(least, 1 - per * (level - 1));
}

/**
 * The kinds of water to fish, each with fish of its own. A map's rivers, lakes and swamps say
 * which they are (`fish` in maps/*.toml); otherwise a fordable river is a brook, a wider one
 * a river, a swamp a marsh, and the sea border the sea.
 */
export type Waters = "lake" | "river" | "brook" | "marsh" | "estuary" | "sea";
export const WATERS: Waters[] = ["lake", "river", "brook", "marsh", "estuary", "sea"];

/**
 * Where in a water a fish lies. A cast finds out which of these its spot has (map.ts,
 * fishingSpot):
 *   deep     water at least DEEP_WATER deep (the middle of a lake, the sea off a dock)
 *   fast     a river's or brook's fast middle, away from its banks
 *   slack    a river's slow edge under the bank, or still water (a lake, a marsh)
 *   cover    the shade under a bridge or beside a dock
 *   meeting  where two waters meet: a brook into a river, a river into a lake or the sea
 *   out      well out from the bank, beyond the shallows
 */
export type Haunt = "deep" | "fast" | "slack" | "cover" | "meeting" | "out";
export const HAUNT_TEXT: Record<Haunt, string> = {
  deep: "deep water", fast: "fast water", slack: "slack and still water", cover: "the shade under bridges and docks",
  meeting: "where waters meet", out: "well out from the bank",
};
/** The same in a word or two. */
export const HAUNT_WORD: Record<Haunt, string> = {
  deep: "deep water", fast: "fast water", slack: "slack water", cover: "shade", meeting: "where waters meet", out: "well out",
};

/** How a kind of fish comes to the bait and takes it: the seconds it swims in over at the end
 *  of the wait (`come`), how long it nibbles before taking (`nibble`, seconds, least and most),
 *  its chance to skip the nibbling and grab the bait at once (`grab`), and to lose interest
 *  while nibbling (`leaves`). Its shadow under the water: `length` and `width` in metres, and
 *  `wag`, how much it wriggles as it swims (1 a usual fish, more an eel). */
export interface FishWays {
  come: number;
  nibble: [number, number];
  grab: number;
  leaves: number;
  length: number;
  width: number;
  wag: number;
}

/** A kind of fish (data/fish.ts, FISH): the level it starts biting at, its practice, how often
 *  it bites in each kind of water (a weight; not listed, never), the haunts it favours
 *  (multipliers on that weight where the cast's spot has them), the parts of the day it bites
 *  in (`when`, daytime.ts; not given, at any hour), and how it takes the bait. */
export interface FishDef {
  id: string;
  name: string;
  min: number;
  xp: number;
  where: Partial<Record<Waters, number>>;
  haunts?: Partial<Record<Haunt, number>>;
  when?: DayPart[];
  ways: FishWays;
}

/** Does a fish bite at an hour? (No `when`: at any hour.) */
export function bitesAt(f: FishDef, hour: number): boolean {
  return !f.when || f.when.includes(dayPart(hour));
}
/** When a fish bites, as folk say it: "at dawn and dusk", "by night", "at any hour". */
const PART_WORD: Record<DayPart, string> = { dawn: "at dawn", day: "by day", dusk: "at dusk", night: "by night" };
export function whenText(f: FishDef): string {
  const w = f.when ?? DAY_PARTS;
  if (w.length === DAY_PARTS.length) return "at any hour";
  if (w.length === 3) return `at any hour but ${PART_WORD[DAY_PARTS.find((p) => !w.includes(p))!].replace(/^(at|by) /, "")}`;
  const words = DAY_PARTS.filter((p) => w.includes(p)).map((p) => PART_WORD[p]);
  return words.length === 2 && words[0].startsWith("at ") && words[1].startsWith("at ") ? `${words[0]} and ${words[1].slice(3)}` : words.join(" and ");
}
/** Water this deep, metres, counts as deep (the `deep` haunt). */
export const DEEP_WATER = 1.8;
/** Out this far from the bank, metres, counts as well out (the `out` haunt). */
export const OUT_FROM_BANK = 6;

/** What a cast's spot is like (map.ts, fishingSpot). `waters` are the kinds of water there,
 *  the one the float is in first (two or more where waters meet); `offshore` is metres out
 *  from the nearest bank; `pressure` (0 to 1) how hard it has been fished lately. */
export interface FishingSpot {
  waters: Waters[];
  /** The names of the waters, as `waters`. */
  names: string[];
  depth: number;
  offshore: number;
  haunts: Haunt[];
  pressure: number;
}

/** Seconds waiting for a bite at level 1, at least and at most. */
export const FISH_WAIT: [number, number] = [6, 12];
/** How much a spot shortens (or, fished out, lengthens) the wait for a bite, as a share: out
 *  from the bank they come sooner, where waters meet and in the shade sooner still, and a
 *  spot fished hard goes quiet until it rests. */
export function biteScale(spot: FishingSpot): number {
  const h = (x: Haunt) => spot.haunts.includes(x);
  return (1 - Math.min(0.3, 0.035 * spot.offshore)) * (h("meeting") ? 0.7 : 1) * (h("cover") ? 0.8 : 1) * (1 + 2 * spot.pressure);
}
/** Chance a fish landed is a big one (the `prime_` grade, worth more): better with practice,
 *  further out, in deep water and where waters meet; less where they have been fished hard. */
export function bigChance(level: number, spot: FishingSpot): number {
  const h = (x: Haunt) => spot.haunts.includes(x);
  const c = 0.02 + 0.003 * (level - 1) + 0.01 * Math.min(12, spot.offshore) + (h("deep") ? 0.05 : 0) + (h("meeting") ? 0.08 : 0) + (h("cover") ? 0.03 : 0);
  return Math.min(0.4, c) * (1 - 0.8 * spot.pressure);
}
/** How much one catch adds to a spot's pressure, how far it reaches (metres), and how long it
 *  takes to rest (game hours, the time it falls to a third). */
export const FISH_PRESSURE = { catch: 0.1, reach: 8, rest: 6 };
/** Fish in a fishing ground, at least and at most. A ground is the water within FISH_REACH
 *  metres of where its first fish was caught; once that many have been caught there it is fished
 *  out for FISH_EMPTY real seconds, and then full again. A ground left alone for FISH_FORGET game
 *  hours fills up again too. */
export const FISH_STOCK: [number, number] = [6, 12];
export const FISH_REACH = 10;
export const FISH_EMPTY = 300;
export const FISH_FORGET = 24;

/** Each kind nibbles (the float bounces) for a while before it takes the bait, or grabs it at
 *  once, or loses interest: its `ways` (FishWays). Striking while it nibbles is too soon. */
/** Seconds to strike once the float goes under or is drawn away, by Fishing level. */
export function strikeWindow(level: number): number {
  return Math.min(1.3, 0.95 + 0.01 * (level - 1));
}
/** How far out a line can be cast, metres from where the player stands, by Fishing level:
 *  six at first, twelve by level 41. */
export function castReach(level: number): number {
  return Math.min(12, 6 + 0.15 * (level - 1));
}
/** Chance a fish not struck in time hooks itself anyway. */
export const LATE_LAND = 0.12;
/** Chance a bite struck in time is landed rather than lost; `quick` (0 to 1) is how early
 *  in the window the strike came. */
export function fishLand(level: number, quick = 0.5): number {
  return Math.min(0.97, 0.5 + 0.02 * (level - 1) + 0.2 * quick);
}
/** The fish that bite at a spot at a level, and how often (weights). Where waters meet, the
 *  fish of each come (the other waters' a little less), and a river running into the sea
 *  brings the estuary's. */
export function fishIn(spot: FishingSpot, level: number, hour: number): { f: FishDef; w: number }[] {
  const waters = [...spot.waters];
  if (waters.includes("sea") && (waters.includes("river") || waters.includes("brook")) && !waters.includes("estuary")) waters.push("estuary");
  const out: { f: FishDef; w: number }[] = [];
  for (const f of FISH) {
    if (f.min > level || !bitesAt(f, hour)) continue;
    let w = 0;
    waters.forEach((k, i) => (w = Math.max(w, (f.where[k] ?? 0) * (i === 0 ? 1 : 0.7))));
    if (!w) continue;
    for (const h of spot.haunts) w *= f.haunts?.[h] ?? 1;
    // A fish bites less often, relative to the rest, the longer the skill has been past it
    // (down to a quarter), so with practice the common fish give way to the better ones.
    out.push({ f, w: w * Math.max(0.25, 0.95 ** (level - f.min)) });
  }
  return out;
}

/** A fish for a bite at a spot at a level and hour, given a roll in [0, 1): the better kinds
 *  grow likelier with practice. Every water has something that bites at level 1 at any hour. */
export function pickFish(level: number, roll: number, spot: FishingSpot, hour: number): FishDef {
  const open = fishIn(spot, level, hour);
  let r = roll * open.reduce((n, o) => n + o.w, 0);
  for (const o of open) if ((r -= o.w) < 0) return o.f;
  return open[open.length - 1].f;
}

// Big fish: the prime grade of each, worth more and more filling.
for (const f of FISH) {
  const d = ITEMS[f.id];
  ITEMS[`prime_${f.id}`] = { ...d, name: `Big ${d.name}`, value: Math.round(d.value * PRIME_VALUE), heal: Math.round((d.heal ?? 0) * 1.5),
    text: `${d.text} A big one, the kind that gets talked about.` };
}

// Prime dishes: each dish that can take a prime cut or a big fish has a prime grade, made when
// one goes in (recipes.ts, cook), its good stronger (dishes.ts, primeFed).
for (const id of Object.keys(DISHES)) {
  const takes = Object.keys(DISHES[id].needs).some((k) => ANIMAL_NEEDS.includes(k) || !!ITEMS[`prime_${k}`]
    || !!DISH_GROUPS[k]?.items.some((i) => ITEMS[`prime_${i}`]));
  const d = takes ? primeDish(id) : null;
  if (d) ITEMS[`prime_${id}`] = d;
}

/** Seconds to cut one load of wood at level 1. */
export const CHOP_TIME = 6;
/** Loads a tree gives before it is cut out (for this visit). */
export const TREE_LOADS = 3;
const YEW_MIN = 12;
export function timberChance(level: number): number {
  return level < 3 ? 0 : Math.min(0.6, 0.1 + 0.02 * (level - 3));
}
export function yewChance(level: number): number {
  return level < YEW_MIN ? 0 : Math.min(0.5, 0.15 + 0.02 * (level - YEW_MIN));
}
/** Seconds to butcher or skin a carcass at level 1. */
export const DRESS_TIME = 5;
/** Share of a carcass's meat a butcher gets (the rest spoiled in the cutting). */
export function meatShare(level: number): number {
  return Math.min(1, 0.45 + 0.03 * (level - 1));
}
/** Chance a skinner gets the hide off whole (otherwise it is ruined). */
export function hideChance(level: number): number {
  return Math.min(0.95, 0.4 + 0.025 * (level - 1));
}
/** Chance a piece of meat or a hide is of the prime (fine) grade. */
export function primeChance(level: number): number {
  return level < 8 ? 0 : Math.min(0.6, 0.05 + 0.025 * (level - 8));
}

/** XP needed to go from a character level to the next. */
export function levelNeed(level: number): number {
  return 50 * level;
}

/** Max HP before levels: with Toughness 1 a new character has 30. */
const BASE_HP = 24;
const HP_PER_LEVEL = 10;
/** Attack with nothing in the main hand. */
const FIST_ATTACK = 3;
/** Defence D takes D / (D + DEFENSE_HALF) off every blow: half at DEFENSE_HALF. */
const DEFENSE_HALF = 30;
/** Chance of a critical hit without a weapon that adds to it. */
const BASE_CRIT = 0.12;

/** Saves from another version are discarded unless a migration converts them: bump this when
 *  items, slots, or skills change shape. Migrations are written only when a new version of the
 *  game is released (docs/architecture.md, Releases and save migrations). */
export const SAVE_VERSION = 36;

/** What happened, for the game to show (a floating line over the player). */
export interface Note {
  text: string;
  color?: string;
  big?: boolean;
}

/** Squares in the hotbar (hotbar.ts), used with the keys 1 to HOTBAR_SIZE. */
export const HOTBAR_SIZE = 8;

/** What a hotbar square holds: an item (food, drink, a potion), used from the bag, or a spell
 *  from the book (magic.ts), cast. */
export type HotbarEntry = { kind: "item"; id: string } | { kind: "spell"; id: SpellId };

/** A scroll item for each spell, `scroll_<spell>`, at its price (SpellDef.price). */
function scrolls(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const [id, def] of Object.entries(SPELLS) as [SpellId, (typeof SPELLS)[SpellId]][]) {
    out[`scroll_${id}`] = {
      name: `Scroll of ${def.name}`, value: def.price, stacks: true, icon: "scroll", tint: def.tint, spell: id,
      text: `Close-written words on scraped vellum. Read it to write ${SPELLS[id].name} into your book.`,
    };
  }
  return out;
}

/** What a dish's written recipe is worth, by what the dish is worth. */
export function dishRecipeWorth(dishValue: number): number {
  return Math.max(15, dishValue * 3);
}

/** A map to buy of each part of the island (data/charts.ts), `map_<id>`. */
function chartItems(): Record<string, ItemDef> {
  return Object.fromEntries(Object.entries(CHARTS).map(([id, c]): [string, ItemDef] =>
    [`map_${id}`, { name: c.name, value: c.price, stacks: true, icon: "map", tint: "#dcc89a", chart: id, text: c.text }]));
}

/** A written recipe for each dish and each potion, `recipe_<dish or potion>`: a cook's
 *  recipe for a dish, a brewer's for a potion. Priced at a few of what it makes (a dish's once
 *  the dish is priced: recipes.ts priceDishes). */
function recipeItems(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const [id, d] of Object.entries(DISHES)) {
    out[`recipe_${id}`] = {
      name: `Recipe: ${d.name}`, value: dishRecipeWorth(0), stacks: true, icon: "recipe", tint: "#d8c49a", recipe: id,
      text: `A cook's recipe, written out fair on a scrap of linen paper. Read it to learn how ${d.name} is made: what goes in the pot.`,
    };
  }
  for (const [id, b] of Object.entries(POTION_BASES)) {
    out[`recipe_potion_${id}`] = {
      name: `Recipe: ${b.name}`, value: Math.max(30, Math.round(b.value * (effectCount(b) > 1 ? 1.2 : 1.5))), stacks: true, icon: "recipe", tint: b.tint,
      recipe: `potion_${id}`,
      text: `A brewer's recipe in a crabbed hand, with notes in the margin. Read it to learn a way to brew ${b.name}.`,
    };
  }
  // One regular or strong recipe each, dearer by what it makes.
  for (const [id, r] of Object.entries(WRITTEN_RECIPES)) {
    const b = POTION_BASES[r.makes];
    out[`recipe_${id}`] = {
      name: `Recipe: ${writtenName(id)}`, value: Math.max(40, Math.round(b.value * VARIANT_VALUE[r.variant] * 2.5)), stacks: true, icon: "recipe", tint: b.tint,
      recipe: id,
      text: `A brewer's recipe, carefully set out, with the measures underlined. Read it to learn to brew ${r.variant === "strong" ? "a strong" : "a full-strength"} ${b.name}.`,
    };
  }
  return out;
}

/** Whether an item can go in the hotbar: something used from the bag at a click (to eat or
 *  drink, bait for the hook, a wand of travel). */
export function hotbarItem(id: string): boolean {
  const d = ITEMS[id];
  return !!(d?.heal || d?.draught || d?.cures || d?.bait || d?.travels || d?.casts);
}

export class Hero {
  name = "Explorer";
  /** Personal colours on the explorer's sheet (hair, skin, cape, clothes under any gear): a
   *  companion's own looks (party.ts). Not saved: it comes from who they are. */
  base: Look = {};
  /** Purse, in copper. */
  coins = 0;
  /** The bag's squares. The player's never fills (it grows, Hero.tidy); a companion's short
   *  one (party.ts) does. */
  bag: (Stack | null)[] = new Array(BAG_SIZE).fill(null);
  /** The Equip squares (READY_SIZE): main-hand items kept ready to take up (Hero.hold). */
  ready: (Stack | null)[] = new Array(READY_SIZE).fill(null);
  /** Spells from the book kept in the Equip squares, square by square: a square holds an item
   *  (`ready`) or a spell, never both. The player's only. */
  readySpells: (SpellId | null)[] = new Array(READY_SIZE).fill(null);
  /** The spell taken up from an Equip square, cast at a right click like a bow shoots: the hands
   *  are empty while it is held (see heldSpell). */
  handSpell: SpellId | null = null;
  worn: Partial<Record<Slot, string>> = {};
  /** Someone hired, in a fight: the Equip square of the weapon they have taken up in place of the one
   *  they hold (membermagic.ts, takeArms). Never the player's, and not saved. */
  drawn: number | null = null;
  /** Slots whose gear is the wearer's own, not the player's (someone hired: fitting.ts). */
  fixed: Slot[] = [];
  skills: Record<SkillId, { level: number; xp: number }> = freshSkills();
  level = 1;
  /** XP toward the next level. */
  xp = 0;
  /** The hotbar: what each square holds (the item stays when the bag runs out of it). */
  hotbar: (HotbarEntry | null)[] = new Array(HOTBAR_SIZE).fill(null);
  kills = 0;
  /** The spell book: every spell learned (magic.ts), in the order learned. */
  spells: SpellId[] = [];
  /** Magic energy: what is in hand now, the pool's own size (gear adds to it: maxMe), and
   *  practice toward a deeper one. */
  me = START_ME;
  ownMe = START_ME;
  meXp = 0;
  /** Spells in force on the wearer (a ward, a quickening, magic.ts `buff`): each one's charm,
   *  seconds left, and the spell. Not saved. */
  blessings: { spell: SpellId; charm: Charm; left: number }[] = [];
  private charmKey = "";
  private charmSum: Charm = {};
  /** Charged items (magic staffs, wands) not full, by item id: charges left (fractional while
   *  regaining them) and seconds since last used. Full ones have no entry. Two of the same
   *  item share theirs. */
  charges: Record<string, { left: number; idle: number }> = {};
  /** Each school of magic's level and practice toward the next (magic.ts). */
  schools: Record<School, { level: number; xp: number }> = freshSchools();
  /** Potions in force (dishes.ts, Draught), by their base: the potion drunk and seconds left. */
  potions: Record<string, { id: string; left: number }> = {};
  /** Food eaten and still mending: HP a second, ME a second, and seconds left. */
  /** What has been eaten and is still mending: HP (and ME) a second, seconds left, and the
   *  item eaten (none for a meal bought and eaten at an inn, or a healing spell's). */
  meals: { rate: number; me?: number; left: number; id?: string }[] = [];
  /** The last good meal eaten, while its good lasts (dishes.ts, FedDef): the dish, seconds left. */
  fed: { id: string; left: number } | null = null;
  /** Bait on the hook (an item's `bait`): fishing raised by `level` for `left` seconds. */
  bait: { id: string; level: number; left: number } | null = null;
  /** The Arrows squares (ARROWS_SIZE): stacks of arrows equipped for the bow. The player's bow
   *  shoots only from these; someone hired has plain ones of their own when theirs are empty. */
  arrows: (Stack | null)[] = new Array(ARROWS_SIZE).fill(null);
  /** The arrows chosen for the bow (an item with `ammo`), loosed first while any are equipped
   *  (Hero.nockable). */
  quiver: string | null = null;

  /** A new character's purse and kit. */
  static fresh(): Hero {
    const h = new Hero();
    h.coins = 27;
    h.worn = { main: "quarterstaff", body: "woad_tunic", feet: "riding_boots", legs: "wool_hose" };
    h.add("loaf_of_bread", 3);
    h.add("healing_potion", 2);
    h.hotbar[0] = { kind: "item", id: "healing_potion" };
    h.hotbar[1] = { kind: "item", id: "loaf_of_bread" };
    // Every traveller knows a hedge-wizard's first trick.
    h.spells = ["magic_missile"];
    h.hotbar[2] = { kind: "spell", id: "magic_missile" };
    return h;
  }

  // ------------------------------------------------------------- stats

  private sum(key: "attack" | "defense" | "maxHp"): number {
    let n = 0;
    for (const id of Object.values(this.gear)) n += (id && ITEMS[id]?.[key]) || 0;
    return n;
  }

  /** Everything worn, every spell and potion in force, and the good meal eaten add up to one
   *  charm (gear.ts). */
  get charm(): Charm {
    const fed = this.fedDef;
    const drunk = Object.values(this.potions).map((p) => p.id);
    const key = `${JSON.stringify(this.gear)}|${this.blessings.map((b) => b.spell).join()}|${fed ? this.fed!.id : ""}|${drunk.join()}`;
    if (key !== this.charmKey) {
      this.charmKey = key;
      const meal: Charm | undefined = fed && (({ secs: _, ...c }) => c)(fed);
      this.charmSum = sumCharms([
        ...Object.values(this.gear).map((id) => ITEMS[id ?? ""]?.charm), ...this.blessings.map((b) => b.charm), meal,
        ...drunk.map((id) => ITEMS[id]?.draught?.charm),
      ]);
    }
    return this.charmSum;
  }

  /** What is worn, with the weapon taken up (drawn) in hand: a shield is slung while it needs both. */
  get gear(): Partial<Record<Slot, string>> {
    const id = this.drawn === null ? undefined : this.ready[this.drawn]?.id;
    if (!id) return this.worn;
    const { weapon } = ITEMS[id];
    return { ...this.worn, main: id, ...(weapon && WEAPONS[weapon].twoHanded ? { off: undefined } : {}) };
  }

  /** Works something out as it is with the weapon of an Equip square in hand (null: what they hold). */
  holding<T>(drawn: number | null, run: () => T): T {
    const was = this.drawn;
    this.drawn = drawn;
    try {
      return run();
    } finally {
      this.drawn = was;
    }
  }

  /** The weapon for a foe at close quarters, or further off: what they hold if it is of that sort, else the
   *  best of that sort in their Equip squares (its square), else what they hold. */
  armFor(close: boolean): number | null {
    const armed = (id: string | undefined) => !!id && !!ITEMS[id]?.weapon;
    const suits = (id: string | undefined) => armed(id) && this.shootsWith(id!) !== close;
    const best = (fits: (id: string | undefined) => boolean) => this.ready.reduce<number | null>((a, s, i) =>
      (fits(s?.id) && (a === null || this.worth(s!.id) > this.worth(this.ready[a]!.id)) ? i : a), null);
    return suits(this.worn.main) ? null : best(suits) ?? (armed(this.worn.main) ? null : best(armed));
  }

  /** Has something to fight with, in hand or in the Equip squares. */
  get armed(): boolean {
    return !!this.worn.main || this.ready.some((s) => s && ITEMS[s.id]?.weapon);
  }

  /** The weapon in hand is broken. Returns what it was. */
  breakWeapon(): string {
    const id = this.gear.main!;
    if (this.drawn !== null && this.ready[this.drawn]) this.ready[this.drawn] = null;
    else delete this.worn.main;
    this.drawn = null;
    return id;
  }

  /** The magic of the weapon in hand, if it has any. */
  get edge(): Edge | undefined {
    return ITEMS[this.gear.main ?? ""]?.edge;
  }

  /** A spell in force: its charm for its seconds (cast again, it starts afresh). */
  bless(spell: SpellId, charm: Charm, seconds: number): void {
    this.blessings = this.blessings.filter((b) => b.spell !== spell);
    this.blessings.push({ spell, charm, left: seconds });
  }

  /** A night's sleep: every spell, potion, meal's good, food still mending and bait wears off
   *  (the sleeper's ailments go too: Game.wake). */
  sleep(): void {
    this.blessings = [];
    this.potions = {};
    this.fed = null;
    this.meals = [];
    this.bait = null;
  }

  /** Time passes for spells in force; spent ones go. */
  tickBlessings(dt: number): boolean {
    const n = this.blessings.length;
    for (const b of this.blessings) b.left -= dt;
    this.blessings = this.blessings.filter((b) => b.left > 0);
    return this.blessings.length !== n;
  }

  /** The pool of ME: its own, and what gear adds. */
  get maxMe(): number {
    return this.ownMe + (this.charm.maxMe ?? 0);
  }

  /** A school's level as it works now: its own and what gear adds, within MAX_SCHOOL. */
  school(id: School): number {
    return Math.min(MAX_SCHOOL, this.schools[id].level + (this.charm.schools?.[id] ?? 0));
  }

  get attack(): number {
    const weapon = this.gear.main ? 0 : FIST_ATTACK;
    return weapon + this.sum("attack");
  }

  /** The skill of the weapon in hand. */
  get weaponSkill(): SkillId {
    return WEAPON_SKILL[this.weapon];
  }

  /** How much faster than drawn the weapon in hand attacks, from its skill. */
  get attackRate(): number {
    return weaponRate(this.skill(this.weaponSkill)) * (1 + (this.charm.pace ?? 0));
  }

  /** Horse speeds under this rider, m/s. */
  get rideSpeed(): { walk: number; run: number } {
    const k = rideScale(this.skill("riding")) * (1 + (this.charm.rideSpeed ?? 0));
    return { walk: RIDE_SPEED.walk * k, run: RIDE_SPEED.run * k };
  }

  /** A shield is worn in the off hand. */
  get shielded(): boolean {
    return ITEMS[this.gear.off ?? ""]?.icon === "shield";
  }

  /** Chance a blow taken is caught on the shield (none without one). */
  get blockChance(): number {
    return this.shielded ? Math.min(0.75, blockChance(this.skill("shield")) + (this.charm.block ?? 0)) : 0;
  }

  /** Carries (or holds) a tool for a trade: a dagger does as a knife, any axe as an axe. A rod
   *  counts only in the hand. */
  hasTool(tool: Tool): boolean {
    const ids = tool === "rod" ? [this.worn.main] : [...this.bag.map((s) => s?.id), ...this.ready.map((s) => s?.id), ...Object.values(this.worn)];
    return ids.some((id) => {
      const d = ITEMS[id ?? ""];
      return !!d && (d.tool === tool || (tool === "knife" && d.weapon === "dagger" && !d.tool) || (tool === "axe" && d.weapon === "axe") || (tool === "pick" && d.weapon === "pick"));
    });
  }

  /** A skill's level as it works now: its own, raised by a good meal (Hero.fed), within
   *  MAX_SKILL. A meal does nothing for a trade not known. */
  skill(id: SkillId): number {
    const own = this.skills[id].level;
    if (own < 1) return own;
    const bait = id === "fishing" && this.bait && this.bait.left > 0 ? this.bait.level : 0;
    return Math.min(MAX_SKILL, own + bait + (this.charm.skills?.[id] ?? 0));
  }

  /** What the meal in force does, if one is. */
  get fedDef(): FedDef | undefined {
    return this.fed && this.fed.left > 0 ? ITEMS[this.fed.id]?.fed : undefined;
  }

  /** Knows a skill (trades start unknown until taught). */
  knows(id: SkillId): boolean {
    return this.skills[id].level > 0;
  }

  /** A lesson: raises a known skill to `level` (practice toward the next starts afresh).
   *  Returns a note, or null if it was already that good. */
  boost(id: SkillId, level: number): Note | null {
    const s = this.skills[id];
    if (s.level < 1 || s.level >= level) return null;
    this.skills[id] = { level: Math.min(MAX_SKILL, level), xp: 0 };
    return { text: `${SKILLS[id].name} ${this.skills[id].level}`, color: "#62d0c4", big: true };
  }

  /** Learns a trade at level 1. Returns a note, or null if it was already known. */
  learn(id: SkillId): Note | null {
    if (this.knows(id)) return null;
    this.skills[id] = { level: 1, xp: 0 };
    return { text: `Learned ${SKILLS[id].name}`, color: "#62d0c4", big: true };
  }

  get defense(): number {
    return this.sum("defense") + (this.charm.defense ?? 0);
  }

  get maxHp(): number {
    return BASE_HP + (this.level - 1) * HP_PER_LEVEL + toughnessHp(this.skill("toughness")) + this.sum("maxHp") + (this.charm.maxHp ?? 0);
  }

  /** A swing's damage, before a critical hit: three quarters to five quarters of attack. */
  get damage(): [number, number] {
    const a = this.attack * weaponDamage(this.skill(this.weaponSkill)) * (1 + (this.charm.damage ?? 0));
    return [Math.max(1, Math.round(a * 0.75)), Math.max(1, Math.round(a * 1.25))];
  }

  /** What the weapon in hand's blows may leave in the wound (ItemDef.inflicts). */
  get weaponInflicts(): Inflict | undefined {
    return ITEMS[this.gear.main ?? ""]?.inflicts;
  }

  /** Chance that a blow is a critical hit (more damage). */
  get critChance(): number {
    return BASE_CRIT + (ITEMS[this.gear.main ?? ""]?.crit ?? 0) + (this.charm.crit ?? 0);
  }

  /** Share of each blow that armour turns aside. */
  get reduction(): number {
    return this.defense / (this.defense + DEFENSE_HALF);
  }

  /** A blow of `raw` damage after armour (never below 1). */
  damageTaken(raw: number): number {
    return Math.max(1, Math.round(raw * (1 - this.reduction)));
  }

  /** Multiplier on how far monsters and animals notice a sneaking player. */
  get sneakScale(): number {
    return stealthScale(this.skill("stealth"));
  }

  /** HP a second from what has been eaten and is still mending. */
  get mealRegen(): number {
    return this.meals.reduce((n, m) => n + m.rate, 0);
  }

  /** HP still to come from what has been eaten. */
  get mealLeft(): number {
    return this.meals.reduce((n, m) => n + m.rate * m.left, 0);
  }

  /** ME a second from what has been eaten and is still mending. */
  get mealMe(): number {
    return this.meals.reduce((n, m) => n + (m.me ?? 0), 0);
  }

  /** Eats something that mends `hp` (and gives back `me`) over `secs` seconds; `id` is the
   *  item eaten. */
  eat(hp: number, secs = MEAL_SECS, me = 0, id?: string): void {
    this.meals.push({ rate: hp / secs, ...(me ? { me: me / secs } : {}), left: secs, ...(id ? { id } : {}) });
  }

  /** Time passes for meals mending; finished ones go. */
  tickMeals(dt: number): void {
    for (const m of this.meals) m.left -= dt;
    this.meals = this.meals.filter((m) => m.left > 0);
  }

  // ------------------------------------------------------------- potions and timers

  /** HP a second from what is drunk and worn, even fighting (gear.ts, hpRegen), and from a
   *  good meal while out of a fight (`resting`: restRegen). */
  regen(resting: boolean): number {
    return (this.charm.hpRegen ?? 0) + (resting ? this.charm.restRegen ?? 0 : 0);
  }

  /** How much less far creatures notice the wearer (1: as usual). */
  get veil(): number {
    return 1 - (this.charm.veil ?? 0);
  }

  /** Walking and running speed, as a share of usual. */
  get swiftness(): number {
    return Math.max(0.5, 1 + (this.charm.speed ?? 0));
  }

  /** The potion of a base in force, if one is. */
  potion(base: string): Draught | undefined {
    const p = this.potions[base];
    return p && p.left > 0 ? ITEMS[p.id]?.draught : undefined;
  }

  /** Drinks a potion (an item with a draught): in force for its seconds, in place of another of
   *  its base unless that one is stronger and still running. Its ME comes at once. */
  drink(id: string): Note {
    const d = ITEMS[id].draught!;
    const was = this.potion(d.base);
    if (!(was && was.strength > d.strength) && d.secs > 0) this.potions[d.base] = { id, left: d.secs };
    if (d.me) this.me = Math.min(this.maxMe, this.me + d.me);
    return { text: d.short, color: ITEMS[id].tint, big: true };
  }

  /** Time passes for potions, the meal's good and bait; spent ones go. */
  tickPotions(dt: number): void {
    for (const [base, p] of Object.entries(this.potions)) if ((p.left -= dt) <= 0) delete this.potions[base];
    if (this.fed && (this.fed.left -= dt) <= 0) this.fed = null;
    if (this.bait && (this.bait.left -= dt) <= 0) this.bait = null;
  }

  /** The explorer's colours for the gear worn: worn items' looks, and bare slots' (a shirt,
   *  bare legs and feet). Materials not listed stay as drawn. */
  look(): Look {
    const look: Look = { ...this.base };
    delete look.cape;  // the cape is a layer of its own (layers)
    for (const slot of Object.keys(SLOT_MATERIAL) as Slot[]) {
      const id = this.gear[slot];
      if (id && ITEMS[id]?.layer) continue;
      // Bare legs and feet are the wearer's own skin.
      // (Or in plain clothes of their own, if they have colours for them.)
      const [cloth] = SLOT_MATERIAL[slot]!;
      const bare = this.base[cloth] ? { [cloth]: this.base[cloth] } : slot !== "body" && this.base.skin ? { [cloth]: this.base.skin } : BARE[slot];
      Object.assign(look, id ? ITEMS[id]?.look : bare);
    }
    return look;
  }

  /** The gear layers worn, in drawing order, each with its recolour if any. */
  layers(): { layer: string; look?: Look }[] {
    const worn: { layer: string; look?: Look }[] = [];
    // The hair, in the wearer's own colour, unless headgear with a layer covers it.
    if (!ITEMS[this.gear.head ?? ""]?.layer) {
      worn.push({ layer: HAIR_LAYER, look: this.base.hair ? { hair: this.base.hair } : undefined });
    }
    // The red shoulder cape is the explorer's own, worn over clothes but not over armour (a
    // body item with a layer); a ring's gem colour shows in its clasp too.
    if (!ITEMS[this.gear.body ?? ""]?.layer) {
      const ring = ITEMS[this.gear.ring ?? this.gear.ring2 ?? ""]?.look;
      const cape = this.base.cape ? { cape: this.base.cape, ...ring } : ring;
      worn.push({ layer: CAPE_LAYER, look: cape });
    }
    for (const slot of LAYER_ORDER) {
      const def = ITEMS[this.gear[slot] ?? ""];
      if (def?.layer) worn.push({ layer: def.layer, look: def.look });
    }
    return worn;
  }

  // ------------------------------------------------------------ growth

  gainXp(n: number): Note[] {
    const notes: Note[] = [];
    this.xp += n;
    while (this.xp >= levelNeed(this.level)) {
      this.xp -= levelNeed(this.level);
      this.level++;
      notes.push({ text: `Level ${this.level}!`, color: "#ecd27a", big: true });
    }
    return notes;
  }

  /** Adds practice to a skill. Returns a note if it went up a level. */
  practise(id: SkillId, amount: number): Note | null {
    const s = this.skills[id];
    if (s.level < 1 || s.level >= MAX_SKILL || amount <= 0) return null;
    s.xp += amount;
    if (s.xp < skillNeed(s.level)) return null;
    // (A great sale can teach more than one level.)
    while (s.level < MAX_SKILL && s.xp >= skillNeed(s.level)) {
      s.xp -= skillNeed(s.level);
      s.level++;
    }
    return { text: `${SKILLS[id].name} ${s.level}`, color: "#62d0c4" };
  }

  // ------------------------------------------------------------ magic

  /** The magic of the item in the main hand, if it is charged. */
  get charged(): Charged | undefined {
    return ITEMS[this.gear.main ?? ""]?.charged;
  }

  /** Whole charges a charged item has left. */
  chargesLeft(id: string): number {
    const c = chargesOf(id);
    return c ? Math.floor(this.charges[id]?.left ?? c.charges) : 0;
  }

  /** Shoots with what is in hand: a bow, or a charged item with a charge left. */
  get shoots(): boolean {
    return this.shootsWith(this.gear.main ?? "");
  }

  private shootsWith(id: string): boolean {
    const d = ITEMS[id];
    return !!d && (!!(d.weapon && WEAPONS[d.weapon].shot) || (!!d.charged && this.chargesLeft(id) > 0));
  }

  /** Spends a charge of the item in hand. Returns false if it had none. */
  useCharge(): boolean {
    const id = this.gear.main;
    const c = this.charged;
    if (!id || !c || this.chargesLeft(id) < 1) return false;
    this.charges[id] = { left: (this.charges[id]?.left ?? c.charges) - 1, idle: 0 };
    return true;
  }

  /** The item is worn, and has a spell to cast from the hotbar (ItemDef.casts). */
  castsWorn(id: string): boolean {
    return !!ITEMS[id]?.casts && Object.values(this.gear).includes(id);
  }

  /** Spends a charge of a worn thing that casts. Returns false if it had none. */
  spendCast(id: string): boolean {
    const c = ITEMS[id]?.casts;
    if (!c || !this.castsWorn(id) || this.chargesLeft(id) < 1) return false;
    this.charges[id] = { left: (this.charges[id]?.left ?? c.charges) - 1, idle: 0 };
    return true;
  }

  /** Spends a charge of a wand of travel carried. Returns false if it had none. */
  spendTravel(id: string): boolean {
    const c = ITEMS[id]?.travels;
    if (!c || this.chargesLeft(id) < 1 || this.count(id) < 1) return false;
    this.charges[id] = { left: (this.charges[id]?.left ?? c.charges) - 1, idle: 0 };
    return true;
  }

  /** Charged items regain charges once left unused a while. */
  tickCharges(dt: number): void {
    for (const [id, st] of Object.entries(this.charges)) {
      const c = chargesOf(id);
      if (!c || st.left >= c.charges) {
        delete this.charges[id];
        continue;
      }
      st.idle += dt;
      if (st.idle >= c.rest) st.left = Math.min(c.charges, st.left + dt / c.recharge);
    }
  }

  knowsSpell(id: SpellId): boolean {
    return this.spells.includes(id);
  }

  /** Writes a spell into the book. Returns a note, or null if it was there already. */
  learnSpell(id: SpellId): Note | null {
    if (this.knowsSpell(id)) return null;
    this.spells.push(id);
    return { text: `Learned ${SPELLS[id].name}`, color: "#b9a4ff", big: true };
  }

  /** Practice from casting a spell: its cost for its major school, a share for its minor.
   *  Returns a note for each school that went up a level. */
  practiseSchools(id: SpellId): Note[] {
    const def = SPELLS[id];
    return this.practiseIn([[def.major, def.cost], [def.minor, def.cost * MINOR_SHARE]]);
  }

  /** Practice in schools of magic, so much in each. */
  practiseIn(list: [School | undefined, number][]): Note[] {
    const notes: Note[] = [];
    for (const [school, amount] of list) {
      if (!school) continue;
      const s = this.schools[school];
      if (s.level >= MAX_SCHOOL) continue;
      s.xp += amount;
      while (s.xp >= schoolNeed(s.level) && s.level < MAX_SCHOOL) {
        s.xp -= schoolNeed(s.level);
        s.level++;
        notes.push({ text: `${SCHOOLS[school].name} ${s.level}`, color: SCHOOLS[school].tint });
      }
    }
    return notes;
  }

  /** Spends ME on a cast; every point spent is practice toward a deeper pool. Returns a note
   *  if max ME went up. */
  spendMe(cost: number): Note | null {
    this.me = Math.max(0, this.me - cost);
    if (this.ownMe >= MAX_ME) return null;
    this.meXp += cost;
    const was = this.ownMe;
    while (this.meXp >= meNeed(this.ownMe) && this.ownMe < MAX_ME) {
      this.meXp -= meNeed(this.ownMe);
      this.ownMe++;
    }
    return this.ownMe > was ? { text: `Max ME ${this.maxMe}`, color: "#9db4ff" } : null;
  }

  /** ME comes back over time, faster out of a fight. */
  regainMe(dt: number, inCombat: boolean): void {
    this.me = Math.min(this.maxMe, this.me + (meRegen(this.maxMe, inCombat) * (1 + (this.charm.meRegen ?? 0)) + this.mealMe) * dt);
  }

  // ----------------------------------------------------------- arrows

  /** What is in hand looses arrows: a bow (one with charges of its own needs none). */
  get usesArrows(): boolean {
    return !!WEAPONS[this.weapon].shot && !this.charged;
  }

  /** The arrows a bow would loose next, of those in the Arrows squares: the chosen kind while
   *  any are left, then plain arrows, then any others; someone hired takes them in the order of
   *  their squares. Null with none. */
  nockable(): string | null {
    if (!this.grows) return this.arrows.find((st) => st)?.id ?? null;
    const has = (id: string) => this.arrows.some((st) => st?.id === id);
    if (this.quiver && has(this.quiver)) return this.quiver;
    if (has("arrows")) return "arrows";
    return this.arrows.find((st) => st)?.id ?? null;
  }

  /** Takes an arrow from its square to loose it; its id, or null with none equipped. */
  nock(): string | null {
    const id = this.nockable();
    if (id) this.spendArrow(id);
    return id;
  }

  /** One of the arrows equipped is gone. */
  spendArrow(id: string): void {
    const i = this.arrows.findIndex((st) => st?.id === id);
    if (i >= 0 && --this.arrows[i]!.qty <= 0) this.arrows[i] = null;
  }

  /** The Arrows square newly got arrows go to: the one with their kind, else a free one, unless
   *  the bag holds some (they were put there to keep). -1 for the bag. */
  private arrowSquare(id: string): number {
    if (!this.grows || !ITEMS[id]?.ammo) return -1;
    const like = this.arrows.findIndex((st) => st?.id === id);
    return like >= 0 || this.count(id) ? like : this.arrows.indexOf(null);
  }

  /** Equips a bag square's arrows: with others of their kind, else in the given Arrows square
   *  (what was there goes into the bag), else in a free one. */
  toArrows(from: number, to?: number): Note | null {
    const st = this.bag[from];
    if (!st) return null;
    if (!ITEMS[st.id]?.ammo) return NOT_ARROWS;
    const like = this.arrows.find((a) => a?.id === st.id);
    if (like) {
      like.qty += st.qty;
      this.bag[from] = null;
      return null;
    }
    const at = to ?? this.arrows.indexOf(null);
    if (at < 0) return { text: "Your Arrows squares are full: drag these onto one to swap them" };
    const there = this.arrows[at];
    this.arrows[at] = st;
    this.bag[from] = null;
    if (there) this.stow(there.id, there.qty);
    return null;
  }

  /** Takes an Arrows square's stack back into the bag (into a given square, if empty). */
  fromArrows(index: number, to?: number): Note | null {
    const st = this.arrows[index];
    if (!st) return null;
    this.arrows[index] = null;
    if (to !== undefined && !this.bag[to] && !this.count(st.id)) this.bag[to] = st;
    else this.stow(st.id, st.qty);
    this.tidy();
    return null;
  }

  /** Chooses which arrows the bow looses first. */
  chooseArrows(id: string): Note {
    this.quiver = id;
    return { text: `Shooting ${ITEMS[id].name.toLowerCase()}`, color: ITEMS[id].tint };
  }

  // -------------------------------------------------------------- bag

  /** The player's bag grows as it fills; a companion's (shorter than BAG_SIZE) does not. */
  get grows(): boolean {
    return this.bag.length >= BAG_SIZE;
  }

  /** Keeps a growing bag from filling: at least BAG_SIZE squares, and always an empty row at its
   *  end (trailing empty rows beyond that are trimmed). Squares before the end keep their place. */
  tidy(): void {
    if (!this.grows) return;
    let last = this.bag.length - 1;
    while (last >= 0 && !this.bag[last]) last--;
    const want = Math.max(BAG_SIZE, (Math.floor((last + 1) / BAG_ROW) + 1) * BAG_ROW);
    if (this.bag.length < want) while (this.bag.length < want) this.bag.push(null);
    else this.bag.length = want;
  }

  /** How many more of an item the bag has room for. */
  room(id: string): number {
    if (this.grows) return Infinity;
    const free = this.bag.filter((s) => !s).length;
    if (ITEMS[id]?.stacks) return free || this.count(id) ? Infinity : 0;
    return free;
  }

  /** Takes items in: into the bag, or arrows to their Arrows square (arrowSquare). Returns how
   *  many fitted. */
  add(id: string, qty = 1): number {
    const at = this.arrowSquare(id);
    if (at < 0) return this.stow(id, qty);
    const there = this.arrows[at];
    if (there) there.qty += qty;
    else this.arrows[at] = { id, qty };
    return qty;
  }

  /** Puts items in the bag, stacking where they stack. Returns how many fitted. */
  private stow(id: string, qty: number): number {
    const def = ITEMS[id];
    if (!def) return 0;
    let left = qty;
    if (def.stacks) {
      const stack = this.bag.find((s) => s?.id === id);
      if (stack) {
        stack.qty += left;
        return qty;
      }
    }
    while (left > 0) {
      this.tidy();
      const i = this.bag.indexOf(null);
      if (i < 0) break;
      const n = def.stacks ? left : 1;
      this.bag[i] = { id, qty: n };
      left -= n;
    }
    this.tidy();
    return qty - left;
  }

  /** Takes a stack (as much as fits) out of a chest's square into the bag. Returns false
   *  when none of it fitted. */
  takeOut(items: (Stack | null)[], index: number): boolean {
    const st = items[index];
    if (!st) return false;
    const n = this.add(st.id, st.qty);
    st.qty -= n;
    if (st.qty <= 0) items[index] = null;
    return n > 0;
  }

  /** Wears the item in a bag square, swapping out what was in that slot. */
  equip(index: number): Note | null {
    return this.equipFrom(this.bag, index);
  }

  /**
   * Wears the item in a square of the bag or a chest; what was in its slot takes the square.
   * A two-handed weapon (a staff, a bow) puts any shield into the bag, and a shield cannot
   * be worn while one is held.
   */
  equipFrom(items: (Stack | null)[], index: number, into?: Slot): Note | null {
    const stack = items[index];
    const def = stack && ITEMS[stack.id];
    if (!stack || !def?.slot) return null;
    const slot = into && fitsSlot(def, into) ? into : this.slotFor(def);
    if (def.slot === "off" && this.twoHanded) {
      return { text: `The ${ITEMS[this.worn.main!].name.toLowerCase()} needs both hands` };
    }
    if (def.slot === "main" && def.weapon && WEAPONS[def.weapon].twoHanded && this.worn.off) {
      const free = this.room(this.worn.off) || (items === this.bag ? 1 : 0);
      if (!free) return { text: "No room in the bag for the shield" };
      const shield = this.worn.off;
      delete this.worn.off;
      this.dropSpell();
      const old = this.worn.main;
      this.worn.main = stack.id;
      items[index] = old ? { id: old, qty: 1 } : null;
      this.add(shield);
      return { text: `${ITEMS[shield].name} into the bag: the ${def.name.toLowerCase()} needs both hands` };
    }
    if (slot === "main") this.dropSpell();
    const old = this.worn[slot];
    this.worn[slot] = stack.id;
    items[index] = old ? { id: old, qty: 1 } : null;
    return null;
  }

  /** Where an item would be worn: its slot, or for a ring the free hand (the first if both
   *  are taken). */
  slotFor(def: ItemDef): Slot {
    if (def.slot === "ring" && this.worn.ring && !this.worn.ring2) return "ring2";
    return def.slot!;
  }

  /** Worn gear from a save, dropping what no longer exists or no longer fits its slot. */
  static wornFrom(saved: Partial<Record<Slot, string>>): Partial<Record<Slot, string>> {
    const out: Partial<Record<Slot, string>> = {};
    for (const [slot, id] of Object.entries(saved ?? {}) as [Slot, string][]) if (fitsSlot(ITEMS[id], slot)) out[slot] = id;
    return out;
  }

  /** How much an item is worth wearing, for choosing between two for one slot. */
  static gearScore(id: string | undefined): number {
    const d = ITEMS[id ?? ""];
    return d ? (d.attack ?? 0) * 1.5 + (d.defense ?? 0) * 2 + (d.maxHp ?? 0) * 0.3 + (d.crit ?? 0) * 40 + charmScore(d.charm) + (d.edge ? 4 : 0) - (d.edge?.brittle ? 20 : 0) : 0;
  }

  /** Would wearing this item be better than what is worn in its slot? (A two-handed weapon
   *  is worse while a shield is worn, unless it is much better.) */
  better(id: string): boolean {
    const def = ITEMS[id];
    if (!def?.slot) return false;
    let now = Hero.gearScore(this.worn[this.slotFor(def)]);
    if (def.weapon && WEAPONS[def.weapon].twoHanded) now += Hero.gearScore(this.worn.off);
    if (def.slot === "off" && this.twoHanded) return false;
    return Hero.gearScore(id) > now + 0.01;
  }

  /** Takes up to so many of an item out of the bag. Returns how many there were. */
  remove(id: string, n: number): number {
    const had = Math.min(n, this.count(id));
    let left = had;
    for (let i = 0; i < this.bag.length && left > 0; i++) {
      const s = this.bag[i];
      if (s?.id !== id) continue;
      const k = Math.min(left, s.qty);
      s.qty -= k;
      left -= k;
      if (s.qty <= 0) this.bag[i] = null;
    }
    return had;
  }

  /** How many of an item are in the bag. */
  count(id: string): number {
    return this.bag.reduce((n, s) => n + (s?.id === id ? s.qty : 0), 0);
  }

  /** The kind of weapon in hand ("fist" with none). */
  get weapon(): WeaponKind {
    return ITEMS[this.gear.main ?? ""]?.weapon ?? "fist";
  }

  /** What is worn in a slot is the wearer's own: it can't be taken off them. */
  owns(slot: Slot): boolean {
    return !!this.worn[slot] && this.fixed.includes(slot);
  }

  /** What a thing is worth to this wearer in a slot's place: a weapon by how well they use its kind. */
  worth(id: string | undefined): number {
    const d = ITEMS[id ?? ""];
    const knack = d?.weapon ? (d.attack ?? 0) * 1.5 * (weaponDamage(this.skill(WEAPON_SKILL[d.weapon])) - 1) : 0;
    return Hero.gearScore(id) + knack;
  }

  /** Holding a weapon that takes both hands. */
  get twoHanded(): boolean {
    return WEAPONS[this.weapon].twoHanded;
  }

  /** Takes off what is worn in a slot, into the bag. */
  unequip(slot: Slot): Note | null {
    const id = this.worn[slot];
    if (!id) return null;
    if (!this.add(id)) return { text: "Bag is full" };
    delete this.worn[slot];
    return null;
  }

  /** Takes off what is worn in a slot into a given bag square: an empty one, or one holding
   *  something for the same slot (which is worn in its place). Otherwise into any free square. */
  unequipTo(slot: Slot, index: number): Note | null {
    const id = this.worn[slot];
    if (!id) return null;
    const there = this.bag[index];
    if (!there) {
      this.bag[index] = { id, qty: 1 };
      delete this.worn[slot];
      return null;
    }
    if (fitsSlot(ITEMS[there.id], slot)) return this.equipFrom(this.bag, index, slot);
    return this.unequip(slot);
  }

  /** How many of an item the bag holds. */
  carried(id: string): number {
    return this.bag.reduce((n, st) => n + (st?.id === id ? st.qty : 0), 0);
  }

  /** Eats or drinks the item in a bag square. `hp` is the eater's now; returns the new HP
   *  (a potion heals at once; food mends over its `mends` seconds, by `eat`) and whether it was used. */
  consume(index: number, hp: number, ailing: Ailment[] = []): { hp: number; note: Note | null; used: boolean; cured: Ailment[] } {
    const stack = this.bag[index];
    const def = stack && ITEMS[stack.id];
    if (!stack || !(def?.heal || def?.draught || def?.cures || def?.bait)) return { hp, note: null, used: false, cured: [] };
    if (def.bait) {
      if (!this.knows("fishing")) return { hp, note: { text: "You don't know how to fish" }, used: false, cured: [] };
      if (--stack.qty <= 0) this.bag[index] = null;
      this.bait = { id: stack.id, level: def.bait.level, left: def.bait.secs };
      return { hp, note: { text: `Baited: Fishing +${def.bait.level}`, color: "#9fc8d8", big: true }, used: true, cured: [] };
    }
    // A cure is used for what it cures, whatever the HP.
    const cures = [...(def.cures ?? []), ...(def.draught?.cures ?? [])];
    const cured = cures.filter((a) => ailing.includes(a));
    if (cures.length && !cured.length && !def.draught?.secs && !def.draught?.me && !def.heal) {
      return { hp, note: { text: `You are not ${cures.map((a) => AILMENTS[a].name.toLowerCase()).join(" or ")}` }, used: false, cured };
    }
    // A potion that only lasts is not wasted while a stronger one of its kind still runs.
    const d = def.draught;
    const running = d && this.potion(d.base);
    if (d && running && running.strength > d.strength && !def.heal && !d.me && !cured.length) {
      return { hp, note: { text: `A stronger ${d.short} is still working` }, used: false, cured };
    }
    // A potion is drunk for what it does, whatever the HP, and a good dish eaten for its good;
    // other food only when hurt.
    if (!def.draught && !def.fed && !cured.length && hp >= this.maxHp) return { hp, note: { text: "Already at full health" }, used: false, cured };
    if (--stack.qty <= 0) this.bag[index] = null;
    if (cured.length && !def.draught) {
      const healed = Math.min(this.maxHp, hp + (def.heal ?? 0));
      const text = cured.map((a) => `No longer ${AILMENTS[a].name.toLowerCase()}`).join(", ");
      return { hp: healed, note: { text, color: AILMENTS[cured[0]].tint }, used: true, cured };
    }
    if (!def.draught && !def.instant) {
      if (hp < this.maxHp || def.restoresMe) this.eat(hp < this.maxHp ? def.heal ?? 0 : 0, def.mends, def.restoresMe, stack.id);
      if (def.fed) {
        this.fed = { id: stack.id, left: def.fed.secs };
        return { hp, note: { text: `${def.name}, ${Math.round(def.fed.secs / 60)} min: ${charmLines(def.fed, SKILLS).join(", ")}`, color: "#e0c070" }, used: true, cured };
      }
      return { hp, note: { text: `+${healText(def)}`, color: "#7fdc6a" }, used: true, cured };
    }
    const healed = Math.min(this.maxHp, hp + (def.heal ?? 0));
    if (def.draught) {
      const note = this.drink(stack.id);
      if (healed > hp) note.text += ` +${Math.round(healed - hp)} HP`;
      if (cured.length) note.text += `, no longer ${cured.map((a) => AILMENTS[a].name.toLowerCase()).join(" or ")}`;
      return { hp: healed, note, used: true, cured };
    }
    return { hp: healed, note: { text: `+${Math.round(healed - hp)} HP`, color: "#7fdc6a" }, used: true, cured };
  }

  // ------------------------------------------------------------ equip

  /** The spell in hand, cast at a right click: only while nothing is held in the main hand, and
   *  only one still in the book. */
  get heldSpell(): SpellId | null {
    const s = this.handSpell;
    return s && !this.worn.main && this.knowsSpell(s) ? s : null;
  }

  /** An Equip square with neither an item nor a spell in it, or -1. */
  freeReady(): number {
    return this.ready.findIndex((st, i) => !st && !this.readySpells[i]);
  }

  /** Puts a spell from the book in an Equip square (the first free one if not given; it moves
   *  if it is in another). What was in the square goes into the bag. */
  readySpell(id: SpellId, at?: number): Note | null {
    if (!this.knowsSpell(id)) return { text: `${SPELLS[id].name} is not in your book` };
    const was = this.readySpells.indexOf(id);
    if (at === undefined && (was >= 0 || this.heldSpell === id)) return null;
    if (this.heldSpell === id) this.handSpell = null;
    const to = at ?? this.freeReady();
    if (to < 0) return { text: "No free Equip square: make room under your gear (E)" };
    if (was >= 0) this.readySpells[was] = null;
    const there = this.ready[to];
    this.ready[to] = null;
    this.readySpells[to] = id;
    if (there) this.add(there.id);
    return null;
  }

  /** Takes a spell out of an Equip square (it stays in the book). */
  unreadySpell(index: number): void {
    this.readySpells[index] = null;
  }

  /** Swaps two Equip squares, items and spells alike. */
  swapReady(a: number, b: number): void {
    [this.ready[a], this.ready[b]] = [this.ready[b], this.ready[a]];
    [this.readySpells[a], this.readySpells[b]] = [this.readySpells[b], this.readySpells[a]];
  }

  /** Takes up the main-hand item or spell in an Equip square; what was held goes into that square. */
  hold(index: number): Note | null {
    const spell = this.readySpells[index];
    const was = this.heldSpell;
    if (spell) {
      // Empty hands for the spell: what was held (item or spell) takes its square.
      this.readySpells[index] = was;
      const old = this.worn.main;
      if (old) this.ready[index] = { id: old, qty: 1 };
      delete this.worn.main;
      this.handSpell = spell;
      return null;
    }
    this.handSpell = null;
    const note = this.equipFrom(this.ready, index, "main");
    if (was) {
      if (this.worn.main && !this.ready[index]) this.readySpells[index] = was;
      else if (!this.worn.main) this.handSpell = was;  // nothing taken up: the spell stays
    }
    return note;
  }

  /** Puts away what is held: into a free Equip square, else the bag (a spell, else only back to the book). */
  putAway(): Note | null {
    const spell = this.heldSpell;
    this.handSpell = null;
    const i = this.freeReady();
    if (spell) {
      if (i >= 0) this.readySpells[i] = spell;
      return null;
    }
    const id = this.worn.main;
    if (!id) return null;
    if (i < 0) return this.unequip("main");
    this.ready[i] = { id, qty: 1 };
    delete this.worn.main;
    return null;
  }

  /** Something is taken up in the main hand by other means (from the bag, a chest): a spell held
   *  goes back to a free Equip square, else only to the book. */
  private dropSpell(): void {
    const spell = this.handSpell;
    this.handSpell = null;
    if (!spell || this.readySpells.includes(spell)) return;
    const i = this.freeReady();
    if (i >= 0) this.readySpells[i] = spell;
  }

  /** Moves a bag square's item into an Equip square (main-hand items only, one at a time);
   *  what was there goes into the bag. */
  toReady(from: number, to: number): Note | null {
    const st = this.bag[from];
    if (!st) return null;
    if (ITEMS[st.id]?.slot !== "main") return NOT_READY;
    const there = this.ready[to];
    this.ready[to] = { id: st.id, qty: 1 };
    this.readySpells[to] = null;
    if (--st.qty <= 0) this.bag[from] = null;
    if (there) this.add(there.id);
    return null;
  }

  /** Takes an Equip square's item back into the bag (into a given square, if empty). */
  fromReady(index: number, to?: number): Note | null {
    const st = this.ready[index];
    if (!st) return null;
    this.ready[index] = null;
    if (to !== undefined && !this.bag[to]) this.bag[to] = st;
    else this.add(st.id);
    this.tidy();
    return null;
  }

  /** Throws away a bag square. */
  drop(index: number): void {
    this.bag[index] = null;
  }

  /** Swaps two bag squares (drag and drop), merging like stacks. */
  move(from: number, to: number): Note | null {
    if (from === to) return null;
    const a = this.bag[from];
    const b = this.bag[to];
    if (a && b && a.id === b.id && ITEMS[a.id]?.stacks) {
      b.qty += a.qty;
      this.bag[from] = null;
      return null;
    }
    this.bag[from] = b;
    this.bag[to] = a;
    return null;
  }

  // ----------------------------------------------------------- saving

  toJSON() {
    return {
      version: SAVE_VERSION, name: this.name, coins: this.coins, bag: this.bag, worn: this.worn, fixed: this.fixed as Slot[] | undefined,
      ready: this.ready, readySpells: this.readySpells as (SpellId | null)[] | undefined,
      handSpell: this.handSpell as SpellId | null | undefined, arrows: this.arrows, quiver: this.quiver as string | null | undefined,
      skills: this.skills, level: this.level, xp: this.xp, kills: this.kills,
      hotbar: this.hotbar as (HotbarEntry | null)[] | undefined,
      spells: this.spells as SpellId[] | undefined, me: this.me as number | undefined,
      maxMe: this.ownMe as number | undefined, meXp: this.meXp as number | undefined,
      schools: this.schools as Partial<Record<School, { level: number; xp: number }>> | undefined,
      charges: this.charges as Record<string, { left: number; idle: number }> | undefined,
      potions: this.potions as Record<string, { id: string; left: number }> | undefined,
      meals: this.meals as { rate: number; me?: number; left: number; id?: string }[] | undefined,
      fed: this.fed as { id: string; left: number } | null | undefined,
      bait: this.bait as { id: string; level: number; left: number } | null | undefined,
    };
  }

  save(): void {
    void writeRecords({ [AUTOSAVE.hero]: this });
  }

  /** The saved character, or a fresh one when there is no save of this version. */
  static load(): Hero {
    try {
      return Hero.from(autosaved(AUTOSAVE.hero)) ?? Hero.fresh();
    } catch {
      return Hero.fresh();  // unreadable: start afresh
    }
  }

  /** A character from its toJSON(), or null if it is from another version. */
  static from(s: HeroData | null): Hero | null {
    if (s?.version !== SAVE_VERSION) return null;
    const h = new Hero();
    Object.assign(h, { name: s.name, coins: s.coins, bag: s.bag, worn: Hero.wornFrom(s.worn), fixed: s.fixed ?? [], level: s.level, xp: s.xp, kills: s.kills });
    h.ready = Array.from({ length: READY_SIZE }, (_, i) => {
      const st = s.ready?.[i];
      return st && ITEMS[st.id]?.slot === "main" ? st : null;
    });
    h.arrows = Array.from({ length: ARROWS_SIZE }, (_, i) => {
      const st = s.arrows?.[i];
      return st && ITEMS[st.id]?.ammo ? st : null;
    });
    h.tidy();
    // Skills added since the save start fresh; the old all-weapons Weaponcraft becomes Sword.
    const saved = s.skills as Partial<Record<string, { level: number; xp: number }>>;
    for (const id of Object.keys(h.skills) as SkillId[]) if (saved[id]) h.skills[id] = saved[id]!;
    // Stealth was known by all once: a save that never practised it has not learned it.
    // Toughness, once taught, is known by all now.
    if (h.skills.stealth.level === 1 && h.skills.stealth.xp === 0) h.skills.stealth = { level: 0, xp: 0 };
    if (h.skills.toughness.level < 1) h.skills.toughness = { level: 1, xp: 0 };
    if (saved.weaponcraft && !saved.sword) h.skills.sword = saved.weaponcraft;
    // Saves from before the hotbar have an empty one; unknown items are dropped from it.
    const bar = s.hotbar ?? [];
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const e = bar[i];
      h.hotbar[i] = e?.kind === "item" && hotbarItem(e.id) ? { kind: "item", id: e.id }
        : e?.kind === "spell" && SPELLS[e.id] ? { kind: "spell", id: e.id } : null;
    }
    // Saves from before magic know Magic Missile, with a fresh pool.
    h.spells = (s.spells ?? ["magic_missile"]).filter((id) => SPELLS[id]);
    h.ownMe = Math.max(START_ME, s.maxMe ?? START_ME);
    h.meXp = s.meXp ?? 0;
    h.me = Math.min(h.maxMe, s.me ?? h.maxMe);
    for (const id of SCHOOL_IDS) if (s.schools?.[id]) h.schools[id] = s.schools[id]!;
    h.charges = s.charges ?? {};
    h.potions = Object.fromEntries(Object.entries(s.potions ?? {}).filter(([base, p]) => ITEMS[p.id]?.draught?.base === base));
    h.meals = s.meals ?? [];
    h.fed = s.fed && ITEMS[s.fed.id]?.fed ? s.fed : null;
    h.bait = s.bait && ITEMS[s.bait.id]?.bait ? s.bait : null;
    h.quiver = s.quiver && ITEMS[s.quiver]?.ammo ? s.quiver : null;
    // Spells kept in the Equip squares or in hand (saves from before them have none).
    h.readySpells = Array.from({ length: READY_SIZE }, (_, i) => {
      const id = s.readySpells?.[i];
      return id && !h.ready[i] && h.knowsSpell(id) ? id : null;
    });
    h.handSpell = s.handSpell && !h.worn.main && h.knowsSpell(s.handSpell) ? s.handSpell : null;
    return h;
  }
}

export type HeroData = ReturnType<Hero["toJSON"]>;

// -------------------------------------------------------------------- loot

/** What a kind drops when killed: coins (copper, inclusive range) and items by chance. */
export interface LootTable {
  coins?: [number, number];
  items?: [id: string, chance: number][];
}

// ------------------------------------------------------------------ chests

/** Squares in a chest: nine rows of nine (panel.css, .chest .grid). */
export const CHEST_SIZE = 81;

/**
 * Moves the stack in square `i` of `from` to `to`: into square `j` (swapping with what is
 * there, or merging a like stack), or with no `j` onto a like stack or the first free square.
 * Returns false when there was nothing to move or no room.
 */
export function transfer(from: (Stack | null)[], i: number, to: (Stack | null)[], j?: number): boolean {
  const stack = from[i];
  if (!stack) return false;
  const stacks = !!ITEMS[stack.id]?.stacks;
  if (j !== undefined) {
    if (from === to && i === j) return false;
    const there = to[j];
    if (there && stacks && there.id === stack.id) {
      there.qty += stack.qty;
      from[i] = null;
    } else {
      to[j] = stack;
      from[i] = there;
    }
    return true;
  }
  const like = stacks ? to.find((s) => s?.id === stack.id) : undefined;
  if (like) {
    like.qty += stack.qty;
    from[i] = null;
    return true;
  }
  const free = to.indexOf(null);
  if (free < 0) return false;
  to[free] = stack;
  from[i] = null;
  return true;
}

/** Half a stack, as splitting it takes: the smaller half, and none of a single thing. */
export const half = (qty: number) => Math.floor(qty / 2);

/** Moves `n` of the stack in square `i` to other squares, or to others of the same: into square `j`, if it is
 *  free or holds the same thing; else, in the same squares, to a free one, and in others onto a stack of it or
 *  to a free one. Returns whether it did. */
export function split(from: (Stack | null)[], i: number, n: number, to: (Stack | null)[], j?: number): boolean {
  const stack = from[i];
  if (!stack || n <= 0 || (from === to && i === j)) return false;
  if (n >= stack.qty) return transfer(from, i, to, j);
  const like = from === to ? -1 : to.findIndex((s) => s?.id === stack.id);
  const at = j ?? (like >= 0 ? like : to.indexOf(null));
  if (at < 0 || (to[at] && to[at]!.id !== stack.id)) return false;
  stack.qty -= n;
  to[at] = { id: stack.id, qty: n + (to[at]?.qty ?? 0) };
  return true;
}

/** Things set down on a map (game.ts, Game.piles): a stack, where it lies, and the clock it
 *  was put there. Saved in the map's own coordinates; the game has them in world metres. */
export interface Pile {
  id: string;
  qty: number;
  /** World metres. */
  pos: { x: number; y: number };
  at?: number;
}

/** A chest or a piece of furniture the player has moved (in a building of their own): where it stands now (world metres),
 *  and its turn. */
export interface Moved {
  x: number;
  y: number;
  yaw: number;
}

/** Something to work at that the player has set up in a building of theirs: its item, where it stands (world
 *  metres) and its turn. */
export interface Fixture extends Moved {
  id: string;
  item: string;
}

/** What is kept on the maps: each chest's contents, the piles set down on each map, the
 *  chests moved, and the fixtures set up. Saved apart from the character. */
export class Chests {
  private all: Record<string, (Stack | null)[]> = {};
  /** Piles on the ground, by map. */
  private piles: Record<string, Pile[]> = {};
  /** Chests and furniture moved in the player's own buildings, by "<map>/<place id, or Piece.key>". */
  private moved: Record<string, Moved> = {};
  /** Fixtures set up, by map. */
  private fixtures: Record<string, Fixture[]> = {};

  static load(): Chests {
    try {
      return Chests.from(autosaved(AUTOSAVE.chests));
    } catch {
      return new Chests();  // unreadable: chests start as defined
    }
  }

  /** Chests from their toJSON(); ones from another version start as defined. */
  static from(saved: ReturnType<Chests["toJSON"]> | null): Chests {
    const c = new Chests();
    if (saved?.version === SAVE_VERSION) {
      c.all = saved.chests;
      // Chests saved smaller (CHEST_SIZE grew) gain the new squares, empty.
      for (const items of Object.values(c.all)) while (items.length < CHEST_SIZE) items.push(null);
      c.piles = saved.piles ?? {};
      c.moved = saved.moved ?? {};
      c.fixtures = saved.fixtures ?? {};
    }
    return c;
  }

  toJSON() {
    return {
      version: SAVE_VERSION, chests: this.all,
      piles: this.piles as Record<string, Pile[]> | undefined, moved: this.moved as Record<string, Moved> | undefined,
      fixtures: this.fixtures as Record<string, Fixture[]> | undefined,
    };
  }

  /** The piles lying on a map, world metres (the list itself: the game adds to it and takes
   *  from it). */
  pilesOn(map: string): Pile[] {
    return (this.piles[map] ??= []);
  }

  /** Forgets everything on the maps chosen (floors of the sewers left behind); whether there was any. */
  forget(gone: (map: string) => boolean): boolean {
    let any = false;
    for (const kept of [this.all, this.piles, this.moved] as Record<string, unknown>[]) {
      for (const key of Object.keys(kept)) if (gone(key.split("/")[0])) any = delete kept[key];
    }
    return any;
  }

  /** Forgets piles older than `before` (the clock) on a map: someone came by and took them. */
  forgetPiles(map: string, before: number): void {
    const l = this.piles[map];
    if (l) this.piles[map] = l.filter((p) => (p.at ?? before) >= before);
  }

  /** Where a chest or a piece of furniture stands now, if it was moved. */
  movedTo(map: string, place: string): Moved | undefined {
    return this.moved[`${map}/${place}`];
  }

  move(map: string, place: string, to: Moved): void {
    this.moved[`${map}/${place}`] = to;
  }

  /** It stands where the house has it again. */
  putBack(map: string, place: string): void {
    delete this.moved[`${map}/${place}`];
  }

  /** The fixtures on a map that the game still has. */
  fixturesOn(map: string): Fixture[] {
    return (this.fixtures[map] ?? []).filter((f) => ITEMS[f.item]?.fixture);
  }

  /** Sets a fixture up on a map; its id is its own on the whole island. */
  setUp(map: string, item: string, at: Moved): Fixture {
    const list = (this.fixtures[map] ??= []);
    let n = 1;
    while (list.some((f) => f.id === `${map}/${item}_${n}`)) n++;
    const f = { id: `${map}/${item}_${n}`, item, ...at };
    list.push(f);
    return f;
  }

  moveFixture(map: string, id: string, to: Moved): void {
    Object.assign(this.fixtures[map]?.find((f) => f.id === id) ?? {}, to);
  }

  takeDown(map: string, id: string): void {
    this.fixtures[map] = (this.fixtures[map] ?? []).filter((f) => f.id !== id);
  }

  /** The squares of every chest on some maps that has ever been opened, also of chests that stand there no more. */
  on(maps: string[]): (Stack | null)[][] {
    return Object.entries(this.all).filter(([key]) => maps.includes(key.split("/")[0])).map(([, items]) => items);
  }

  /** A chest's squares, filled from CHEST_CONTENTS the first time. */
  get(map: string, place: string): (Stack | null)[] {
    return this.open(map, place).items;
  }

  /** Opens a chest: its squares, filled the first time from CHEST_CONTENTS and then its tier of
   *  treasure (`loot`), and the coins found in it then (copper; none after that). */
  open(map: string, place: string, loot?: string): { items: (Stack | null)[]; coins: number } {
    const key = `${map}/${place}`;
    const had = this.all[key];
    if (had) return { items: had, coins: 0 };
    const items: (Stack | null)[] = new Array(CHEST_SIZE).fill(null);
    const found = loot ? treasureOf(loot, key) : { coins: 0, items: [] };
    [...(CHEST_CONTENTS[place] ?? []), ...found.items].forEach(([id, qty], i) => {
      if (ITEMS[id] && i < CHEST_SIZE) items[i] = { id, qty: qty ?? 1 };
    });
    this.all[key] = items;
    return { items, coins: found.coins };
  }

  save(): void {
    void writeRecords({ [AUTOSAVE.chests]: this });
  }
}

/** Some of an item, as a note says it: "Nettle Fibre", "2 Nettle Fibre", "2 Pounds of Copper Ore", "2 Iron Ingots". */
export function counted(id: string, n: number): string {
  const name = ITEMS[id]?.name ?? id;
  return n > 1 ? `${n} ${name.replace(/^(Pound|Ounce|Grain) of /, "$1s of ").replace(/ Ingot$/, " Ingots")}` : name;
}
