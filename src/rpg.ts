// The player's role-playing side: purse, bag, worn gear, skills, level, and the stats that
// come from them (HP, attack, defence). Pure data and rules; the panel (panel.ts) shows it
// and the game (game.ts) feeds it combat, kills and loot. Saved in localStorage.

import { AILMENTS, type Ailment, type DamageKind, type Inflict, WEAPONS, type WeaponKind } from "./defs";
import {
  MAX_ME, MAX_SCHOOL, MINOR_SHARE, SCHOOLS, SCHOOL_IDS, SPELLS, START_ME, type School, type SpellId, meNeed, meRegen, schoolNeed,
} from "./magic";
import { FORAGE_ITEMS, FORAGE_TIME, forageDouble, forageSpoil } from "./forage";
import { type Boon, DISH_GROUPS, DISHES, type FedDef, type ItemBoon, MADE_ITEMS, VIRTUES, VIRTUE_IDS, type Virtue, primeDish } from "./dishes";
import { type Charm, charmLines, charmScore, type Edge, sumCharms } from "./gear";
import { GEAR_ITEMS } from "./gear_items";
import { DAY_PARTS, type DayPart, dayPart } from "./daytime";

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
  | "bread" | "potion" | "pouch" | "mug" | "cheese" | "horn" | "parcel" | "mail" | "cuirass" | "dagger" | "axe" | "staff" | "greatsword" | "bow"
  | "rod" | "knife" | "fish" | "log" | "hide" | "meat" | "scroll" | "wand"
  | "herb" | "flower" | "berry" | "root" | "mushroom" | "sap" | "nut" | "bark"
  | "petals" | "bells" | "spike" | "umbel" | "daisy" | "puff" | "clover" | "leaf" | "moss" | "fern" | "stems" | "needles"
  | "seeds" | "grain" | "acorn" | "keys" | "bulb" | "apple" | "bracket" | "twig" | "resin" | "shell" | "weed"
  | "bowl" | "roast" | "plated_fish" | "skillet" | "pudding" | "porridge" | "pot" | "jar" | "trencher"
  | "arrows" | "satchel" | "chest"
  // Goods drawn as what they are (each with its `sort`, the general kind it counts as).
  | "tusk" | "claw" | "gem" | "eye" | "heart" | "scale" | "chitin" | "wing" | "snakeskin" | "toadskin" | "ear" | "tail"
  | "beaver_tail" | "shackle" | "stone" | "rune" | "skein" | "jaws" | "bandage" | "vial" | "sac" | "crown" | "chalice"
  | "flask" | "charcoal" | "stave" | "timber" | "pelt" | "fleece" | "fowl" | "toad_legs" | "eel" | "flatfish" | "jerky"
  | "pie" | "letter" | "recipe" | "gobbet";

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
   *  pouch and almanac go by it (`sortOf`), never by the icon. */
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
  /** Not for sale: no shop buys it (something a quest needs). */
  keep?: true;
  /** A scroll: reading it (a click in the bag) writes this spell into the book (magic.ts). */
  spell?: SpellId;
  /** A written recipe: reading it (a click in the bag) teaches how to make this dish or
   *  potion ("hunters_stew", "potion_fire") in this world (recipes.ts, teachRecipe). */
  recipe?: string;
  /** A magic staff or wand: shoots a spell's bolt like a bow shoots an arrow, while it has
   *  charges (no ME, no book). Spent, it regains them slowly once left unused (Hero.charges). */
  charged?: Charged;
  /** Gathered from a plant (forage.ts): plant lore, for selling and for potions. */
  forage?: true;
  /** A draught: drinking it gives a boon of its virtue for a while (dishes.ts). */
  boon?: ItemBoon;
  /** Cooked in the pot (dishes.ts). */
  dish?: true;
  /** A dish's good for a while after eating it (Hero.fed). */
  fed?: FedDef;
  /** Bait: used (a click in the bag), it raises fishing by `level` for `secs` (Hero.bait). */
  bait?: { level: number; secs: number };
  /** An arrow: a bow looses one from the bag a shot (Hero.nock). `damage` is added to the
   *  bow's; `kind` is what it harms by (pierce if not given); it may leave `inflicts`. */
  ammo?: Ammo;
  /** A bag or chest carried in the bag: so many more squares (Hero.bagSize). */
  holds?: number;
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
export interface Charged {
  spell: SpellId;
  charges: number;
  rest: number;
  recharge: number;
  power?: number;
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
const CAPE_LAYER = "cape";

const LAYER_ORDER: Slot[] = ["legs", "body", "hands", "head", "main", "off"];

const SKIN = ["#8f4f3f", "#c47f5d", "#e8ad80", "#f7d0a6"];
/** How a slot looks with nothing in it: a plain linen shirt, bare legs and feet. */
const BARE: Partial<Record<Slot, Look>> = {
  body: { tunic: ["#7d7360", "#a89c80", "#cfc3a3", "#ebe2c8"] },
  legs: { hose: SKIN },
  feet: { shoes: SKIN },
};

/** The kinds of things there are tools for. */
export type Tool = "rod" | "knife" | "axe";

/**
 * Meat (butchery) and hides (skinning) from carcasses, each with a "prime" grade worth more
 * that only a practised hand gets. A creature names what it gives in its def (defs.ts,
 * `carcass`). Wolf pelts are listed with the trophies above, and get a prime grade here.
 */
const MEAT: [id: string, name: string, value: number, tint: string, text: string][] = [
  ["jointed_hare", "Jointed Hare", 6, "#b0605a", "A hare skinned and jointed, ready for the pot."],
  ["dressed_fowl", "Dressed Fowl", 5, "#e0c0a0", "Plucked and drawn."],
  ["pheasant", "Pheasant", 9, "#c89068", "A brace's worth of dark game bird, hung a few days. Better than any hen."],
  ["venison", "Venison", 18, "#8a3a34", "Dark red deer meat. The forester had better not ask where you got it."],
  ["mutton", "Mutton", 15, "#b2554a", "A joint of sheep."],
  ["pork", "Pork", 16, "#d8908a", "A side of pig, fat and pale."],
  ["beef", "Beef", 18, "#9a3e36", "A heavy joint of beef."],
  ["goat_meat", "Goat Meat", 15, "#a05048", "Lean and strong-tasting."],
  ["bear_meat", "Bear Meat", 20, "#7a3a2e", "Dark and rich, marbled with fat. Wants long, slow cooking."],
  ["boar_meat", "Boar Meat", 20, "#8a3e36", "Dark, lean wild pork. The Arms' cook would give a great deal for a haunch of it."],
  ["beaver_tail", "Beaver Tail", 10, "#4a3e36", "A beaver's flat scaly tail, all fat under the scales. The friars hold it is fish, so it may be eaten in Lent."],
  ["toad_legs", "Toad Legs", 8, "#b8a888", "The meaty hind legs of a mire toad, skinned. A delicacy, fried in butter, if you can face it."],
];
const HIDES: [id: string, name: string, value: number, tint: string, text: string][] = [
  ["hare_pelt", "Hare Pelt", 10, "#9a7a58", "Soft brown fur, for lining gloves."],
  ["fox_pelt", "Fox Pelt", 18, "#c4662e", "A red fox's fur, brush and all."],
  ["deer_hide", "Deer Hide", 18, "#a0724a", "A red deer's hide, for buckskin."],
  ["stag_hide", "Stag Hide", 28, "#8a6040", "A big stag's hide, thick at the neck."],
  ["sheepskin", "Sheepskin", 12, "#e4dcc4", "A sheepskin with the wool on."],
  ["cowhide", "Cowhide", 20, "#5a3a2a", "A whole hide, heavy. The tanner's bread and butter."],
  ["pigskin", "Pigskin", 10, "#d8a090", "Tough and bristly."],
  ["goatskin", "Goatskin", 10, "#b8a080", "For a water skin, or vellum."],
  ["badger_pelt", "Badger Pelt", 16, "#7a7a7a", "Coarse grey hair, prized for brushes."],
  ["beaver_pelt", "Beaver Pelt", 30, "#5e3c22", "Thick, glossy chestnut fur with a dense underfur. The best felt hats are made of it."],
  ["otter_pelt", "Otter Pelt", 30, "#5a4030", "Dense, waterproof fur. Furriers fight over these."],
  ["bear_pelt", "Bear Pelt", 150, "#5a3d26", "A whole brown bearskin, heavy as a man. A lord's bed-cover, or a winter cloak."],
  ["cougar_pelt", "Cougar Pelt", 80, "#a8784a", "A long tawny pelt, the tail tipped black. Hunters who take one tell the story for years."],
  ["boar_hide", "Boar Hide", 30, "#5e544a", "Coarse, bristly and tough as a boot sole. Good for shield faces and saddle flaps."],
];
/** Carcass goods drawn as something more particular than a joint or a hide. */
const CARCASS_LOOKS: Record<string, Icon> = {
  dressed_fowl: "fowl", pheasant: "fowl", beaver_tail: "beaver_tail", toad_legs: "toad_legs",
  hare_pelt: "pelt", fox_pelt: "pelt", badger_pelt: "pelt", beaver_pelt: "pelt", otter_pelt: "pelt",
  bear_pelt: "pelt", cougar_pelt: "pelt", sheepskin: "fleece",
};
/** The prime grade of a carcass good: how much more it is worth. */
export const PRIME_VALUE = 2.5;

function carcassGoods(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  const add = (list: typeof MEAT, sort: Icon, prime: string) => {
    for (const [id, name, value, tint, text] of list) {
      const icon = CARCASS_LOOKS[id] ?? sort;
      out[id] = { name, stacks: true, value, icon, sort, tint, text };
      out[`prime_${id}`] = { name: `${prime} ${name}`, stacks: true, value: Math.round(value * PRIME_VALUE), icon, sort, tint, text: `${text} Cleanly taken: it fetches more.` };
    }
  };
  add(MEAT, "meat", "Prime");
  add(HIDES, "hide", "Fine");
  out.prime_wolf_pelt = { name: "Fine Wolf Pelt", stacks: true, value: Math.round(25 * PRIME_VALUE), icon: "pelt", sort: "hide", tint: "#9aa0a4", text: "A whole grey pelt without a nick in it." };
  return out;
}

export const ITEMS: Record<string, ItemDef> = {
  // Weapons
  short_sword: { name: "Short Sword", slot: "main", weapon: "sword", attack: 12, value: 300, icon: "sword", tint: "#c9ccc8", layer: "sword", text: "A plain double-edged blade, good for cut and thrust." },
  rusty_falchion: { name: "Rusty Falchion", slot: "main", weapon: "sword", attack: 10, value: 40, icon: "sword", layer: "sword", look: { iron: ["#2e1f1a", "#5e3423", "#88522f", "#a87a52"] }, tint: "#a8743f", text: "Goblin-made, heavy at the tip and pitted with rust." },
  long_sword: { name: "Long Sword", slot: "main", weapon: "sword", attack: 16, value: 540, icon: "sword", layer: "sword", look: { iron: ["#3a4048", "#68707a", "#9aa3ab", "#d6dde2"] }, tint: "#e2e6e8", text: "A longer grip for a second hand when it is needed." },
  // Two-handed swords: no shield with them.
  two_handed_sword: { name: "Two-Handed Sword", slot: "main", weapon: "greatsword", attack: 21, value: 700, icon: "greatsword", tint: "#d6dde2", layer: "greatsword", look: { iron: ["#3a4048", "#68707a", "#9aa3ab", "#d6dde2"] }, text: "Near as tall as your shoulder, with a grip for both fists and wide quillons. Slow to swing, and nothing stands in its way." },
  old_two_hander: { name: "Old Two-Hander", slot: "main", weapon: "greatsword", attack: 17, value: 600, icon: "greatsword", tint: "#9aa0a3", layer: "greatsword", look: { iron: ["#2f3138", "#50545c", "#7a7f84", "#9a9e9c"], brass: ["#3a2a1e", "#5a3e28", "#7a5636", "#9a7048"] }, text: "A border soldier's blade, notched and reground. The grip has been rewound more than once." },
  dragonbone_greatsword: { name: "Dragonbone Greatsword", slot: "main", weapon: "greatsword", attack: 24, crit: 0.1, value: 1000, icon: "sword", tint: "#e0d4b8", layer: "greatsword",
    inflicts: { ailment: "burn", chance: 0.3, seconds: 3, power: 3 },
    text: "A two-handed blade ground from a dragon's bone, pale as ivory and warm in the hand. Its cuts sometimes catch fire." },
  wyvern_sting: { name: "Wyvern Sting", slot: "main", weapon: "dagger", attack: 10, crit: 0.12, value: 400, icon: "dagger", tint: "#2a2620", layer: "dagger",
    inflicts: { ailment: "poison", chance: 0.35, seconds: 6, power: 3 },
    text: "The barbed sting off a wyvern's tail, bound to a grip of wire and leather. The venom in its hollow never quite dries: a cut from it festers green." },
  rondel_dagger: { name: "Rondel Dagger", slot: "main", weapon: "dagger", attack: 7, crit: 0.15, value: 120, icon: "dagger", tint: "#c9ccc8", layer: "dagger", text: "A narrow, stiff blade between two discs. Finds the gaps in armour." },
  bearded_axe: { name: "Bearded Axe", slot: "main", weapon: "axe", attack: 16, value: 530, icon: "axe", tint: "#9aa0a3", layer: "axe", text: "A long-bearded head on an ash haft. Splits wood and shields alike." },
  quarterstaff: { name: "Quarterstaff", slot: "main", weapon: "staff", attack: 9, defense: 2, value: 80, icon: "staff", tint: "#9f7647", layer: "staff", text: "Iron-shod oak, as tall as a man. Good for keeping trouble at arm's length." },
  // Magic staffs (two-handed, drawn as a staff in other colours) and wands (one-handed, drawn as
  // a dagger in wood and brass): they shoot their spell while charged.
  apprentices_staff: {
    name: "Apprentice's Staff", slot: "main", weapon: "staff", attack: 7, defense: 1, value: 420, icon: "staff", tint: "#b9a4ff", layer: "staff",
    look: { wood: ["#2a2030", "#4a3a56", "#6d5a80", "#9886ab"], iron: ["#5a4a20", "#9a7a2e", "#cda546", "#f2dc8a"] },
    charged: { spell: "magic_missile", charges: 12, rest: 15, recharge: 8 },
    text: "Black ash shod in brass, warm to the touch. Point it and say the word, and a dart of light flies. A dozen, then it must rest.",
  },
  staff_of_embers: {
    name: "Staff of Embers", slot: "main", weapon: "staff", attack: 9, defense: 1, value: 900, icon: "staff", tint: "#ff9a3c", layer: "staff",
    look: { wood: ["#2a1410", "#5a2616", "#8a3c1c", "#c4642a"], iron: ["#3a2a20", "#7a4a2a", "#c47a3a", "#ffc070"] },
    charged: { spell: "firebolt", charges: 5, rest: 20, recharge: 25 },
    text: "Charred oak that never quite stops smouldering. Five times it hurls fire, and then it needs a long while to kindle again.",
  },
  wand_of_missiles: {
    name: "Wand of Missiles", slot: "main", weapon: "wand", attack: 2, value: 260, icon: "wand", tint: "#cdb98e", layer: "dagger",
    look: { iron: ["#3a2418", "#6a4428", "#946238", "#c08a52"], brass: ["#5a4a20", "#9a7a2e", "#cda546", "#f2dc8a"] },
    charged: { spell: "magic_missile", charges: 8, rest: 12, recharge: 10, power: 0.9 },
    text: "A length of polished hazel capped in brass. Wave it at something you dislike. Eight times.",
  },
  wand_of_frost: {
    name: "Wand of Frost", slot: "main", weapon: "wand", attack: 2, value: 340, icon: "wand", tint: "#9fe3f2", layer: "dagger",
    look: { iron: ["#2a3a48", "#4a6a80", "#7aa4c0", "#c4e6f2"], brass: ["#3a4a58", "#6a8698", "#9fc4d8", "#e4f4fa"] },
    charged: { spell: "frost_shard", charges: 8, rest: 12, recharge: 12 },
    text: "Pale birch, rimed at the tip in any weather. Its shards numb and hold.",
  },
  hunting_bow: { name: "Hunting Bow", slot: "main", weapon: "bow", attack: 7, value: 180, icon: "bow", tint: "#9f7647", layer: "bow", text: "A yew bow with a linen string. Without arrows it is a stout stick." },
  war_bow: { name: "War Bow", slot: "main", weapon: "bow", attack: 11, value: 400, icon: "bow", tint: "#6f4a2a", layer: "bow", text: "A tall bow of the best Spanish yew, horn-tipped, made in Aldermouth for the earl's archers. It takes a strong back and hits like a hammer." },
  // Arrows: a bow looses one a shot, from the bag (Hero.nock). Plain ones are cheap and every
  // town sells them; the others are a bowyer's or a hedge-witch's work, and dearer.
  arrows: { name: "Arrows", stacks: true, value: 1, icon: "arrows", tint: "#c9ccc8", ammo: {}, text: "Ash shafts, goose-fletched, with plain iron heads; sold by the sheaf. One is loosed a shot. Those that miss can often be found again, and those that strike pulled from the body." },
  broadhead_arrows: { name: "Broadhead Arrows", stacks: true, value: 4, icon: "arrows", tint: "#e0b07a", ammo: { damage: 2, inflicts: { ailment: "bleed", chance: 0.3, seconds: 6, power: 1 } }, text: "Wide, barbed heads for big game. They open a wound that goes on bleeding." },
  bodkin_arrows: { name: "Bodkin Arrows", stacks: true, value: 5, icon: "arrows", tint: "#7c8288", ammo: { damage: 4 }, text: "Long square heads of hardened steel, made for the earl's archers. They punch through mail, and through hide and scale as easily." },
  fire_arrows: { name: "Fire Arrows", stacks: true, value: 9, icon: "arrows", tint: "#ff9a3c", ammo: { damage: 1, kind: "fire", inflicts: { ailment: "burn", chance: 0.5, seconds: 4, power: 2 } }, text: "Heads bound in pitch-soaked tow under a fire-caller's sign. The sign wakes in the air, and they strike burning." },
  frost_arrows: { name: "Frost Arrows", stacks: true, value: 9, icon: "arrows", tint: "#9fe3f2", ammo: { damage: 1, kind: "frost", inflicts: { ailment: "slow", chance: 0.6, seconds: 4, power: 0.4 } }, text: "Heads of rimed glass, cold enough to mist on a summer's day. Whatever they strike goes heavy-limbed with the chill." },
  bramble_arrows: { name: "Bramble Arrows", stacks: true, value: 11, icon: "arrows", tint: "#7fbf6a", ammo: { inflicts: { ailment: "root", chance: 0.35, seconds: 2.5 } }, text: "Shafts wound in green briar by a hedge-witch. Where they strike, the briar sprouts and holds a creature to the ground." },
  thunderhead_arrows: { name: "Thunderhead Arrows", stacks: true, value: 14, icon: "arrows", tint: "#ffe066", ammo: { damage: 2, kind: "crush", inflicts: { ailment: "stun", chance: 0.25, seconds: 1 } }, text: "Blunt heads of a dark stone that cracks like thunder as it strikes, and leaves what it hits dazed." },
  // Bags and chests: carried in the bag, each gives it more squares (Hero.bagSize).
  satchel: { name: "Satchel", holds: 4, value: 45, icon: "satchel", tint: "#9a7048", text: "A leather satchel on a long strap. Carried in your bag, it gives you four more squares." },
  haversack: { name: "Haversack", holds: 6, value: 95, icon: "satchel", tint: "#8a8a5a", text: "A soldier's canvas haversack, many-pocketed. Carried in your bag, it gives you six more squares." },
  travellers_pack: { name: "Traveller's Pack", holds: 8, value: 190, icon: "satchel", tint: "#6a4a2a", text: "A great pack of oiled leather on a frame, for the long road. Carried in your bag, it gives you eight more squares." },
  small_coffer: { name: "Small Coffer", holds: 10, value: 330, icon: "chest", tint: "#a07a4a", text: "A little iron-bound coffer with a carrying strap and a stout lock. Carried in your bag, it gives you ten more squares." },
  sea_chest: { name: "Sea Chest", holds: 12, value: 540, icon: "chest", tint: "#5a4434", text: "A sailor's chest, tarred and rope-handled, built to be lugged up a gangway. Carried in your bag, it gives you twelve more squares." },
  // Off hand
  wooden_buckler: { name: "Wooden Buckler", slot: "off", defense: 3, value: 100, icon: "shield", tint: "#9f7647", layer: "buckler", text: "A small round shield of oak boards with an iron boss." },
  painted_round_shield: { name: "Painted Round Shield", slot: "off", defense: 6, value: 480, icon: "shield", tint: "#a3412f", layer: "round_shield", text: "Linden boards faced with leather and painted madder red. The paint has seen better days." },
  woodsmans_shield: { name: "Woodsman's Shield", slot: "off", defense: 6, value: 460, icon: "shield", tint: "#4a6b3e", layer: "round_shield", look: { cape: ["#1d2b1c", "#2f4a2c", "#4a6b3e", "#6f8f55"] }, text: "A round shield painted forest green, rim dented from use." },
  // Armour
  leather_coif: { name: "Leather Coif", slot: "head", defense: 1, value: 30, icon: "helm", tint: "#80502f", layer: "coif", look: { mail: ["#38222a", "#5b3429", "#80502f", "#a8743f"] }, text: "Boiled leather, laced under the chin." },
  mail_coif: { name: "Mail Coif", slot: "head", defense: 4, value: 250, icon: "helm", tint: "#aeb3b0", layer: "coif", text: "A hood of riveted mail over the head and shoulders." },
  kettle_hat: { name: "Kettle Hat", slot: "head", defense: 3, value: 150, icon: "helm", tint: "#9aa0a3", layer: "kettle_hat", text: "A broad-brimmed iron hat. Keeps off rain and blows alike." },
  leather_helm: { name: "Leather Helm", slot: "head", defense: 2, value: 60, icon: "helm", tint: "#80502f", layer: "helm", look: { iron: ["#38222a", "#5b3429", "#80502f", "#a8743f"] }, text: "Boiled leather moulded over a wooden form, with a nose guard." },
  steel_helm: { name: "Steel Helm", slot: "head", defense: 6, value: 600, icon: "helm", tint: "#aeb3b0", layer: "helm", text: "A rounded steel cap with a nasal. Rings when struck." },
  woad_tunic: { name: "Woad Tunic", slot: "body", defense: 1, value: 40, icon: "tunic", tint: "#456a83", text: "Good wool, dyed blue with woad, brass buttons down the front." },
  madder_tunic: { name: "Madder Tunic", slot: "body", defense: 1, value: 45, icon: "tunic", tint: "#a3412f", look: { tunic: ["#3e1a1c", "#6e2a26", "#9a4030", "#c06444"] }, text: "Red-brown wool, dyed with madder root." },
  padded_gambeson: { name: "Padded Gambeson", slot: "body", defense: 4, value: 200, icon: "tunic", tint: "#a88f60", look: { tunic: ["#54442c", "#806a44", "#a88f60", "#c8b282"] }, text: "Layers of quilted linen stuffed with tow." },
  // Body armour: worn in the body slot in place of clothes, and drawn over the tunic.
  mail_shirt: { name: "Mail Shirt", slot: "body", defense: 8, value: 900, icon: "mail", tint: "#a0a6aa", layer: "hauberk", text: "Riveted rings to mid-thigh and the elbow, hemmed with brass. Heavy, but worth every ounce." },
  rusted_hauberk: { name: "Rusted Hauberk", slot: "body", defense: 6, value: 300, icon: "mail", tint: "#88522f", layer: "hauberk", look: { mail: ["#2e1f1a", "#5e3423", "#7a4a2c", "#9a6a44"] }, text: "Mail left out in the rain too long. It still turns a blade." },
  leather_jerkin: { name: "Leather Jerkin", slot: "body", defense: 4, value: 220, icon: "mail", tint: "#80502f", layer: "hauberk", look: { mail: ["#38222a", "#5b3429", "#80502f", "#a8743f"] }, text: "Studded hide to mid-thigh, sleeves to the elbow." },
  breastplate: { name: "Breastplate", slot: "body", defense: 12, value: 2400, icon: "cuirass", tint: "#aeb3b0", layer: "breastplate", text: "A steel cuirass with a fauld over the belly and plates at the shoulders." },
  lacquered_cuirass: { name: "Lacquered Cuirass", slot: "body", defense: 7, value: 700, icon: "cuirass", tint: "#6e2228", layer: "breastplate", look: { iron: ["#2a0c10", "#4a161c", "#6e2228", "#94403e"] }, text: "Hobgoblin work: boiled leather plates lacquered oxblood red, hard as horn and light as a jerkin." },
  blackened_breastplate: { name: "Blackened Breastplate", slot: "body", defense: 13, value: 3000, icon: "cuirass", tint: "#3a3d44", layer: "breastplate", look: { iron: ["#141519", "#24262c", "#3a3d44", "#5d6068"] }, text: "Plate blackened in the forge against rust, and against being seen." },
  leather_bracers: { name: "Leather Bracers", slot: "hands", defense: 2, value: 70, icon: "glove", tint: "#80502f", layer: "bracers", text: "Hardened leather guards for the forearms, buckled in brass." },
  mail_gauntlets: { name: "Mail Gauntlets", slot: "hands", defense: 3, value: 150, icon: "glove", tint: "#a0a6aa", layer: "bracers", look: { leather: ["#2a2e35", "#4b5159", "#737a82", "#a0a6aa"] }, text: "Mail over the forearms, laced at the wrist." },
  plate_vambraces: { name: "Plate Vambraces", slot: "hands", defense: 4, value: 300, icon: "glove", tint: "#aeb3b0", layer: "bracers", look: { leather: ["#2f3138", "#50545c", "#7a7f84", "#aeb3b0"] }, text: "Hinged steel tubes for the forearms, buckled in brass." },
  leather_gloves: { name: "Leather Gloves", slot: "hands", defense: 1, value: 25, icon: "glove", tint: "#774e37", text: "Worn soft at the palms." },
  wool_hose: { name: "Wool Hose", slot: "legs", defense: 1, value: 15, icon: "legs", tint: "#2f4763", text: "Warm, and only a little darned." },
  madder_hose: { name: "Madder Hose", slot: "legs", defense: 1, value: 25, icon: "legs", tint: "#9a4030", look: { hose: ["#3e1a1c", "#6e2a26", "#9a4030", "#c06444"] }, text: "Red hose, a little bold for the road." },
  leather_leggings: { name: "Leather Leggings", slot: "legs", defense: 2, value: 70, icon: "legs", tint: "#5b3429", look: { hose: ["#2a1a17", "#46291f", "#68412b", "#8a5c3a"] }, text: "Stiff hide, laced at the side." },
  mail_chausses: { name: "Mail Chausses", slot: "legs", defense: 4, value: 260, icon: "legs", tint: "#a0a6aa", layer: "chausses", text: "Mail leggings, tied up to the belt with points." },
  plate_greaves: { name: "Plate Greaves", slot: "legs", defense: 6, value: 640, icon: "legs", tint: "#aeb3b0", layer: "greaves", text: "Cuisses, knee cops and greaves: steel from hip to ankle." },
  riding_boots: { name: "Riding Boots", slot: "feet", defense: 1, value: 40, icon: "boot", tint: "#5f4029", text: "Tall boots, resoled twice." },
  pale_turnshoes: { name: "Pale Turnshoes", slot: "feet", value: 12, icon: "boot", tint: "#bdb093", look: { shoes: ["#4f4535", "#7a6c52", "#a39475", "#c7b998"] }, text: "Soft undyed leather shoes, sewn inside out and turned." },
  // Trinkets
  knotwork_ring: { name: "Knotwork Ring", slot: "ring", maxHp: 5, value: 50, icon: "ring", look: { rune: ["#6e3a12", "#b0601e", "#e89a3a", "#ffe0a0"] }, tint: "#c47f5d", text: "A copper band with a carved knot. Said to keep the heart steady." },
  bone_charm: { name: "Bone Charm", slot: "neck", defense: 1, maxHp: 5, value: 35, icon: "amulet", tint: "#dfd3b3", text: "A carved knucklebone on a cord. The goblins swear by them." },
  // Food and potions
  loaf_of_bread: { name: "Loaf of Bread", heal: 15, mends: 20, stacks: true, value: 2, icon: "bread", tint: "#c8945a", text: "Brown bread, a day old." },
  dried_meat: { name: "Dried Meat", heal: 12, mends: 15, stacks: true, value: 8, icon: "jerky", sort: "bread", tint: "#8f4f3f", text: "Salted and smoked. Chewy." },
  wedge_of_cheese: { name: "Wedge of Cheese", heal: 14, mends: 20, stacks: true, value: 3, icon: "cheese", tint: "#e2c46a", text: "Hard ewe's-milk cheese with a rind like bark." },
  mutton_pie: { name: "Mutton Pie", heal: 30, mends: 30, stacks: true, value: 10, icon: "pie", sort: "bread", tint: "#b8743e", text: "Maud's pie: mutton, onion and a lot of pepper, in a crust you could stand on." },
  jug_of_ale: { name: "Jug of Ale", heal: 6, mends: 8, stacks: true, value: 1, icon: "mug", tint: "#b98a3e", text: "Brown, thick and a little sour. Brewed in the Arms' back room." },
  jug_of_cider: { name: "Jug of Cider", heal: 8, mends: 8, stacks: true, value: 2, icon: "mug", tint: "#d9b44a", text: "Rough cider from the Carters' orchard. Sharper than it looks." },
  flask_of_mead: { name: "Flask of Mead", heal: 20, mends: 25, stacks: true, value: 6, icon: "flask", sort: "mug", tint: "#e0a83c", text: "Honey wine, sweet and strong. Warms you to your boots." },
  silver_rimmed_horn: { name: "Silver-Rimmed Horn", value: 40, keep: true, icon: "horn", tint: "#d8c8a0", text: "An ox horn rimmed and tipped with silver, a W scratched by the rim. Someone's treasure." },
  pedlars_parcel: { name: "Pedlar's Parcel", value: 0, keep: true, icon: "parcel", tint: "#a07a4e", text: "Sewn up in sacking and tied with cord. Heavy for its size. For Osric the smith." },
  hildas_letter: { name: "Hilda's Letter", keep: true, value: 0, icon: "letter", tint: "#e0d4b0", text: "A letter folded small and sealed with a blob of tallow, for Hedda the weaver in Millbrook. It smells of wool." },
  antidote: { name: "Antidote", cures: ["poison", "fever"], stacks: true, value: 35, icon: "potion", tint: "#7fcf4a", text: "Green and foul, steeped from bitter herbs. Drawn off quickly, it stops venom in the blood, and breaks a filth fever." },
  linen_bandage: { name: "Linen Bandage", cures: ["bleed"], heal: 4, instant: true, stacks: true, value: 6, icon: "bandage", sort: "pouch", tint: "#e8e0c8", text: "A roll of clean boiled linen. Bound tight, it stops a wound bleeding." },
  healing_potion: { name: "Healing Potion", heal: 40, instant: true, stacks: true, value: 40, icon: "potion", tint: "#c8423a", text: "Bitter, red and thick. Closes wounds quickly." },
  // Stronger potions for those who can take, and give, a great deal more.
  strong_healing_potion: { name: "Strong Healing Potion", heal: 100, instant: true, stacks: true, value: 110, icon: "potion", tint: "#a82a3a", text: "Dark as old wine and twice as thick. A soldier's draught: it shuts a sword-cut while you watch." },
  great_healing_potion: { name: "Great Healing Potion", heal: 200, instant: true, stacks: true, value: 260, icon: "potion", tint: "#7a1830", text: "Nearly black, and warm in the hand. A master's brewing, steeped a month: it brings a body back from the very edge." },
  // Scrolls: each writes a spell into the book when read (and is used up).
  ...scrolls(),
  // Recipes: each teaches a dish or a potion when read (and is used up).
  ...recipeItems(),
  // Trophies and goods
  rat_tail: { name: "Rat Tail", stacks: true, value: 1, icon: "tail", sort: "pouch", tint: "#c4948a", text: "A long, naked, scaly tail. The mayor pays a bounty on them, holding them at arm's length." },
  boar_tusk: { name: "Boar Tusk", stacks: true, value: 20, icon: "tusk", sort: "pouch", tint: "#e0d2a4", text: "A curved yellow tusk, sharp along its inner edge. Hunters wear them; carvers want them." },
  troll_hide: { name: "Troll Hide", stacks: true, value: 90, icon: "hide", tint: "#5e6e52", text: "A slab of gray-green hide, thick as bark and still damp. Armourers say it turns a blade, if you can cure it." },
  troll_tooth: { name: "Troll Tooth", stacks: true, value: 60, icon: "tusk", sort: "pouch", tint: "#d8ccaa", text: "A yellow tusk the size of a thumb. Ground fine, apothecaries say it helps wounds knit." },
  adder_skin: { name: "Adder Skin", stacks: true, value: 15, icon: "snakeskin", sort: "hide", tint: "#8a7e6a", text: "A thin gray-brown snakeskin with a dark zigzag down it. Glovers and bowyers want it for grips." },
  adder_venom_sac: { name: "Adder Venom Sac", stacks: true, value: 20, icon: "sac", sort: "pouch", tint: "#d8c870", text: "A tiny bladder of an adder's venom. Apothecaries make antidote from the very thing it cures." },
  wisp_light: { name: "Wisp-Light", stacks: true, value: 50, icon: "vial", sort: "pouch", tint: "#a8d4ff", text: "A mote of cold witch-light that would not go out, caught in a stoppered vial. It glows faintly blue, and is never warm." },
  bat_wing: { name: "Bat Wing", stacks: true, value: 4, icon: "wing", sort: "hide", tint: "#4a3a32", text: "A dried bat's wing, thin as old leather. Hedge-witches buy them by the dozen, and won't say what for." },
  wyvern_scale: { name: "Wyvern Scale", stacks: true, value: 80, icon: "scale", sort: "hide", tint: "#7a8a4a", text: "A bronze-green scale the size of a palm, harder than horn and light as bark. Armourers would sell their mothers for a shirt's worth." },
  wyvern_venom: { name: "Wyvern Venom", stacks: true, value: 150, icon: "vial", sort: "pouch", tint: "#a8c040", text: "A stoppered flask of venom drawn from a wyvern's sting, faintly green and still warm. One drop would drop an ox." },
  dragon_scale: { name: "Dragon Scale", stacks: true, value: 200, icon: "scale", sort: "hide", tint: "#7a2420", text: "A plate of oxblood scale as broad as a hand, still warm. No smith in the hundred knows how to work it." },
  dragons_heart: { name: "Dragon's Heart", value: 1000, icon: "heart", sort: "pouch", tint: "#ff7a20", text: "A dragon's heart, dried hard as amber, with an ember still glowing deep inside it. Alchemists speak of a potion of embers that never fades." },
  hoard_crown: { name: "Hoard Crown", value: 1500, icon: "crown", sort: "amulet", tint: "#e8c040", text: "A heavy gold crown from the dragon's hoard, set with garnets. Older than the hundred; the mayor would give a great deal to have it." },
  ruby: { name: "Ruby", stacks: true, value: 150, icon: "gem", sort: "pouch", tint: "#c82a34", text: "A red stone the size of a thumbnail, from the hoard." },
  emerald: { name: "Emerald", stacks: true, value: 120, icon: "gem", sort: "pouch", tint: "#22904e", text: "A green stone, cut long ago by careful hands, from the hoard." },
  gold_chalice: { name: "Gold Chalice", value: 300, icon: "chalice", sort: "horn", tint: "#e0b040", text: "A dwarf-made cup of beaten gold, scorched black on one side." },
  leech_bait: { name: "Leech Bait", stacks: true, value: 6, icon: "gobbet", sort: "meat", tint: "#5a3a34", bait: { level: 5, secs: 90 },
    text: "A gobbet of giant leech, dark and still faintly twitching. Threaded on the hook it bleeds into the water, and every fish for a furlong comes to see." },
  leech_jaws: { name: "Leech Jaws", stacks: true, value: 22, icon: "jaws", sort: "pouch", tint: "#6a4a3e", text: "The ring of a giant leech's sucker with its three little saw-edged jaws. Barber-surgeons grind them into a salve that keeps blood from clotting." },
  lurkers_eye: { name: "Lurker's Eye", stacks: true, value: 70, icon: "eye", sort: "pouch", tint: "#e8a020", text: "A bog lurker's amber eye, the size of a hen's egg, that keeps a faint glow in the dark. Alchemists say it sees through mud." },
  mire_toad_skin: { name: "Mire Toad Skin", stacks: true, value: 18, icon: "toadskin", sort: "pouch", tint: "#6a7a3a", text: "A warty olive skin, still faintly numbing to the touch. Alchemists steep it; handle it with gloves." },
  bear_claw: { name: "Bear Claw", stacks: true, value: 25, icon: "claw", sort: "pouch", tint: "#d4c8ac", text: "A pale curved claw as long as a finger. Hunters string them on a cord." },
  scorpion_venom: { name: "Scorpion Venom", stacks: true, value: 40, icon: "sac", sort: "pouch", tint: "#c8b040", text: "A sac of yellow venom from a giant scorpion's sting. Apothecaries pay well, and handle it with tongs." },
  chitin_plate: { name: "Chitin Plate", stacks: true, value: 25, icon: "chitin", sort: "pouch", tint: "#b08a4a", text: "A sand-coloured plate of scorpion armour, light and harder than horn." },
  iron_shackle: { name: "Iron Shackle", stacks: true, value: 8, icon: "shackle", sort: "pouch", tint: "#6e6c68", text: "A broken iron cuff with a length of chain. Someone once held an ogre, for a while." },
  rune_stone: { name: "Rune Stone", stacks: true, value: 200, icon: "rune", sort: "pouch", tint: "#ffb43a", text: "A block of granite carved with a rune that still glows amber, warm to the touch. Older than any kingdom." },
  granite_block: { name: "Granite Block", stacks: true, value: 4, icon: "stone", sort: "pouch", tint: "#8a8680", text: "Good dressed stone. A mason would take it." },
  chieftains_torc: { name: "Chieftain's Torc", slot: "neck", defense: 2, maxHp: 12, value: 320, icon: "amulet", tint: "#e0b43a", text: "A twisted gold neck-ring, much mended. A goblin chief wears its whole tribe's plunder at its throat." },
  brood_mothers_eye: { name: "Brood Mother's Eye", stacks: true, value: 150, icon: "eye", sort: "pouch", tint: "#c45ae0", text: "A hard violet bead the size of a plum, still faintly glowing. Hedge-witches and scholars both pay for them." },
  goblin_ear: { name: "Goblin Ear", stacks: true, value: 5, icon: "ear", sort: "pouch", tint: "#6f7a3a", text: "The mayor pays a bounty on these." },
  wolf_pelt: { name: "Wolf Pelt", stacks: true, value: 25, icon: "pelt", sort: "hide", tint: "#7a7f84", text: "Grey fur. A tanner would want it." },
  spider_silk: { name: "Spider Silk", stacks: true, value: 30, icon: "skein", sort: "pouch", tint: "#e8e6dc", text: "A skein of giant spider's thread, strong as wire." },
  // Tools for the trades (skills taught by people; see TRADES below).
  // Held in the main hand to fish (no weapon: you fight bare-handed with it). It is drawn only
  // while fishing, as the explorer's "rod" layer.
  fishing_rod: { name: "Fishing Rod", slot: "main", tool: "rod", value: 40, icon: "rod", tint: "#9f7647", text: "Hazel, a horsehair line and a bent iron hook. Edwin's make." },
  skinning_knife: { name: "Skinning Knife", tool: "knife", value: 30, icon: "knife", tint: "#c9ccc8", text: "A short curved blade with a bone grip, for skinning and jointing." },
  felling_axe: { name: "Felling Axe", slot: "main", weapon: "axe", attack: 12, value: 150, icon: "axe", tint: "#8c9396", layer: "axe", text: "A long-hafted axe with a narrow bit, made for trees. It will do for goblins at a pinch." },
  // Fish (fishing): they bite more often, and the better kinds come, as the skill grows.
  roach: { name: "Roach", heal: 3, mends: 10, stacks: true, value: 13, icon: "fish", tint: "#b9c2b0", text: "A small silver fish with red eyes. Bony." },
  perch: { name: "Perch", heal: 4, mends: 10, stacks: true, value: 15, icon: "fish", tint: "#8f9a4a", text: "Striped and spiny-backed. Good fried." },
  brown_trout: { name: "Brown Trout", heal: 6, mends: 10, stacks: true, value: 25, icon: "fish", tint: "#a8865a", text: "Speckled gold and brown. Fit for the mayor's table." },
  eel: { name: "Eel", heal: 6, mends: 10, stacks: true, value: 30, icon: "eel", sort: "fish", tint: "#5d5a3a", text: "Long, slippery and still wriggling. Jellied, it sells well." },
  pike: { name: "Pike", heal: 9, mends: 10, stacks: true, value: 50, icon: "fish", tint: "#6d7f4a", text: "A long green pike with a mouthful of teeth. The lake's wolf." },
  salmon: { name: "Salmon", heal: 12, mends: 10, stacks: true, value: 70, icon: "fish", tint: "#d08a6a", text: "A great silver salmon, run in from the sea. A lord's fish." },
  gudgeon: { name: "Gudgeon", heal: 2, mends: 10, stacks: true, value: 13, icon: "fish", tint: "#a89a70", text: "A little whiskered bottom-feeder from a gravelly run. Fried whole, by the handful." },
  bream: { name: "Bream", heal: 5, mends: 10, stacks: true, value: 18, icon: "fish", tint: "#b8a050", text: "Deep-bodied and bronze, and slimy as a wet sack. Bony, but it fills a pot." },
  tench: { name: "Tench", heal: 6, mends: 10, stacks: true, value: 25, icon: "fish", tint: "#6a7a3a", text: "Olive-green and slippery, with little red eyes. Folk say its slime heals other fish." },
  chub: { name: "Chub", heal: 4, mends: 10, stacks: true, value: 18, icon: "fish", tint: "#8a8a70", text: "A fat, big-mouthed river fish. Eats anything, and tastes of not much." },
  grayling: { name: "Grayling", heal: 6, mends: 10, stacks: true, value: 30, icon: "fish", tint: "#8a94a0", text: "Silver-grey, with a great sail of a back fin. Smells of thyme fresh from the water." },
  flounder: { name: "Flounder", heal: 5, mends: 10, stacks: true, value: 15, icon: "flatfish", sort: "fish", tint: "#9a8060", text: "A flat brown fish with both eyes on one side. Lies in the mud where the river meets the sea." },
  mackerel: { name: "Mackerel", heal: 7, mends: 10, stacks: true, value: 20, icon: "fish", tint: "#4a7a8a", text: "Barred blue and green, and oily. Eat it today; it won't keep." },
  sea_bass: { name: "Sea Bass", heal: 10, mends: 10, stacks: true, value: 45, icon: "fish", tint: "#a0a8b0", text: "A big silver bass from the surf. A fish for a feast." },
  minnow: { name: "Minnow", heal: 1, mends: 8, stacks: true, value: 4, icon: "fish", tint: "#9aa88a", text: "A finger-long thing, olive and gold. Hardly a mouthful: fried by the dozen, or kept for bait." },
  bleak: { name: "Bleak", heal: 1, mends: 8, stacks: true, value: 6, icon: "fish", tint: "#c8d0d0", text: "A slip of a silver fish that shoals at the top of the water. Its scales were scraped off once, for false pearls." },
  stone_loach: { name: "Stone Loach", heal: 1, mends: 8, stacks: true, value: 5, icon: "fish", tint: "#8a7a5a", text: "A little whiskered thing that hides under the stones by day and comes out to feed in the dark." },
  sprat: { name: "Sprat", heal: 1, mends: 8, stacks: true, value: 5, icon: "fish", tint: "#a8b8c0", text: "A little silver sea fish that comes in shoals of thousands. Salted down by the barrel for winter." },
  dab: { name: "Dab", heal: 2, mends: 10, stacks: true, value: 9, icon: "flatfish", sort: "fish", tint: "#a89070", text: "A little flatfish, rough as a cat's tongue on top. Sweeter than a flounder." },
  smelt: { name: "Smelt", heal: 2, mends: 10, stacks: true, value: 10, icon: "fish", tint: "#b8c8c0", text: "Slim, silver and nearly see-through. Fresh from the water it smells, of all things, of cucumber." },
  dace: { name: "Dace", heal: 2, mends: 10, stacks: true, value: 11, icon: "fish", tint: "#b0b8b0", text: "A quick little silver fish of clean runs. It darts off the moment your shadow touches the water." },
  herring: { name: "Herring", heal: 3, mends: 10, stacks: true, value: 11, icon: "fish", tint: "#8aa0b0", text: "Silver and blue, and so many come in at once the sea seems to boil. Salt it, smoke it, or eat it tonight." },
  rudd: { name: "Rudd", heal: 3, mends: 10, stacks: true, value: 12, icon: "fish", tint: "#c0a050", text: "Gold-flanked, with fins as red as a robin's breast. Takes from the top of the water on a warm day." },
  crucian_carp: { name: "Crucian Carp", heal: 4, mends: 10, stacks: true, value: 16, icon: "fish", tint: "#b09040", text: "A round little golden carp of ponds and ditches. It will live a day out of water, the old wives say." },
  pollack: { name: "Pollack", heal: 6, mends: 10, stacks: true, value: 22, icon: "fish", tint: "#6a7a50", text: "Bronze-green, from the rocks and weed under the docks. It comes up to feed when the light is low." },
  grey_mullet: { name: "Grey Mullet", heal: 7, mends: 10, stacks: true, value: 28, icon: "fish", tint: "#9aa0a8", text: "Thick-lipped, grey and shy as a deer: it mouths a bait for an age, and leaves it more often than not." },
  barbel: { name: "Barbel", heal: 7, mends: 10, stacks: true, value: 32, icon: "fish", tint: "#9a8050", text: "A long bronze bottom fish with four whiskers. Pulls like a carthorse. Never eat the roe." },
  cod: { name: "Cod", heal: 8, mends: 10, stacks: true, value: 34, icon: "fish", tint: "#8a8a6a", text: "A great mottled cod with a whisker under its chin. Salted and dried, it keeps all winter." },
  burbot: { name: "Burbot", heal: 8, mends: 10, stacks: true, value: 38, icon: "fish", tint: "#6a6040", text: "The freshwater cod: mottled, whiskered and slimy. It feeds only in the dark and the cold." },
  carp: { name: "Carp", heal: 9, mends: 10, stacks: true, value: 40, icon: "fish", tint: "#a08040", text: "A great bronze carp, the kind the great houses keep in stew-ponds for fast days. Old and wary." },
  lamprey: { name: "Lamprey", heal: 7, mends: 10, stacks: true, value: 45, icon: "eel", sort: "fish", tint: "#6a6a7a", text: "Eel-shaped, with a round sucking mouth and no jaw. Baked in a pie, a dish for kings, who have died of eating too many." },
  conger: { name: "Conger", heal: 10, mends: 10, stacks: true, value: 48, icon: "eel", sort: "fish", tint: "#4a4a4a", text: "A conger as thick as your arm and longer than you are, out of the holes under the docks. Bites like a dog." },
  char: { name: "Char", heal: 10, mends: 10, stacks: true, value: 55, icon: "fish", tint: "#c05a40", text: "Red-bellied and speckled, from cold deep water. It only comes up at first light." },
  sea_trout: { name: "Sea Trout", heal: 11, mends: 10, stacks: true, value: 60, icon: "fish", tint: "#b0b8c0", text: "A trout that went to sea and came back silver. It runs up from the salt in the dark." },
  turbot: { name: "Turbot", heal: 14, mends: 10, stacks: true, value: 95, icon: "flatfish", sort: "fish", tint: "#8a7a60", text: "A great round flatfish studded with bony knobs. The finest fish in the sea, the cooks say." },
  sturgeon: { name: "Sturgeon", heal: 18, mends: 10, stacks: true, value: 150, icon: "fish", tint: "#7a7a6a", text: "Armoured in rows of bony plates and longer than a man. A royal fish: by old right, the lord's." },
  // Wood (woodcutting).
  firewood: { name: "Firewood", stacks: true, value: 3, icon: "log", tint: "#8a6440", text: "Split logs, a day's burning. Every hearth wants them." },
  charcoal: { name: "Charcoal", stacks: true, value: 5, icon: "charcoal", sort: "log", tint: "#3a3430", text: "A sack of charcoal from the clamps in Greystone Pines. Burns hotter than wood; every smith wants it." },
  smoked_eel: { name: "Smoked Eel", stacks: true, value: 36, icon: "eel", sort: "fish", tint: "#8a5a30", text: "An eel smoked over alder by Hugh, the salter in Gullhaven. Keeps for weeks, and tastes of the smoke.", heal: 18, mends: 25 },
  sound_timber: { name: "Sound Timber", stacks: true, value: 12, icon: "timber", sort: "log", tint: "#b08a58", text: "A straight length of heartwood, fit for a beam or a cart." },
  yew_stave: { name: "Yew Stave", stacks: true, value: 40, icon: "stave", sort: "log", tint: "#c46a3a", text: "Yew split with the sapwood on the back, for a bowyer. Worth its weight." },
  ...carcassGoods(),
  // Plants (foraging): roots, leaves, flowers, berries, saps, fungi (forage.ts).
  ...FORAGE_ITEMS,
  // Cooked and brewed (dishes.ts; the rules are in recipes.ts).
  ...MADE_ITEMS,
  // Weapons, armour and jewellery with magic in them (gear_items.ts).
  ...GEAR_ITEMS,
};

export const BAG_SIZE = 24;
/** The most squares bags and chests carried can add to the bag (Hero.bagSize). */
export const BAG_EXTRA_MAX = 24;
/** The pouch: squares after the bag's (Hero.bag[BAG_SIZE...]) that hold only provisions
 *  (see pouchItem), so gathering and cooking don't crowd out gear. It never fills: it grows a
 *  row whenever its last row is taken (Hero.tidyPouch), and shrinks back to this size. */
export const POUCH_SIZE = 24;
/** The pouch grows and shrinks a row of this many squares at a time (the panel's columns). */
export const POUCH_ROW = 6;

/** What kind of thing an item counts as (its `sort`, else its icon). */
export function sortOf(d: ItemDef): Icon {
  return d.sort ?? d.icon;
}

/** Can it go in the pouch? Provisions: foraged goods, food and drink, potions and cures,
 *  dishes, fish and meat. Never gear. */
export function pouchItem(id: string): boolean {
  const d = ITEMS[id];
  if (!d || d.slot) return false;
  return !!(d.forage || d.dish || d.boon || d.heal || d.cures || sortOf(d) === "fish" || sortOf(d) === "meat");
}

export interface Stack {
  id: string;
  qty: number;
}

// ------------------------------------------------------------------ skills

export type SkillId =
  | "sword" | "greatsword" | "axe" | "dagger" | "staff" | "bow" | "brawling"
  | "shield" | "toughness" | "stealth" | "riding"
  | "fishing" | "woodcutting" | "butchery" | "skinning" | "foraging";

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
    effect: (l) => `+${toughnessHp(l)} max HP`,
  },
  riding: {
    name: "Riding", group: "body", train: "Ride (click a riding horse; X to get down)", taughtBy: "Hob, the groom at the Millbrook paddock",
    effect: (l) => `Ride ${pct(rideScale(l) - 1)} faster`,
  },
  stealth: {
    name: "Stealth", group: "body", train: "Sneak about", taughtBy: "Ailith, a huntress in Millbrook",
    effect: (l) => `Noticed ${Math.round((1 - stealthScale(l)) * 100)}% less far while sneaking`,
  },
  fishing: {
    name: "Fishing", group: "trades", train: "Fish (hold a rod, click water)", taughtBy: "Edwin, an old fisherman at the Ashford dock",
    effect: (l) => `Casts ${castReach(l).toFixed(1)} m, bites ${pct(1 - workScale(l, 0.02, 0.35))} sooner, ${strikeWindow(l).toFixed(2)}s to strike, lands ${pct(fishLand(l))}${l >= FISH.at(-1)!.min ? "" : `; ${FISH.find((f) => f.min > l)!.name.toLowerCase()} from level ${FISH.find((f) => f.min > l)!.min}`}`,
  },
  woodcutting: {
    name: "Woodcutting", group: "trades", train: "Chop trees (click one with an axe)", taughtBy: "Godric, a woodcutter in Greystone Pines",
    effect: (l) => `A load in ${(CHOP_TIME * workScale(l, 0.02, 0.35)).toFixed(1)}s, timber ${pct(timberChance(l))}${l >= YEW_MIN ? `, yew staves ${pct(yewChance(l))}` : `; yew staves from level ${YEW_MIN}`}`,
  },
  butchery: {
    name: "Butchery", group: "trades", train: "Butcher carcasses (click one with a knife)", taughtBy: "Ailith, a huntress in Millbrook",
    effect: (l) => `${pct(meatShare(l))} of the meat in ${(DRESS_TIME * workScale(l, 0.025, 0.3)).toFixed(1)}s, prime cuts ${pct(primeChance(l))}`,
  },
  skinning: {
    name: "Skinning", group: "trades", train: "Skin carcasses (click one with a knife)", taughtBy: "Ailith, a huntress in Millbrook",
    effect: (l) => `Hide saved ${pct(hideChance(l))} in ${(DRESS_TIME * workScale(l, 0.025, 0.3)).toFixed(1)}s, fine hides ${pct(primeChance(l))}`,
  },
  foraging: {
    name: "Foraging", group: "trades", known: true, train: "Gather plants (click a flower, herb, shrub or tree)",
    lessons: "Ailith the huntress, Hedda the weaver, and Gilbert the pedlar",
    effect: (l) => `A small plant in ${(FORAGE_TIME.small * workScale(l, 0.02, 0.4)).toFixed(1)}s, spoiled ${pct(forageSpoil(l))}, two at once ${pct(forageDouble(l))}; the rarer parts come with practice`,
  },
};

/** The skill each kind of weapon trains and draws on. */
export const WEAPON_SKILL: Record<WeaponKind, SkillId> = {
  // A wand is held and thrust like a dagger (its skill only paces the thrust; its bolts are
  // magic and train nothing).
  sword: "sword", greatsword: "greatsword", axe: "axe", dagger: "dagger", staff: "staff", bow: "bow", wand: "dagger", fist: "brawling",
};

function freshSchools(): Record<School, { level: number; xp: number }> {
  return Object.fromEntries(SCHOOL_IDS.map((id) => [id, { level: 1, xp: 0 }])) as Record<School, { level: number; xp: number }>;
}

function freshSkills(): Record<SkillId, { level: number; xp: number }> {
  const out = {} as Record<SkillId, { level: number; xp: number }>;
  for (const [id, def] of Object.entries(SKILLS) as [SkillId, SkillDef][]) out[id] = { level: def.taughtBy ? 0 : 1, xp: 0 };
  return out;
}

const MAX_SKILL = 50;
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
  return def.instant || def.boon ? `${def.heal ?? 0} HP` : `${def.heal ?? 0} HP over ${def.mends ?? MEAL_SECS}s`;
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
function blockChance(level: number): number {
  return Math.min(0.45, 0.05 + 0.01 * (level - 1));
}

/**
 * Practice for one swing or shot with a weapon skill at `level`. Swinging at nothing teaches
 * the first few levels; then hitting peaceful creatures a few more; past that only foes,
 * the harder the better (their kill XP is their `challenge`), and a foe much weaker than the
 * skill teaches little.
 */
export function weaponPractice(level: number, what: "air" | "tame" | "foe", challenge = 0): number {
  if (what === "air") return level < 4 ? 3 : 0.05;
  if (what === "tame") return level < 8 ? 6 : 0.4;
  const full = 4 + 0.8 * challenge;
  return level > challenge ? full * Math.max(0.15, challenge / level) : full;
}

// ------------------------------------------------------------------ trades

/** How long a trade's work takes at a level, as a share of the base time: shorter with
 *  practice, down to a floor. */
export function workScale(level: number, perLevel: number, floor: number): number {
  return Math.max(floor, 1 - perLevel * (level - 1));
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

/** Fish: the level each starts biting at, its practice, how often it bites in each kind of
 *  water (a weight; not listed, never), and the haunts it favours (multipliers on that weight
 *  where the cast's spot has them), and the parts of the day it bites in (`when`, daytime.ts;
 *  not given, at any hour). In order of level. */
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

export const FISH: { id: string; name: string; min: number; xp: number; where: Partial<Record<Waters, number>>; haunts?: Partial<Record<Haunt, number>>; when?: DayPart[]; ways: FishWays }[] = [
  // Small shoal fish: quick little shadows that worry at the bait.
  { id: "roach", name: "Roach", min: 1, xp: 3, where: { lake: 10, marsh: 6, river: 3 }, haunts: { slack: 1.4 },
    ways: { come: 2.4, nibble: [1, 2.6], grab: 0.15, leaves: 0.1, length: 0.24, width: 0.09, wag: 1.2 } },
  // Bold and greedy: often takes it at once.
  { id: "perch", name: "Perch", min: 1, xp: 4, where: { lake: 6, river: 3, marsh: 2 }, haunts: { cover: 3 }, when: ["dawn", "day", "dusk"],
    ways: { come: 2, nibble: [0.6, 1.6], grab: 0.45, leaves: 0.05, length: 0.28, width: 0.12, wag: 1 } },
  // A tiny bottom fish that picks and picks.
  { id: "gudgeon", name: "Gudgeon", min: 1, xp: 3, where: { brook: 10, river: 4 }, haunts: { slack: 1.3 },
    ways: { come: 2.6, nibble: [2, 4.5], grab: 0.05, leaves: 0.15, length: 0.16, width: 0.06, wag: 1.4 } },
  // Flat and broad on the bottom: a wide, round shadow that creeps up.
  { id: "flounder", name: "Flounder", min: 1, xp: 4, where: { estuary: 8, sea: 6 }, haunts: { meeting: 1.6 },
    ways: { come: 3.5, nibble: [1.5, 3], grab: 0.1, leaves: 0.1, length: 0.34, width: 0.26, wag: 0.4 } },
  // Tiddlers: worth little, but they bite when nothing else will.
  { id: "minnow", name: "Minnows", min: 1, xp: 2, where: { brook: 6, river: 2 }, haunts: { slack: 1.3 }, when: ["day"],
    ways: { come: 2, nibble: [1.5, 3.5], grab: 0.1, leaves: 0.2, length: 0.09, width: 0.03, wag: 1.6 } },
  { id: "bleak", name: "Bleak", min: 1, xp: 2, where: { river: 5, lake: 3 }, haunts: { out: 1.2 }, when: ["day"],
    ways: { come: 1.8, nibble: [0.6, 1.5], grab: 0.3, leaves: 0.15, length: 0.14, width: 0.04, wag: 1.3 } },
  { id: "stone_loach", name: "Stone loach", min: 1, xp: 2, where: { brook: 5 }, haunts: { fast: 1.3 }, when: ["night"],
    ways: { come: 3, nibble: [2, 4], grab: 0.05, leaves: 0.2, length: 0.1, width: 0.03, wag: 1.8 } },
  { id: "sprat", name: "Sprats", min: 1, xp: 2, where: { sea: 5 }, haunts: { out: 1.3 }, when: ["day"],
    ways: { come: 1.6, nibble: [0.5, 1.2], grab: 0.35, leaves: 0.15, length: 0.12, width: 0.03, wag: 1.3 } },
  { id: "dab", name: "Dabs", min: 2, xp: 3, where: { sea: 5, estuary: 3 }, haunts: { slack: 1.2 },
    ways: { come: 3.2, nibble: [1.2, 2.8], grab: 0.1, leaves: 0.1, length: 0.22, width: 0.16, wag: 0.4 } },
  { id: "dace", name: "Dace", min: 2, xp: 3, where: { river: 5, brook: 3 }, haunts: { fast: 1.4 }, when: ["day", "dusk"],
    ways: { come: 1.6, nibble: [0.5, 1.4], grab: 0.35, leaves: 0.12, length: 0.2, width: 0.05, wag: 1.1 } },
  { id: "rudd", name: "Rudd", min: 2, xp: 3, where: { marsh: 5, lake: 4 }, haunts: { slack: 1.3, cover: 1.3 }, when: ["day"],
    ways: { come: 2.2, nibble: [0.8, 2], grab: 0.25, leaves: 0.1, length: 0.22, width: 0.09, wag: 1.1 } },
  { id: "smelt", name: "Smelt", min: 3, xp: 3, where: { estuary: 6 }, haunts: { meeting: 1.4 }, when: ["dusk"],
    ways: { come: 1.8, nibble: [0.6, 1.6], grab: 0.3, leaves: 0.1, length: 0.18, width: 0.04, wag: 1.2 } },
  { id: "herring", name: "Herring", min: 3, xp: 4, where: { sea: 6 }, haunts: { out: 1.6, deep: 1.2 }, when: ["night"],
    ways: { come: 1.5, nibble: [0.5, 1.2], grab: 0.4, leaves: 0.1, length: 0.26, width: 0.06, wag: 1.1 } },
  // Deep-bodied and slow: mouths the bait a long while.
  { id: "bream", name: "Bream", min: 3, xp: 5, where: { lake: 5, marsh: 3 }, haunts: { slack: 1.3, deep: 1.5 }, when: ["dusk", "night", "dawn"],
    ways: { come: 4, nibble: [2.5, 5], grab: 0.05, leaves: 0.15, length: 0.4, width: 0.2, wag: 0.6 } },
  { id: "chub", name: "Chub", min: 4, xp: 5, where: { river: 6, brook: 2 }, haunts: { cover: 3, slack: 1.3 },
    ways: { come: 2.5, nibble: [1, 2.2], grab: 0.35, leaves: 0.1, length: 0.4, width: 0.14, wag: 0.9 } },
  // Darts in from the fast water and snatches.
  { id: "brown_trout", name: "Trout", min: 5, xp: 7, where: { brook: 5, river: 4 }, haunts: { fast: 2.2, meeting: 1.5 }, when: ["dawn", "dusk"],
    ways: { come: 1.6, nibble: [0.5, 1.2], grab: 0.55, leaves: 0.08, length: 0.4, width: 0.11, wag: 1 } },
  { id: "crucian_carp", name: "Crucian carp", min: 5, xp: 6, where: { marsh: 4, lake: 2 }, haunts: { slack: 1.5 }, when: ["dawn", "dusk"],
    ways: { come: 3.2, nibble: [2, 4], grab: 0.08, leaves: 0.15, length: 0.24, width: 0.13, wag: 0.7 } },
  { id: "mackerel", name: "Mackerel", min: 6, xp: 6, where: { sea: 7 }, haunts: { out: 2, deep: 1.3 }, when: ["day"],
    ways: { come: 1.4, nibble: [0.4, 1], grab: 0.6, leaves: 0.05, length: 0.34, width: 0.08, wag: 1.1 } },
  // A shy, thick-set fish of the weeds: the longest nibbler, and often gives it up.
  { id: "tench", name: "Tench", min: 7, xp: 8, where: { marsh: 5, lake: 1.5 }, haunts: { slack: 1.6 }, when: ["dawn", "night"],
    ways: { come: 4.5, nibble: [3, 6], grab: 0.05, leaves: 0.2, length: 0.45, width: 0.17, wag: 0.6 } },
  // Lurks in the rocks and weed under docks, up when the light is low.
  { id: "pollack", name: "Pollack", min: 8, xp: 8, where: { sea: 4 }, haunts: { cover: 2.2, deep: 1.3 }, when: ["dawn", "dusk"],
    ways: { come: 1.8, nibble: [0.6, 1.5], grab: 0.45, leaves: 0.08, length: 0.5, width: 0.13, wag: 0.9 } },
  { id: "grayling", name: "Grayling", min: 9, xp: 9, where: { river: 3, brook: 2 }, haunts: { fast: 2.5 }, when: ["day"],
    ways: { come: 2, nibble: [0.8, 2], grab: 0.3, leaves: 0.1, length: 0.38, width: 0.1, wag: 1 } },
  // A long thin shadow that winds its way in, and toys with the bait.
  { id: "eel", name: "Eels", min: 10, xp: 9, where: { marsh: 4, estuary: 4, lake: 2, river: 1 }, haunts: { cover: 2.5, deep: 1.3 }, when: ["dusk", "night"],
    ways: { come: 3.5, nibble: [2.5, 5.5], grab: 0.1, leaves: 0.12, length: 0.7, width: 0.06, wag: 3 } },
  // The shyest fish in the water: mouths the bait for ages and leaves it often.
  { id: "grey_mullet", name: "Grey mullet", min: 11, xp: 10, where: { estuary: 3, sea: 1.5 }, haunts: { cover: 1.6, meeting: 1.5 }, when: ["day"],
    ways: { come: 3.5, nibble: [3, 6.5], grab: 0.03, leaves: 0.25, length: 0.5, width: 0.14, wag: 0.8 } },
  { id: "barbel", name: "Barbel", min: 12, xp: 11, where: { river: 2.5 }, haunts: { fast: 2.4, deep: 1.3 }, when: ["dusk", "night"],
    ways: { come: 2.8, nibble: [1, 2.5], grab: 0.3, leaves: 0.08, length: 0.6, width: 0.13, wag: 0.8 } },
  { id: "cod", name: "Cod", min: 12, xp: 11, where: { sea: 3 }, haunts: { deep: 2, out: 1.5 },
    ways: { come: 2.6, nibble: [1, 2.4], grab: 0.35, leaves: 0.08, length: 0.7, width: 0.18, wag: 0.7 } },
  // Wriggles in like an eel, at night, and clamps on.
  { id: "lamprey", name: "Lampreys", min: 13, xp: 12, where: { estuary: 1.5, river: 1.2 }, haunts: { fast: 1.5, meeting: 1.5 }, when: ["night"],
    ways: { come: 3, nibble: [1.5, 3.5], grab: 0.2, leaves: 0.1, length: 0.6, width: 0.05, wag: 2.8 } },
  { id: "sea_bass", name: "Sea bass", min: 14, xp: 12, where: { sea: 3, estuary: 1.5 }, haunts: { meeting: 2.5, out: 1.3 }, when: ["dawn", "dusk"],
    ways: { come: 2, nibble: [0.6, 1.6], grab: 0.5, leaves: 0.08, length: 0.55, width: 0.17, wag: 0.9 } },
  // Old and wary: a big slow shadow that mouths the bait an age.
  { id: "carp", name: "Carp", min: 15, xp: 13, where: { lake: 1.5, marsh: 1 }, haunts: { slack: 1.5, deep: 1.3 }, when: ["dawn", "night"],
    ways: { come: 4.5, nibble: [3, 6], grab: 0.05, leaves: 0.2, length: 0.7, width: 0.24, wag: 0.5 } },
  { id: "burbot", name: "Burbot", min: 16, xp: 13, where: { lake: 1.2, river: 0.6 }, haunts: { deep: 2.5, cover: 1.3 }, when: ["night"],
    ways: { come: 3.5, nibble: [1.5, 3.5], grab: 0.15, leaves: 0.1, length: 0.55, width: 0.1, wag: 1.8 } },
  { id: "conger", name: "Conger eels", min: 17, xp: 14, where: { sea: 1.5 }, haunts: { cover: 2.5, deep: 1.5 }, when: ["night"],
    ways: { come: 3, nibble: [1.5, 4], grab: 0.25, leaves: 0.08, length: 1.1, width: 0.12, wag: 2.4 } },
  // Lies off, then strikes: a big shadow that nearly always takes it at once.
  { id: "pike", name: "Pike", min: 18, xp: 14, where: { lake: 1.2, marsh: 0.8 }, haunts: { deep: 3, cover: 1.5 }, when: ["dawn", "day"],
    ways: { come: 1.2, nibble: [0.4, 0.9], grab: 0.8, leaves: 0.05, length: 0.85, width: 0.16, wag: 0.5 } },
  { id: "sea_trout", name: "Sea trout", min: 20, xp: 16, where: { estuary: 2, river: 0.5 }, haunts: { meeting: 2.5, slack: 1.2 }, when: ["night"],
    ways: { come: 1.8, nibble: [0.6, 1.6], grab: 0.45, leaves: 0.1, length: 0.6, width: 0.15, wag: 0.9 } },
  { id: "char", name: "Char", min: 22, xp: 16, where: { lake: 0.8 }, haunts: { deep: 3 }, when: ["dawn"],
    ways: { come: 2.2, nibble: [0.8, 2], grab: 0.35, leaves: 0.1, length: 0.4, width: 0.11, wag: 1 } },
  { id: "salmon", name: "Salmon", min: 25, xp: 18, where: { estuary: 2.5, river: 0.4 }, haunts: { meeting: 3, fast: 1.5 }, when: ["dawn", "day"],
    ways: { come: 1.8, nibble: [0.8, 2], grab: 0.4, leaves: 0.1, length: 0.75, width: 0.2, wag: 0.8 } },
  { id: "turbot", name: "Turbot", min: 28, xp: 20, where: { sea: 0.7 }, haunts: { out: 1.8, deep: 1.5 }, when: ["day"],
    ways: { come: 4, nibble: [1.5, 3.5], grab: 0.15, leaves: 0.12, length: 0.6, width: 0.5, wag: 0.3 } },
  // The great armoured fish of the river mouth: comes up slow at first light.
  { id: "sturgeon", name: "Sturgeon", min: 32, xp: 26, where: { estuary: 0.5 }, haunts: { deep: 2, meeting: 2 }, when: ["dawn"],
    ways: { come: 4, nibble: [2, 4], grab: 0.2, leaves: 0.15, length: 1.3, width: 0.22, wag: 0.5 } },
];
/** Does a fish bite at an hour? (No `when`: at any hour.) */
export function bitesAt(f: (typeof FISH)[number], hour: number): boolean {
  return !f.when || f.when.includes(dayPart(hour));
}
/** When a fish bites, as folk say it: "at dawn and dusk", "by night", "at any hour". */
const PART_WORD: Record<DayPart, string> = { dawn: "at dawn", day: "by day", dusk: "at dusk", night: "by night" };
export function whenText(f: (typeof FISH)[number]): string {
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
export function fishIn(spot: FishingSpot, level: number, hour: number): { f: (typeof FISH)[number]; w: number }[] {
  const waters = [...spot.waters];
  if (waters.includes("sea") && (waters.includes("river") || waters.includes("brook")) && !waters.includes("estuary")) waters.push("estuary");
  const out: { f: (typeof FISH)[number]; w: number }[] = [];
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
export function pickFish(level: number, roll: number, spot: FishingSpot, hour: number): (typeof FISH)[number] {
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
  const takes = Object.keys(DISHES[id].needs).some((k) => k === "meat" || k === "fish" || !!ITEMS[`prime_${k}`]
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
/** Trees and fallen wood that can be cut, by prop name, and what better wood each gives. */
export const WOOD: Record<string, { timber: boolean; yew?: boolean }> = Object.fromEntries([
  ...["Silver Birch", "Birch Clump", "Elm", "Field Maple", "Ash", "Beech", "Lime", "Rowan", "Hawthorn", "Alder",
    "Willow", "Aspen", "Crab Apple", "Hazel", "Holly", "Spruce", "Fir", "Larch", "Juniper"].map((n) => [n, { timber: true }]),
  ["Yew", { timber: true, yew: true }],
  ...["Dead Oak", "Dead Pine", "Dead Birch", "Fallen Log", "Mossy Log", "Uprooted Tree", "Birch Log", "Great Log", "Fallen Oak", "Fallen Pine"]
    .map((n) => [n, { timber: false }]),
]);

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

const SAVE_KEY = "odos.hero";
/** Saves (the character and the chests) from another version are discarded, not converted:
 *  bump this when items, slots, or skills change shape. */
export const SAVE_VERSION = 11;

/** What happened, for the game to show (a floating line over the player). */
export interface Note {
  text: string;
  color?: string;
  big?: boolean;
}

/** Said when something that isn't a provision is put in the pouch. */
export const POUCH_ONLY: Note = { text: "Only provisions go in the pouch" };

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

/** A written recipe for each dish and each potion, `recipe_<dish or potion>`: a cook's
 *  receipt for a dish, a brewer's for a potion. Priced at a few of what it makes. */
function recipeItems(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const [id, d] of Object.entries(DISHES)) {
    out[`recipe_${id}`] = {
      name: `Recipe: ${d.name}`, value: Math.max(15, d.value * 3), stacks: true, icon: "recipe", tint: "#d8c49a", recipe: id,
      text: `A cook's receipt, written out fair on a scrap of linen paper. Read it to learn how ${d.name} is made: what goes in the pot.`,
    };
  }
  for (const v of VIRTUE_IDS) {
    out[`recipe_potion_${v}`] = {
      name: `Recipe: ${VIRTUES[v].potion}`, value: 60, stacks: true, icon: "recipe", tint: VIRTUES[v].tint, recipe: `potion_${v}`,
      text: `A brewer's receipt in a crabbed hand, with notes in the margin. Read it to learn how a ${VIRTUES[v].potion} is brewed.`,
    };
  }
  return out;
}

/** Whether an item can go in the hotbar: something to eat or drink. */
export function hotbarItem(id: string): boolean {
  return !!ITEMS[id]?.heal || !!ITEMS[id]?.boon || !!ITEMS[id]?.cures;
}

export class Hero {
  name = "Explorer";
  /** Personal colours on the explorer's sheet (hair, skin, cape, clothes under any gear): a
   *  companion's own looks (party.ts). Not saved: it comes from who they are. */
  base: Look = {};
  /** Purse, in copper. */
  coins = 0;
  /** Coin kept in the bank (bank.ts), in copper: safe, and drawn out at any of its counters. */
  banked = 0;
  /** The bag's squares, then the pouch's (from `pouchFrom` on, provisions only). */
  bag: (Stack | null)[] = new Array(BAG_SIZE + POUCH_SIZE).fill(null);
  /** Where the pouch starts in `bag`; a bag no longer than this (a companion's) has none. */
  pouchFrom = BAG_SIZE;
  worn: Partial<Record<Slot, string>> = {};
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
  /** Potions in force (dishes.ts): each virtue's strength and seconds left. */
  boons: Partial<Record<Virtue, Boon>> = {};
  /** Food eaten and still mending: HP a second, and seconds left. */
  meals: { rate: number; left: number }[] = [];
  /** The last good meal eaten, while its good lasts (dishes.ts, FedDef): the dish, seconds left. */
  fed: { id: string; left: number } | null = null;
  /** Bait on the hook (an item's `bait`): fishing raised by `level` for `left` seconds. */
  bait: { id: string; level: number; left: number } | null = null;
  /** The arrows chosen for the bow (an item with `ammo`), loosed first while any are carried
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
    for (const id of Object.values(this.worn)) n += (id && ITEMS[id]?.[key]) || 0;
    return n;
  }

  /** Everything worn, every spell in force, and the good meal eaten add up to one charm (gear.ts). */
  get charm(): Charm {
    const fed = this.fedDef;
    const key = `${JSON.stringify(this.worn)}|${this.blessings.map((b) => b.spell).join()}|${fed ? this.fed!.id : ""}`;
    if (key !== this.charmKey) {
      this.charmKey = key;
      const meal: Charm | undefined = fed && (({ secs: _, ...c }) => c)(fed);
      this.charmSum = sumCharms([...Object.values(this.worn).map((id) => ITEMS[id ?? ""]?.charm), ...this.blessings.map((b) => b.charm), meal]);
    }
    return this.charmSum;
  }

  /** The magic of the weapon in hand, if it has any. */
  get edge(): Edge | undefined {
    return ITEMS[this.worn.main ?? ""]?.edge;
  }

  /** A spell in force: its charm for its seconds (cast again, it starts afresh). */
  bless(spell: SpellId, charm: Charm, seconds: number): void {
    this.blessings = this.blessings.filter((b) => b.spell !== spell);
    this.blessings.push({ spell, charm, left: seconds });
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
    const weapon = this.worn.main ? 0 : FIST_ATTACK;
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
    const k = rideScale(this.skill("riding"));
    return { walk: RIDE_SPEED.walk * k, run: RIDE_SPEED.run * k };
  }

  /** A shield is worn in the off hand. */
  get shielded(): boolean {
    return ITEMS[this.worn.off ?? ""]?.icon === "shield";
  }

  /** Chance a blow taken is caught on the shield (none without one). */
  get blockChance(): number {
    return this.shielded ? Math.min(0.75, blockChance(this.skill("shield")) + (this.charm.block ?? 0)) : 0;
  }

  /** Carries (or holds) a tool for a trade: a dagger does as a knife, any axe as an axe. A rod
   *  counts only in the hand. */
  hasTool(tool: Tool): boolean {
    const ids = tool === "rod" ? [this.worn.main] : [...this.bag.map((s) => s?.id), ...Object.values(this.worn)];
    return ids.some((id) => {
      const d = ITEMS[id ?? ""];
      return !!d && (d.tool === tool || (tool === "knife" && d.weapon === "dagger") || (tool === "axe" && d.weapon === "axe"));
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
    return this.sum("defense") + this.boonPower("warding") + (this.charm.defense ?? 0);
  }

  get maxHp(): number {
    return BASE_HP + (this.level - 1) * HP_PER_LEVEL + toughnessHp(this.skill("toughness")) + this.sum("maxHp");
  }

  /** A swing's damage, before a critical hit: three quarters to five quarters of attack. */
  get damage(): [number, number] {
    const a = this.attack * weaponDamage(this.skill(this.weaponSkill)) * (1 + this.boonPower("strength") + (this.charm.damage ?? 0));
    return [Math.max(1, Math.round(a * 0.75)), Math.max(1, Math.round(a * 1.25))];
  }

  /** What the weapon in hand's blows may leave in the wound (ItemDef.inflicts). */
  get weaponInflicts(): Inflict | undefined {
    return ITEMS[this.worn.main ?? ""]?.inflicts;
  }

  /** Chance that a blow is a critical hit (more damage). */
  get critChance(): number {
    return BASE_CRIT + (ITEMS[this.worn.main ?? ""]?.crit ?? 0) + (this.charm.crit ?? 0);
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

  /** Eats something that mends `hp` over `secs` seconds. */
  eat(hp: number, secs = MEAL_SECS): void {
    this.meals.push({ rate: hp / secs, left: secs });
  }

  /** Time passes for meals mending; finished ones go. */
  tickMeals(dt: number): void {
    for (const m of this.meals) m.left -= dt;
    this.meals = this.meals.filter((m) => m.left > 0);
  }

  // ------------------------------------------------------------- boons

  /** A virtue's power while a potion of it is in force (dishes.ts), else 0. */
  boonPower(v: Virtue): number {
    const b = this.boons[v];
    return b && b.left > 0 ? VIRTUES[v].power[b.tier] : 0;
  }

  /** HP a second from a potion of vigour. */
  get boonRegen(): number {
    const p = this.boonPower("vigour");
    return (p ? Math.round(p / 15) : 0) + (this.charm.hpRegen ?? 0);
  }

  /** How much less far creatures notice the wearer (1: as usual). */
  get veil(): number {
    return (1 - this.boonPower("shadow")) * (1 - (this.charm.veil ?? 0));
  }

  /** Walking and running speed, as a share of usual. */
  get swiftness(): number {
    return Math.max(0.5, 1 + this.boonPower("swiftness") + (this.charm.speed ?? 0));
  }

  /** Drinks a draught: its boon is in force for its seconds, at its strength (a weaker one
   *  does not cut short a stronger one still running). Mind restores ME now. */
  drink(boon: ItemBoon): Note {
    const v = VIRTUES[boon.virtue];
    const was = this.boons[boon.virtue];
    if (!was || was.left <= 0 || was.tier <= boon.tier) this.boons[boon.virtue] = { tier: boon.tier, left: v.secs[boon.tier] };
    if (boon.virtue === "mind") this.me = Math.min(this.maxMe, this.me + v.power[boon.tier]);
    return { text: v.short, color: v.tint, big: true };
  }

  /** Time passes for the boons in force; spent ones go. */
  tickBoons(dt: number): void {
    for (const v of VIRTUE_IDS) {
      const b = this.boons[v];
      if (b && (b.left -= dt) <= 0) delete this.boons[v];
    }
    if (this.fed && (this.fed.left -= dt) <= 0) this.fed = null;
    if (this.bait && (this.bait.left -= dt) <= 0) this.bait = null;
  }

  /** The explorer's colours for the gear worn: worn items' looks, and bare slots' (a shirt,
   *  bare legs and feet). Materials not listed stay as drawn. */
  look(): Look {
    const look: Look = { ...this.base };
    delete look.cape;  // the cape is a layer of its own (layers)
    for (const slot of Object.keys(SLOT_MATERIAL) as Slot[]) {
      const id = this.worn[slot];
      if (id && ITEMS[id]?.layer) continue;
      // Bare legs and feet are the wearer's own skin.
      const bare = slot !== "body" && this.base.skin ? { [SLOT_MATERIAL[slot]![0]]: this.base.skin } : BARE[slot];
      Object.assign(look, id ? ITEMS[id]?.look : bare);
    }
    return look;
  }

  /** The gear layers worn, in drawing order, each with its recolour if any. */
  layers(): { layer: string; look?: Look }[] {
    const worn: { layer: string; look?: Look }[] = [];
    // The red shoulder cape is the explorer's own, worn over clothes but not over armour (a
    // body item with a layer); a ring's gem colour shows in its clasp too.
    if (!ITEMS[this.worn.body ?? ""]?.layer) {
      const ring = ITEMS[this.worn.ring ?? this.worn.ring2 ?? ""]?.look;
      const cape = this.base.cape ? { cape: this.base.cape, ...ring } : ring;
      worn.push({ layer: CAPE_LAYER, look: cape });
    }
    for (const slot of LAYER_ORDER) {
      const def = ITEMS[this.worn[slot] ?? ""];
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
    s.xp -= skillNeed(s.level);
    s.level++;
    return { text: `${SKILLS[id].name} ${s.level}`, color: "#62d0c4" };
  }

  // ------------------------------------------------------------ magic

  /** The magic of the item in the main hand, if it is charged. */
  get charged(): Charged | undefined {
    return ITEMS[this.worn.main ?? ""]?.charged;
  }

  /** Whole charges a charged item has left. */
  chargesLeft(id: string): number {
    const c = ITEMS[id]?.charged;
    return c ? Math.floor(this.charges[id]?.left ?? c.charges) : 0;
  }

  /** Shoots with what is in hand: a bow, or a charged item with a charge left. */
  get shoots(): boolean {
    return !!WEAPONS[this.weapon].shot || (!!this.charged && this.chargesLeft(this.worn.main!) > 0);
  }

  /** Spends a charge of the item in hand. Returns false if it had none. */
  useCharge(): boolean {
    const id = this.worn.main;
    const c = this.charged;
    if (!id || !c || this.chargesLeft(id) < 1) return false;
    this.charges[id] = { left: (this.charges[id]?.left ?? c.charges) - 1, idle: 0 };
    return true;
  }

  /** Charged items regain charges once left unused a while. */
  tickCharges(dt: number): void {
    for (const [id, st] of Object.entries(this.charges)) {
      const c = ITEMS[id]?.charged;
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
    const notes: Note[] = [];
    for (const [school, amount] of [[def.major, def.cost], [def.minor, def.cost * MINOR_SHARE]] as [School | undefined, number][]) {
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
    const mind = this.boonPower("mind") ? 2 : 1;
    this.me = Math.min(this.maxMe, this.me + meRegen(this.maxMe, inCombat) * mind * (1 + (this.charm.meRegen ?? 0)) * dt);
  }

  // ----------------------------------------------------------- arrows

  /** The arrows a bow would loose next: the chosen kind while any are carried, then plain
   *  arrows, then any others carried. Null with none. */
  nockable(): string | null {
    if (this.quiver && ITEMS[this.quiver]?.ammo && this.count(this.quiver)) return this.quiver;
    if (this.count("arrows")) return "arrows";
    return this.bag.find((st) => st && ITEMS[st.id]?.ammo)?.id ?? null;
  }

  /** Takes an arrow from the bag to loose it; its id, or null with none carried. */
  nock(): string | null {
    const id = this.nockable();
    if (!id) return null;
    const i = this.bag.findIndex((st) => st?.id === id);
    if (--this.bag[i]!.qty <= 0) this.bag[i] = null;
    return id;
  }

  /** Chooses which arrows the bow looses first. */
  chooseArrows(id: string): Note {
    this.quiver = id;
    return { text: `Shooting ${ITEMS[id].name.toLowerCase()}`, color: ITEMS[id].tint };
  }

  // -------------------------------------------------------------- bag

  /** How many squares the bag should have (before the pouch): BAG_SIZE, and more for each bag
   *  or chest carried in it (`holds`), up to BAG_EXTRA_MAX more. A companion's bag is as it is. */
  get bagSize(): number {
    if (!this.hasPouch) return this.pouchFrom;
    let extra = 0;
    for (let i = 0; i < this.pouchFrom; i++) extra += ITEMS[this.bag[i]?.id ?? ""]?.holds ?? 0;
    return BAG_SIZE + Math.min(BAG_EXTRA_MAX, extra);
  }

  /** Grows or shrinks the bag to bagSize after a bag or chest came into it or left it: new
   *  squares before the pouch, or empty ones taken away (from the end first). It never takes
   *  a square with something in it (cannotLose keeps that from being needed). */
  refit(): void {
    if (!this.hasPouch) return;
    const want = this.bagSize;
    if (want > this.pouchFrom) {
      this.bag.splice(this.pouchFrom, 0, ...new Array<Stack | null>(want - this.pouchFrom).fill(null));
      this.pouchFrom = want;
    }
    for (let i = this.pouchFrom - 1; i >= 0 && this.pouchFrom > want; i--) {
      if (this.bag[i]) continue;
      this.bag.splice(i, 1);
      this.pouchFrom--;
    }
  }

  /** Why n of an item can't leave the bag, or null if they can: a bag or chest can't go while
   *  the squares it gives are full. */
  cannotLose(id: string, n = 1): Note | null {
    const def = ITEMS[id];
    if (!def?.holds || !this.hasPouch) return null;
    let used = 0;
    let extra = 0;
    let inBag = 0;
    for (let i = 0; i < this.pouchFrom; i++) {
      const st = this.bag[i];
      if (!st) continue;
      used++;
      extra += ITEMS[st.id]?.holds ?? 0;
      if (st.id === id) inBag++;
    }
    const k = Math.min(n, inBag);
    const size = BAG_SIZE + Math.min(BAG_EXTRA_MAX, extra - k * def.holds);
    const over = used - k - size;
    if (over <= 0) return null;
    return { text: `Empty ${over} more square${over === 1 ? "" : "s"} of your bag first: the ${def.name.toLowerCase()} holds them` };
  }

  /** Whether a bag square can hold an item: any bag square, and pouch squares provisions. */
  fits(index: number, id: string): boolean {
    return index < this.pouchFrom || pouchItem(id);
  }

  /** Has a pouch (a companion's short bag has none). */
  get hasPouch(): boolean {
    return this.bag.length > this.pouchFrom;
  }

  /** Keeps the pouch from filling: at least POUCH_SIZE squares, and always an empty row at its
   *  end (trailing empty rows beyond that are trimmed). Squares before the end keep their place. */
  tidyPouch(): void {
    if (!this.hasPouch) return;
    let last = this.bag.length - 1;
    while (last >= this.pouchFrom && !this.bag[last]) last--;
    const used = last + 1 - this.pouchFrom;
    const want = Math.max(POUCH_SIZE, (Math.floor(used / POUCH_ROW) + 1) * POUCH_ROW);
    const len = this.pouchFrom + want;
    if (this.bag.length < len) while (this.bag.length < len) this.bag.push(null);
    else this.bag.length = len;
  }

  /** The empty squares an item may go in, in the order filled: provisions the pouch first. */
  private freeFor(id: string): number[] {
    const out: number[] = [];
    const end = Math.min(this.pouchFrom, this.bag.length);
    if (pouchItem(id)) for (let i = end; i < this.bag.length; i++) if (!this.bag[i]) out.push(i);
    for (let i = 0; i < end; i++) if (!this.bag[i]) out.push(i);
    return out;
  }

  /** How many more of an item the bag (and pouch) has room for. */
  room(id: string): number {
    if (this.hasPouch && pouchItem(id)) return Infinity;
    const free = this.freeFor(id).length;
    if (ITEMS[id]?.stacks) return free || this.count(id) ? Infinity : 0;
    return free;
  }

  /** Puts items in the bag, stacking where they stack (provisions into the pouch first).
   *  Returns how many fitted. */
  add(id: string, qty = 1): number {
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
    // The pouch grows as it fills, so provisions always fit.
    const grows = this.hasPouch && pouchItem(id);
    while (left > 0) {
      const i = this.freeFor(id)[0];
      if (i === undefined) break;
      const n = def.stacks ? left : 1;
      this.bag[i] = { id, qty: n };
      left -= n;
      if (grows) this.tidyPouch();
      if (def.holds) this.refit();
    }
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
      const free = this.bag.findIndex((s, i) => i < this.pouchFrom && (!s || (items === this.bag && i === index)));
      if (free < 0) return { text: "No room in the bag for the shield" };
      const shield = this.worn.off;
      delete this.worn.off;
      const old = this.worn.main;
      this.worn.main = stack.id;
      items[index] = old ? { id: old, qty: 1 } : null;
      this.add(shield);
      return { text: `${ITEMS[shield].name} into the bag: the ${def.name.toLowerCase()} needs both hands` };
    }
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

  /** How many of an item are in the bag. */
  count(id: string): number {
    return this.bag.reduce((n, s) => n + (s?.id === id ? s.qty : 0), 0);
  }

  /** The kind of weapon in hand ("fist" with none). */
  get weapon(): WeaponKind {
    return ITEMS[this.worn.main ?? ""]?.weapon ?? "fist";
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
    if (!this.fits(index, id)) return this.unequip(slot);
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
    if (!stack || !(def?.heal || def?.boon || def?.cures || def?.bait)) return { hp, note: null, used: false, cured: [] };
    if (def.bait) {
      if (!this.knows("fishing")) return { hp, note: { text: "You don't know how to fish" }, used: false, cured: [] };
      if (--stack.qty <= 0) this.bag[index] = null;
      this.bait = { id: stack.id, level: def.bait.level, left: def.bait.secs };
      return { hp, note: { text: `Baited: Fishing +${def.bait.level}`, color: "#9fc8d8", big: true }, used: true, cured: [] };
    }
    // A cure is used for what it cures, whatever the HP.
    const cured = (def.cures ?? []).filter((a) => ailing.includes(a));
    if (def.cures && !cured.length && !def.boon) {
      return { hp, note: { text: `You are not ${def.cures.map((a) => AILMENTS[a].name.toLowerCase()).join(" or ")}` }, used: false, cured };
    }
    // A potion is drunk for its boon, whatever the HP, and a good dish eaten for its good;
    // other food only when hurt.
    if (!def.boon && !def.fed && !cured.length && hp >= this.maxHp) return { hp, note: { text: "Already at full health" }, used: false, cured };
    if (--stack.qty <= 0) this.bag[index] = null;
    if (cured.length) {
      const healed = Math.min(this.maxHp, hp + (def.heal ?? 0));
      const text = cured.map((a) => `No longer ${AILMENTS[a].name.toLowerCase()}`).join(", ");
      return { hp: healed, note: { text, color: AILMENTS[cured[0]].tint }, used: true, cured };
    }
    if (!def.boon && !def.instant) {
      if (hp < this.maxHp) this.eat(def.heal ?? 0, def.mends);
      if (def.fed) {
        this.fed = { id: stack.id, left: def.fed.secs };
        return { hp, note: { text: `${def.name}, ${Math.round(def.fed.secs / 60)} min: ${charmLines(def.fed, SKILLS).join(", ")}`, color: "#e0c070" }, used: true, cured };
      }
      return { hp, note: { text: `+${healText(def)}`, color: "#7fdc6a" }, used: true, cured };
    }
    const healed = Math.min(this.maxHp, hp + (def.heal ?? 0));
    if (def.boon) {
      const note = this.drink(def.boon);
      if (healed > hp) note.text += ` +${Math.round(healed - hp)} HP`;
      return { hp: healed, note, used: true, cured };
    }
    return { hp: healed, note: { text: `+${Math.round(healed - hp)} HP`, color: "#7fdc6a" }, used: true, cured };
  }

  /** Throws away a bag square. */
  drop(index: number): void {
    this.bag[index] = null;
    this.refit();
  }

  /** Swaps two bag squares (drag and drop), merging like stacks. Only provisions go into
   *  the pouch's squares. */
  move(from: number, to: number): Note | null {
    if (from === to) return null;
    const a = this.bag[from];
    const b = this.bag[to];
    if (a && b && a.id === b.id && ITEMS[a.id]?.stacks) {
      b.qty += a.qty;
      this.bag[from] = null;
      return null;
    }
    if ((a && !this.fits(to, a.id)) || (b && !this.fits(from, b.id))) return POUCH_ONLY;
    this.bag[from] = b;
    this.bag[to] = a;
    return null;
  }

  // ----------------------------------------------------------- saving

  toJSON() {
    return {
      version: SAVE_VERSION, name: this.name, coins: this.coins, banked: this.banked as number | undefined, bag: this.bag, worn: this.worn,
      pouchFrom: this.pouchFrom as number | undefined, quiver: this.quiver as string | null | undefined,
      skills: this.skills, level: this.level, xp: this.xp, kills: this.kills,
      hotbar: this.hotbar as (HotbarEntry | null)[] | undefined,
      spells: this.spells as SpellId[] | undefined, me: this.me as number | undefined,
      maxMe: this.ownMe as number | undefined, meXp: this.meXp as number | undefined,
      schools: this.schools as Partial<Record<School, { level: number; xp: number }>> | undefined,
      charges: this.charges as Record<string, { left: number; idle: number }> | undefined,
      boons: this.boons as Partial<Record<Virtue, Boon>> | undefined,
      meals: this.meals as { rate: number; left: number }[] | undefined,
      fed: this.fed as { id: string; left: number } | null | undefined,
      bait: this.bait as { id: string; level: number; left: number } | null | undefined,
    };
  }

  save(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this));
    } catch {
      // Not saved (private window or blocked storage); play goes on.
    }
  }

  /** The saved character, or a fresh one when there is no save of this version. */
  static load(): Hero {
    try {
      return Hero.from(JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null")) ?? Hero.fresh();
    } catch {
      return Hero.fresh();  // unreadable or blocked: start afresh
    }
  }

  /** A character from its toJSON(), or null if it is from another version. */
  static from(s: HeroData | null): Hero | null {
    if (s?.version !== SAVE_VERSION) return null;
    const h = new Hero();
    Object.assign(h, { name: s.name, coins: s.coins, banked: s.banked ?? 0, bag: s.bag, worn: Hero.wornFrom(s.worn), level: s.level, xp: s.xp, kills: s.kills });
    // A player's bag gets its pouch (a companion's short one has none). Saves from before the
    // pouch move their provisions into it, freeing the bag.
    if (s.bag.length >= BAG_SIZE) {
      // Where the pouch starts: after the squares bags and chests carried add.
      h.pouchFrom = Math.min(s.bag.length, Math.max(BAG_SIZE, s.pouchFrom ?? BAG_SIZE));
      const old = s.bag.length <= BAG_SIZE;
      h.bag = Array.from({ length: Math.max(h.pouchFrom + POUCH_SIZE, s.bag.length) }, (_, i) => s.bag[i] ?? null);
      for (let i = 0; old && i < BAG_SIZE; i++) {
        const st = h.bag[i];
        const free = h.bag.indexOf(null, h.pouchFrom);
        if (st && pouchItem(st.id) && free >= 0) [h.bag[free], h.bag[i]] = [st, null];
        h.tidyPouch();
      }
      h.tidyPouch();
    }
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
    h.boons = s.boons ?? {};
    h.meals = s.meals ?? [];
    h.fed = s.fed && ITEMS[s.fed.id]?.fed ? s.fed : null;
    h.bait = s.bait && ITEMS[s.bait.id]?.bait ? s.bait : null;
    h.quiver = s.quiver && ITEMS[s.quiver]?.ammo ? s.quiver : null;
    h.refit();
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

/** Squares in a chest. */
export const CHEST_SIZE = 30;

/**
 * What a chest holds the first time it is opened, by its place id in the map (a placed chest,
 * asset prp_020, with an id). Chests without an entry start empty.
 */
export const CHEST_CONTENTS: Record<string, [id: string, qty?: number][]> = {
  // The old camp in the cave under the Greyfells, where Tom (Maud's son) left his father's
  // horn when the spiders ran him off: the quest "horn", for Annot in the Arms.
  cave_camp: [["silver_rimmed_horn"], ["dried_meat", 2], ["jug_of_ale"]],
};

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

const CHESTS_KEY = "odos.chests";

/** Every chest's contents, by "<map id>/<place id>", saved in localStorage. */
/** Things set down on a map (game.ts, Game.piles): a stack, where it lies, and the clock it
 *  was put there. Saved in the map's own coordinates; the game has them in world metres. */
export interface Pile {
  id: string;
  qty: number;
  /** World metres. */
  pos: { x: number; y: number };
  at?: number;
}

/** A chest the player has moved (in their own cottage): where it stands now (world metres),
 *  and its turn. */
export interface Moved {
  x: number;
  y: number;
  yaw: number;
}

/** What is kept on the maps: each chest's contents, the piles set down on each map, and the
 *  chests moved. Saved apart from the character. */
export class Chests {
  private all: Record<string, (Stack | null)[]> = {};
  /** Piles on the ground, by map. */
  private piles: Record<string, Pile[]> = {};
  /** Chests moved, by "<map>/<place id>". */
  private moved: Record<string, Moved> = {};

  static load(): Chests {
    try {
      return Chests.from(JSON.parse(localStorage.getItem(CHESTS_KEY) ?? "null"));
    } catch {
      return new Chests();  // unreadable or blocked: chests start as defined
    }
  }

  /** Chests from their toJSON(); ones from another version start as defined. */
  static from(saved: ReturnType<Chests["toJSON"]> | null): Chests {
    const c = new Chests();
    if (saved?.version === SAVE_VERSION) {
      c.all = saved.chests;
      c.piles = saved.piles ?? {};
      c.moved = saved.moved ?? {};
    }
    return c;
  }

  toJSON() {
    return {
      version: SAVE_VERSION, chests: this.all,
      piles: this.piles as Record<string, Pile[]> | undefined, moved: this.moved as Record<string, Moved> | undefined,
    };
  }

  /** The piles lying on a map, world metres (the list itself: the game adds to it and takes
   *  from it). */
  pilesOn(map: string): Pile[] {
    return (this.piles[map] ??= []);
  }

  /** Forgets piles older than `before` (the clock) on a map: someone came by and took them. */
  forgetPiles(map: string, before: number): void {
    const l = this.piles[map];
    if (l) this.piles[map] = l.filter((p) => (p.at ?? before) >= before);
  }

  /** Where a moved chest stands now, if it was moved. */
  movedTo(map: string, place: string): Moved | undefined {
    return this.moved[`${map}/${place}`];
  }

  move(map: string, place: string, to: Moved): void {
    this.moved[`${map}/${place}`] = to;
  }

  /** A chest's squares, filled from CHEST_CONTENTS the first time. */
  get(map: string, place: string): (Stack | null)[] {
    const key = `${map}/${place}`;
    let items = this.all[key];
    if (!items) {
      items = new Array(CHEST_SIZE).fill(null);
      (CHEST_CONTENTS[place] ?? []).forEach(([id, qty], i) => {
        if (ITEMS[id] && i < CHEST_SIZE) items![i] = { id, qty: qty ?? 1 };
      });
      this.all[key] = items;
    }
    return items;
  }

  save(): void {
    try {
      localStorage.setItem(CHESTS_KEY, JSON.stringify(this));
    } catch {
      // Not saved; the chest keeps its contents this session.
    }
  }
}
