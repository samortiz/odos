// What cooking and brewing make (recipes.ts has the rules): the eight virtues a potion can
// hold, what each does while it lasts (a boon on the Hero, rpg.ts), and the items made: a
// potion of each virtue at three strengths, and the dishes of the kitchen.
//
// Pure data, so rpg.ts can merge the items into ITEMS without a cycle.

import type { Charm } from "./gear";
import type { ItemDef, SkillId } from "./rpg";

export type Virtue = "fire" | "frost" | "vigour" | "mind" | "strength" | "swiftness" | "warding" | "shadow";
export const VIRTUE_IDS: Virtue[] = ["fire", "frost", "vigour", "mind", "strength", "swiftness", "warding", "shadow"];

/** A potion's strength: thin, plain, strong. */
export type Tier = 1 | 2 | 3;
export const TIERS: Tier[] = [1, 2, 3];
const TIER_WORD: Record<Tier, string> = { 1: "Thin ", 2: "", 3: "Strong " };

export interface VirtueDef {
  /** The virtue itself ("Fire"). */
  name: string;
  /** What its potion is called ("Potion of Embers"). */
  potion: string;
  /** A short word for the HUD ("Embers"). */
  short: string;
  tint: string;
  /** What a potion of it does, by strength: the amount (per virtue: see `does`) and seconds. */
  power: Record<Tier, number>;
  secs: Record<Tier, number>;
  /** What it does, in words, at a strength. */
  does: (power: number, secs: number) => string;
  /** The potion's look and taste. */
  text: string;
  /** Worth of the plain potion, copper. */
  value: number;
}

export const VIRTUES: Record<Virtue, VirtueDef> = {
  fire: {
    name: "Fire", potion: "Potion of Embers", short: "Embers", tint: "#ff8a3c",
    power: { 1: 3, 2: 5, 3: 8 }, secs: { 1: 60, 2: 90, 3: 150 },
    does: (p, s) => `Your blows and arrows burn: +${p} damage each, for ${s}s`,
    text: "Orange and faintly smoking, and it burns all the way down. For a while after, your hands are hot as coals.",
    value: 40,
  },
  frost: {
    name: "Frost", potion: "Potion of Rime", short: "Rime", tint: "#8ad0f0",
    power: { 1: 0.5, 2: 0.8, 3: 1.2 }, secs: { 1: 60, 2: 90, 3: 150 },
    does: (p, s) => `A third of your blows freeze a foe to the spot for ${p}s, for ${s}s`,
    text: "Pale blue, and so cold the flask frosts over. Your breath smokes after it.",
    value: 40,
  },
  vigour: {
    name: "Vigour", potion: "Potion of Vigour", short: "Vigour", tint: "#7fdc6a",
    power: { 1: 25, 2: 45, 3: 70 }, secs: { 1: 20, 2: 30, 3: 40 },
    does: (p, s) => `Restores ${p} HP at once, then ${Math.round(p / 15)} HP a second for ${s}s`,
    text: "Green and grassy, like a summer meadow in a cup. It knits flesh while you feel it working.",
    value: 35,
  },
  mind: {
    name: "Mind", potion: "Potion of Clear Mind", short: "Mind", tint: "#b98aff",
    power: { 1: 15, 2: 30, 3: 50 }, secs: { 1: 30, 2: 60, 3: 90 },
    does: (p, s) => `Restores ${p} ME at once, and ME comes back twice as fast for ${s}s`,
    text: "Violet, with a shimmer like oil on water. The world goes very sharp and very quiet.",
    value: 45,
  },
  strength: {
    name: "Strength", potion: "Potion of the Ox", short: "Ox", tint: "#c8743a",
    power: { 1: 0.15, 2: 0.25, 3: 0.4 }, secs: { 1: 90, 2: 120, 3: 180 },
    does: (p, s) => `Your blows hit ${Math.round(p * 100)}% harder, for ${s}s`,
    text: "Brown, thick and earthy, like stout brewed in a ditch. Your arms feel like a smith's.",
    value: 40,
  },
  swiftness: {
    name: "Swiftness", potion: "Potion of the Hare", short: "Hare", tint: "#f0e070",
    power: { 1: 0.12, 2: 0.2, 3: 0.3 }, secs: { 1: 60, 2: 90, 3: 150 },
    does: (p, s) => `You move ${Math.round(p * 100)}% faster, for ${s}s`,
    text: "Thin and yellow and fizzing. Your feet itch to be off.",
    value: 35,
  },
  warding: {
    name: "Warding", potion: "Potion of Oak-Skin", short: "Oak-Skin", tint: "#a0a060",
    power: { 1: 4, 2: 7, 3: 11 }, secs: { 1: 90, 2: 120, 3: 180 },
    does: (p, s) => `+${p} defence, for ${s}s`,
    text: "Tastes of tannin and old wood. Your skin stiffens and dulls, like bark.",
    value: 40,
  },
  shadow: {
    name: "Shadow", potion: "Potion of Shadows", short: "Shadow", tint: "#7a6a9a",
    power: { 1: 0.25, 2: 0.35, 3: 0.5 }, secs: { 1: 60, 2: 90, 3: 150 },
    does: (p, s) => `Creatures notice you from ${Math.round(p * 100)}% less far, for ${s}s`,
    text: "Black as ink and tasting of nothing at all. Your edges blur a little, in the corner of the eye.",
    value: 45,
  },
};

/** A potion's item id. */
export const potionId = (v: Virtue, t: Tier) => `potion_${v}_${t}`;

/** What drinking an item does beyond healing: a boon of a virtue at a strength. */
export interface ItemBoon {
  virtue: Virtue;
  tier: Tier;
}

/** A boon in force on someone: its strength and seconds left. */
export interface Boon {
  tier: Tier;
  left: number;
}

/** The potions, every virtue at every strength. A vigour potion heals as well (`heal`). */
function potions(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const v of VIRTUE_IDS) {
    const d = VIRTUES[v];
    for (const t of TIERS) {
      out[potionId(v, t)] = {
        name: `${TIER_WORD[t]}${d.potion}`, stacks: true, icon: "potion", tint: d.tint,
        value: Math.round(d.value * [0.6, 1, 1.8][t - 1]), boon: { virtue: v, tier: t },
        ...(v === "vigour" ? { heal: d.power[t] } : {}),
        text: d.text,
      };
    }
  }
  return out;
}

// ------------------------------------------------------------------ dishes

/** What a cooking ingredient counts as in the kitchen. */
export type Fare = "meat" | "fish" | "root" | "green" | "fruit" | "nut" | "grain" | "fungus" | "sweet" | "bread" | "cheese";
export const FARES: Fare[] = ["meat", "fish", "root", "green", "fruit", "nut", "grain", "fungus", "sweet", "bread", "cheese"];

/** Small kinds a dish may ask for, narrower than a fare: any of these items. */
export const DISH_GROUPS: Record<string, { name: string; items: string[] }> = {
  eels: { name: "eel", items: ["eel", "smoked_eel"] },
  shellfish: { name: "shellfish", items: ["mussels", "periwinkles", "clams"] },
  small_fry: { name: "small fry", items: ["minnow", "bleak", "stone_loach", "sprat", "smelt"] },
  sea_greens: { name: "sea green", items: ["samphire", "sea_kale", "sea_beet"] },
};

/** What a good meal does for a while after (Hero.fed): a charm (gear.ts) for its seconds, as
 *  worn gear and spells give. One meal's at a time: the last one eaten. */
export type FedDef = Charm & { secs: number };

/** How long a meal's good lasts, seconds, by what it is (`secs` on a dish overrides): a drink or
 *  a sweet a short while, an ordinary dish ten minutes, a hearty one (a pie, stew or broth that
 *  makes two, or anything healing 75 or more) a quarter hour. */
export const MEAL_GOOD = 600;
export const MEAL_SHORT = 300;
export const MEAL_LONG = 900;
/** A dish made with a prime cut or a big fish: its good is this much stronger. */
export const PRIME_FED = 1.5;

export interface DishDef {
  name: string;
  /** What the pot must hold, at least, each counted once: a fare ("meat"), a group of
   *  DISH_GROUPS ("eels"), or an item by its id ("venison"; its prime grade counts too). */
  needs: Record<string, number>;
  /** Fewest ingredients in all (the rest anything, or within `only`). */
  least?: number;
  /** Only things of these fares may go in. */
  only?: Fare[];
  heal: number;
  /** Seconds it takes to mend its `heal` (a good dish heals more, and longer, than raw food). */
  mends: number;
  /** How many it makes. */
  makes: number;
  value: number;
  icon: ItemDef["icon"];
  tint: string;
  text: string;
  /** What it does for a while after eating it (every dish but a good has one), for `secs`. */
  fed?: Charm;
  secs: number;
  /** It makes a good that is also bought (rpg.ts ITEMS, under the same id: bread), not a dish
   *  of its own: no dish item is made for it, and it still goes in a pot. */
  good?: true;
}

type Opts = Partial<Pick<DishDef, "least" | "only" | "mends" | "makes" | "value" | "good" | "secs">>;

const SHORT_ICONS = new Set<ItemDef["icon"]>(["jar", "flask", "mug"]);

/** A dish: what it needs, what it heals, its look, its good, its words. Mending time and worth
 *  follow from the healing unless given. */
function dish(name: string, needs: Record<string, number>, heal: number, icon: ItemDef["icon"], tint: string, fed: Charm | undefined, text: string, o: Opts = {}): DishDef {
  return {
    name, needs, heal, icon, tint, fed, text,
    mends: o.mends ?? Math.max(20, Math.min(60, Math.round(heal * 0.6 + 10))),
    makes: o.makes ?? 1,
    value: o.value ?? Math.max(4, Math.round(heal * 0.3)),
    secs: o.secs ?? (SHORT_ICONS.has(icon) || heal <= 22 ? MEAL_SHORT : (o.makes ?? 1) > 1 || heal >= 75 ? MEAL_LONG : MEAL_GOOD),
    ...(o.least ? { least: o.least } : {}), ...(o.only ? { only: o.only } : {}), ...(o.good ? { good: true as const } : {}),
  };
}

const sk = (skills: Partial<Record<SkillId, number>>, more: Charm = {}): Charm => ({ skills, ...more });

/** The dishes, in the order a pot is matched against them: the first that fits is made. Those
 *  that name a thing come first, then those of fare alone. */
export const DISHES: Record<string, DishDef> = {
  // ---------------------------------------------------------- meat, by the beast
  jugged_hare: dish("Jugged Hare", { jointed_hare: 1, juniper_berries: 1, root: 1 }, 85, "pot", "#6a2e2a", sk({ stealth: 5, skinning: 5 }),
    "Hare stewed slow in a sealed jug with juniper and roots, until it falls from the bone.", { makes: 2 }),
  seed_crusted_hare: dish("Seed-Crusted Hare", { jointed_hare: 1, cow_parsley_seed: 1 }, 60, "roast", "#9a5a3a", { dodge: 0.08 },
    "Hare joints rolled in crushed cow parsley seed and roasted. It tastes faintly of aniseed."),
  thyme_roast_fowl: dish("Thyme-Roast Fowl", { dressed_fowl: 1, wild_thyme: 1 }, 55, "fowl", "#d8a870", sk({ sword: 5 }),
    "A bird roasted with a fistful of wild thyme in its belly. The skin crackles."),
  fowl_with_chanterelles: dish("Fowl with Chanterelles", { dressed_fowl: 1, chanterelles: 1 }, 60, "skillet", "#e0a040", sk({ sword: 3 }, { meRegen: 0.3 }),
    "Fowl fried with golden chanterelles. It smells of apricots and woodsmoke."),
  fowl_broth: dish("Fowl Broth", { dressed_fowl: 1, ramsons_bulb: 1, grain: 1 }, 60, "bowl", "#d8c080", { ward: { fever: 0.6 }, hpRegen: 0.5 },
    "A bird boiled down with wild garlic and a handful of grain. What a goodwife gives the sick.", { makes: 2 }),
  pheasant_with_bread_sauce: dish("Roast Pheasant with Bread Sauce", { pheasant: 1, bread: 1 }, 70, "fowl", "#c08050", sk({ bow: 5, riding: 5 }),
    "A whole pheasant roasted, with bread crumbled into its drippings for a sauce. Lord's fare."),
  pheasant_with_haws: dish("Pheasant with Haws", { pheasant: 1, haws: 1 }, 65, "roast", "#a04838", sk({ bow: 4 }, { resist: { pierce: 0.2 } }),
    "Pheasant roasted with a sharp red sauce of hawthorn berries."),
  venison_with_bilberry_sauce: dish("Venison with Bilberry Sauce", { venison: 1, bilberries: 1 }, 75, "roast", "#5a2a4a", sk({ bow: 6 }, { light: 5 }),
    "Venison with a dark sauce of bilberries. Hunters swear the berries sharpen the eyes for the dark."),
  yule_venison: dish("Yule Venison", { venison: 1, holly_leaf: 1 }, 75, "roast", "#6a3a30", { resist: { frost: 0.5 } },
    "Venison roasted on a bed of holly, the midwinter way. It warms you to the toes for hours.", { value: 30, secs: 1200 }),
  venison_pasty: dish("Venison Pasty", { venison: 1, grain: 1 }, 75, "pie", "#b07840", sk({ bow: 6, skinning: 4 }),
    "Venison baked in a crust of coarse meal. It travels well in a saddlebag.", { makes: 2 }),
  salt_marsh_mutton: dish("Salt-Marsh Mutton", { mutton: 1, samphire: 1 }, 65, "roast", "#a06050", sk({ shield: 5 }, { wade: true }),
    "Mutton roasted with salty samphire from the marsh where the sheep grazed."),
  mutton_broth: dish("Mutton Broth", { mutton: 1, grain: 1, root: 1 }, 70, "bowl", "#b09070", sk({ shield: 5, toughness: 3 }),
    "Mutton, grain and roots boiled for half a day. Thick enough to stand a spoon in.", { makes: 2 }),
  acorn_fed_pork: dish("Acorn-Fed Pork", { pork: 1, acorns: 1 }, 65, "roast", "#c08068", sk({ butchery: 5 }, { resist: { crush: 0.25 } }),
    "Pork roasted with roasted acorns, which is what the pig ate, so it is only fair."),
  pork_sausages: dish("Pork Sausages", { pork: 1, grain: 1, green: 1 }, 55, "skillet", "#b0604a", sk({ butchery: 6, brawling: 4 }),
    "Pork chopped with meal and herbs, stuffed into casings and fried.", { makes: 2 }),
  beef_brewis: dish("Beef Brewis", { beef: 1, bread: 1 }, 70, "bowl", "#8a5030", sk({ toughness: 6 }, { ward: { stun: 0.4 } }),
    "Bread soaked in the broth of boiled beef, with the beef on top. Heavy as a horseshoe.", { secs: 1200 }),
  beef_collops_with_mushrooms: dish("Beef Collops with Mushrooms", { beef: 1, fungus: 1 }, 75, "skillet", "#7a4a30", sk({ sword: 6, greatsword: 3 }),
    "Slices of beef fried quick with mushrooms. A soldier's favourite."),
  goat_with_heather: dish("Goat with Heather", { goat_meat: 1, heather_tips: 1 }, 60, "roast", "#8a5060", { ward: { slow: 0.5 }, kinWard: { stone: 0.15 } },
    "Goat roasted over smouldering heather. It tastes of the high hills, and puts the goat's feet under you."),
  peppered_goat: dish("Peppered Goat", { goat_meat: 1, wall_pepper: 1 }, 55, "skillet", "#a04030", sk({ brawling: 6 }, { burns: 2 }),
    "Goat fried with biting wall pepper. Your mouth burns, and your fists feel it too."),
  bear_steak_with_rowan: dish("Bear Steak with Rowan", { bear_meat: 1, rowan_berries: 1 }, 90, "roast", "#7a3020", sk({ greatsword: 6, toughness: 6 }),
    "A slab of bear, slow-roasted, with bitter rowan jelly to cut the fat.", { value: 35, secs: 1200 }),
  honeyed_bear: dish("Honeyed Bear", { bear_meat: 1, sweet: 1 }, 85, "roast", "#9a5a28", { kinWard: { beasts: 0.2 }, thorns: 3 },
    "Bear glazed with something sweet. The bear would have wanted it that way.", { value: 32 }),
  boar_with_crab_apples: dish("Boar with Crab Apples", { boar_meat: 1, crab_apples: 1 }, 80, "roast", "#8a4a30", sk({ axe: 6, toughness: 4 }),
    "A haunch of boar roasted with sour crab apples. The Arms' cook would weep to see it.", { value: 32 }),
  boar_and_beechmast: dish("Boar and Beechmast", { boar_meat: 1, beechnuts: 1 }, 75, "roast", "#7a5030", sk({ axe: 4 }, { block: 0.08 }),
    "Boar roasted with the beechnuts it fattened on in the autumn woods.", { value: 30 }),
  braised_beaver_tail: dish("Braised Beaver Tail", { beaver_tail: 1, root: 1 }, 60, "pot", "#5a4a3a", sk({ woodcutting: 6 }, { wade: true }),
    "The scaly tail braised with roots until the fat melts. Rich as butter, and allowed in Lent."),
  toad_legs_in_ramsons: dish("Toad Legs in Ramsons", { toad_legs: 1, ramsons: 1 }, 40, "skillet", "#b8b070", sk({ stealth: 6, dagger: 4 }),
    "Toad legs fried with wild garlic leaves. Close your eyes and it might be chicken."),

  // ---------------------------------------------------------- fish, by the fish
  grayling_with_thyme: dish("Grayling with Thyme", { grayling: 1, wild_thyme: 1 }, 50, "plated_fish", "#a8a890", sk({ fishing: 6 }, { dodge: 0.05 }),
    "Grayling smell of thyme when they come out of the water. Cooked with it, they taste of summer."),
  trout_with_hazelnuts: dish("Trout with Hazelnuts", { brown_trout: 1, hazelnuts: 1 }, 55, "plated_fish", "#c09060", sk({ fishing: 5, bow: 4 }),
    "Trout fried and scattered with toasted hazelnuts."),
  birch_sap_salmon: dish("Birch-Sap Salmon", { salmon: 1, birch_sap: 1 }, 65, "plated_fish", "#e09070", sk({ fishing: 6 }, { meRegen: 0.4 }),
    "Salmon basted with birch sap as it bakes. Sweet and clean, like a spring morning.", { value: 26 }),
  stuffed_pike: dish("Stuffed Pike", { pike: 1, bread: 1, green: 1 }, 70, "plated_fish", "#8a9a6a", sk({ fishing: 6, dagger: 5 }),
    "A pike stuffed with bread and herbs and baked whole, teeth and all.", { makes: 2 }),
  eel_with_wood_ears: dish("Eel with Wood-Ears", { eel: 1, wood_ear: 1 }, 55, "skillet", "#5a4a3a", { ward: { grab: 0.5 }, kinWard: { serpents: 0.15 } },
    "Eel stewed with rubbery wood-ear fungus. Slippery all the way down: hard to hold, after."),
  smoked_eel_on_toast: dish("Smoked Eel on Toast", { smoked_eel: 1, bread: 1 }, 50, "trencher", "#8a6a40", sk({ fishing: 4, toughness: 3 }),
    "Smoked eel laid on bread toasted at the fire. The docks' breakfast."),
  eel_pie: dish("Eel Pie", { eels: 1, grain: 1 }, 60, "pie", "#9a7a50", sk({ fishing: 6, stealth: 3 }),
    "Eel baked in a crust. The jelly that sets round it is the best part.", { makes: 2 }),
  perch_and_arrowhead: dish("Perch and Arrowhead", { perch: 1, arrowhead_tuber: 1 }, 50, "plated_fish", "#a0a060", sk({ fishing: 5 }, { resist: { pierce: 0.15 } }),
    "Perch fried with sliced arrowhead tubers from the same pond. Mind the spines."),
  tench_in_saltcap: dish("Tench in Saltcap", { tench: 1, saltcap: 1 }, 50, "pot", "#6a7a4a", { kinWard: { mire: 0.2 }, ward: { poison: 0.3 } },
    "Tench stewed with salty saltcap mushrooms, which takes the mud out of it."),
  bream_in_dock_leaves: dish("Bream in Dock Leaves", { bream: 1, dock_leaf: 1 }, 50, "plated_fish", "#a0a070", sk({ fishing: 5 }, { ward: { burn: 0.4 } }),
    "Bream wrapped in dock leaves and buried in the embers."),
  fried_gudgeon: dish("Fried Gudgeon", { gudgeon: 1, grain: 1 }, 45, "skillet", "#c0a060", sk({ fishing: 4 }, { dodge: 0.05 }),
    "Little gudgeon rolled in meal and fried crisp, eaten whole."),
  roach_cakes: dish("Roach Cakes", { roach: 1, grain: 1 }, 45, "skillet", "#b0a080", sk({ fishing: 4, foraging: 3 }),
    "Roach is all bones, so you pound it with meal and fry it in cakes."),
  chub_pottage: dish("Chub Pottage", { chub: 1, root: 1 }, 45, "pot", "#8a8a6a", sk({ fishing: 3, toughness: 3 }),
    "Chub boiled with roots. It still tastes of mud and pins, but it fills you."),
  flounder_with_sea_kale: dish("Flounder with Sea Kale", { flounder: 1, sea_kale: 1 }, 55, "plated_fish", "#a0b0a0", sk({ fishing: 5 }, { resist: { frost: 0.2 } }),
    "Flounder baked on a bed of sea kale from the shingle."),
  sea_bass_with_sea_beet: dish("Sea Bass with Sea Beet", { sea_bass: 1, sea_beet: 1 }, 65, "plated_fish", "#90a0b0", sk({ fishing: 6 }, { resist: { shock: 0.5 } }),
    "Sea bass and sea beet, both from where the storms come in. The fishwives say it keeps the lightning off.", { value: 26 }),
  mackerel_with_ash_keys: dish("Mackerel with Ash Keys", { mackerel: 1, ash_keys: 1 }, 50, "plated_fish", "#6a8a9a", sk({ fishing: 5, riding: 4 }),
    "Mackerel grilled with pickled ash keys to cut the oil."),
  mussel_brose: dish("Mussel Brose", { mussels: 1, wild_oats: 1 }, 50, "bowl", "#8a8090", sk({ fishing: 4, toughness: 4 }),
    "Mussels steamed open and stirred into oatmeal."),
  winkles_and_samphire: dish("Winkles and Samphire", { periwinkles: 1, samphire: 1 }, 40, "bowl", "#6a8a5a", sk({ foraging: 5, fishing: 3 }),
    "Periwinkles boiled and picked out with a pin, with samphire on the side."),
  clam_pottage: dish("Clam Pottage", { clams: 1, root: 1 }, 50, "pot", "#c0b8a0", sk({ toughness: 4 }, { resist: { cut: 0.15 } }),
    "Clams and roots in a milky broth."),
  shore_broth: dish("Shore Broth", { shellfish: 1, sea_greens: 1 }, 45, "bowl", "#7a9a7a", sk({ foraging: 5, fishing: 3 }, { meRegen: 0.25 }),
    "Shellfish and greens off the shore, boiled in seawater. It tastes of the tide."),
  fried_small_fry: dish("Fried Small Fry", { small_fry: 1, grain: 1 }, 35, "skillet", "#c8b080", sk({ fishing: 3 }, { dodge: 0.04 }),
    "A handful of little fish rolled in meal and fried crisp, heads and all."),
  dace_in_oatmeal: dish("Dace in Oatmeal", { dace: 1, wild_oats: 1 }, 40, "skillet", "#b0a878", sk({ fishing: 3, riding: 3 }),
    "Dace split and coated in oatmeal, fried quick in a hot pan."),
  rudd_with_ramsons: dish("Rudd with Ramsons", { rudd: 1, ramsons: 1 }, 40, "plated_fish", "#c0a060", sk({ fishing: 3 }, { ward: { fever: 0.3 } }),
    "Rudd baked with wild garlic leaves, which takes the pond out of it."),
  dabs_and_samphire: dish("Dabs and Samphire", { dab: 1, samphire: 1 }, 40, "plated_fish", "#a8a070", sk({ fishing: 4 }, { resist: { frost: 0.15 } }),
    "Little dabs fried in butter, with a heap of samphire."),
  herring_with_juniper: dish("Herring with Juniper", { herring: 1, juniper_berries: 1 }, 45, "plated_fish", "#7a90a0", sk({ fishing: 4 }, { resist: { frost: 0.2 } }),
    "Herring soused in ale with crushed juniper. Sharp enough to make your eyes water."),
  crucian_pottage: dish("Crucian Pottage", { crucian_carp: 1, root: 1 }, 45, "pot", "#b09050", sk({ toughness: 3 }, { ward: { poison: 0.3 } }),
    "Crucian carp boiled with roots till the little bones go soft."),
  pollack_with_sea_greens: dish("Pollack with Sea Greens", { pollack: 1, sea_greens: 1 }, 50, "plated_fish", "#6a8060", sk({ fishing: 4, shield: 3 }),
    "Pollack steamed on a bed of greens picked off the shore below the rocks it came from."),
  grey_mullet_with_fat_hen: dish("Grey Mullet with Fat Hen", { grey_mullet: 1, fat_hen: 1 }, 55, "plated_fish", "#a0a8a0", sk({ stealth: 4 }, { veil: 0.1 }),
    "Grey mullet baked on fat hen leaves. A shy fish makes for a quiet eater."),
  barbel_stew: dish("Barbel Stew", { barbel: 1, root: 1 }, 55, "pot", "#9a8050", sk({ toughness: 4 }, { resist: { crush: 0.15 } }),
    "Barbel stewed long with roots, as strong as the fish that pulled so hard."),
  cod_pie: dish("Cod Pie", { cod: 1, grain: 1 }, 60, "pie", "#c8b890", sk({ toughness: 4, fishing: 3 }),
    "Cod flaked into a crust. A fast-day dinner for a whole household.", { makes: 2 }),
  lamprey_pie: dish("Lamprey Pie", { lamprey: 1, grain: 1 }, 65, "pie", "#6a5a6a", sk({ fishing: 5 }, { drain: 0.04 }),
    "Lamprey baked in a spiced crust, a dish for a king's table. Some of what you strike comes back to you after.", { value: 30 }),
  burbot_broth: dish("Burbot Broth", { burbot: 1, pine_needles: 1 }, 55, "bowl", "#7a7050", { resist: { frost: 0.3 }, hpRegen: 0.4 },
    "Burbot boiled with pine needles, rich with its great liver. Keeps the cold out all night."),
  carp_with_crab_apples: dish("Carp with Crab Apples", { carp: 1, crab_apples: 1 }, 65, "plated_fish", "#a08848", sk({ fishing: 5 }, { maxMe: 10 }),
    "Carp baked with sour crab apples, as the great houses have it on fast days."),
  conger_stew: dish("Conger Stew", { conger: 1, root: 1, green: 1 }, 70, "pot", "#5a5a50", { thorns: 2, resist: { cut: 0.15 } },
    "Thick slices of conger stewed with roots and greens. Bones like a comb, and it bites back.", { makes: 2 }),
  char_with_wild_thyme: dish("Char with Wild Thyme", { char: 1, wild_thyme: 1 }, 65, "plated_fish", "#c06a50", { spellPower: 0.1, meRegen: 0.3 },
    "Red-fleshed char baked with thyme. Clear and cold as the deep water it came from.", { value: 30 }),
  sea_trout_with_elderflowers: dish("Sea Trout with Elderflowers", { sea_trout: 1, elderflowers: 1 }, 65, "plated_fish", "#b8b0b0", sk({ fishing: 5, stealth: 3 }, { dodge: 0.05 }),
    "Sea trout poached with elderflowers. A night fish, and you feel light on your feet after.", { value: 30 }),
  baked_turbot: dish("Baked Turbot", { turbot: 1, bread: 1, green: 1 }, 85, "plated_fish", "#c0a880", sk({ fishing: 6 }, { resist: { shock: 0.3 }, block: 0.05 }),
    "A whole turbot baked with bread and herbs. The finest fish in the sea, for the finest table.", { makes: 2 }),
  roast_sturgeon: dish("Roast Sturgeon", { sturgeon: 1, sweet: 1, green: 1 }, 100, "roast", "#8a8070", sk({ toughness: 6 }, { resist: { cut: 0.2, pierce: 0.2 }, ward: { stun: 0.3 } }),
    "Sturgeon roasted in honey and herbs, a feast for a lord. Armoured as the fish was, for a while.", { makes: 2, value: 60 }),

  // ---------------------------------------------------------- by the plant
  soldiers_roast: dish("Soldier's Roast", { meat: 1, yarrow_flowers: 1 }, 60, "roast", "#a06048", { resist: { cut: 0.3 }, ward: { bleed: 0.3 } },
    "Meat roasted with yarrow, the soldier's herb, that stops wounds bleeding."),
  flame_glazed_meat: dish("Flame-Glazed Meat", { meat: 1, flame_maple_sap: 1 }, 65, "roast", "#d0502a", { resist: { fire: 0.5 }, burns: 3 },
    "Meat glazed with the sap of the flame maple. It glows on the plate, and you feel it glow in you.", { value: 30 }),
  honey_fungus_stew: dish("Honey-Fungus Stew", { meat: 1, honey_fungus: 1 }, 65, "pot", "#b08a40", sk({ toughness: 5 }, { ward: { root: 0.4 } }),
    "Meat stewed with honey fungus, the kind that strangles trees. Nothing holds you down after it.", { makes: 2 }),
  nettle_soup: dish("Nettle Soup", { nettle_tops: 1, root: 1 }, 30, "bowl", "#5a8a3a", sk({ foraging: 4, toughness: 2 }),
    "Young nettle tops boiled with a root. The sting goes in the pot, and it's green as spring."),
  woundwort_pottage: dish("Woundwort Pottage", { soldiers_woundwort: 1, root: 1 }, 35, "pot", "#7a8a4a", { ward: { bleed: 0.6 }, hpRegen: 0.5 },
    "Woundwort boiled with roots. It tastes like a field dressing, which is what it is."),
  pine_needle_broth: dish("Pine-Needle Broth", { pine_needles: 1, root: 1 }, 30, "bowl", "#4a7a5a", { resist: { frost: 0.25 }, ward: { fever: 0.4 } },
    "Roots boiled with pine needles. Sour and resinous, and it keeps the winter sickness off."),
  toadstool_pottage: dish("Toadstool Pottage", { brown_toadstool: 1, root: 1 }, 30, "pot", "#7a6040", sk({ stealth: 3 }, { veil: 0.15 }),
    "A dull brown pottage of a dull brown toadstool. Nobody notices you eating it."),
  dandelion_pottage: dish("Dandelion Pottage", { dandelion_root: 1, green: 1 }, 30, "pot", "#a0a040", { ward: { poison: 0.4 } },
    "Bitter dandelion root boiled with greens. The bitterness is the good of it."),
  daisy_salad: dish("Daisy Salad", { days_eye_daisies: 1, green: 1 }, 25, "bowl", "#d0d8a0", { resist: { crush: 0.2 } },
    "Daisies and green leaves. Daisy is bruisewort: it mends a knock.", { only: ["green"] }),
  moor_tea: dish("Moor Tea", { bilberry_leaf: 1, heather_tips: 1 }, 20, "mug", "#8a6a8a", { meRegen: 0.4 },
    "Bilberry leaf and heather steeped in hot water. The shepherds drink it on the high moor."),
  mock_fowl: dish("Mock Fowl", { chicken_of_the_woods: 1, green: 1 }, 40, "skillet", "#e0a030", sk({ sword: 3, foraging: 3 }),
    "Chicken of the woods fried with herbs. It tastes so like fowl that friars eat it on fast days."),
  fiddlehead_fry: dish("Fiddlehead Fry", { fiddlehead_fern: 1, fungus: 1 }, 35, "skillet", "#6a8a4a", sk({ foraging: 5 }, { meRegen: 0.25 }),
    "Curled fern heads fried with mushrooms. The forest floor, in a pan."),
  goosefoot_porridge: dish("Goosefoot Porridge", { fat_hen: 1, fat_hen_seed: 1 }, 35, "porridge", "#8a9a5a", sk({ woodcutting: 5, toughness: 3 }),
    "Fat hen leaves and its seed boiled together. The whole plant: nothing wasted."),
  strawberries_in_their_leaves: dish("Strawberries in Their Leaves", { wild_strawberries: 1, strawberry_leaf: 1 }, 25, "bowl", "#d04050", sk({ foraging: 4 }, { dodge: 0.05 }),
    "Wild strawberries served on their own leaves, the way children eat them."),
  blackberry_crumble: dish("Blackberry and Crab-Apple Crumble", { blackberries: 1, crab_apples: 1, grain: 1 }, 40, "pudding", "#5a2a4a", sk({ foraging: 5, woodcutting: 3 }),
    "Blackberries and crab apples baked under crumbled meal. Autumn in a dish."),
  cloudberry_curd: dish("Cloudberry Curd", { cloudberries: 1, cheese: 1 }, 30, "jar", "#e0a050", { resist: { frost: 0.25 }, meRegen: 0.25 },
    "Cloudberries from the cold uplands, stirred into soft cheese."),
  may_cheese: dish("May Cheese", { may_blossom: 1, cheese: 1 }, 30, "cheese", "#f0e0d0", { gold: 0.15 },
    "Cheese pressed with may blossom. Lucky, they say, as anything with may in it is."),
  oatcakes_and_cheese: dish("Oatcakes and Cheese", { wild_oats: 1, cheese: 1 }, 35, "bread", "#d8c090", sk({ woodcutting: 4, riding: 4 }),
    "Flat oatcakes baked on a griddle, with a lump of cheese."),
  elderflower_fritters: dish("Elderflower Fritters", { elderflowers: 1, grain: 1, sweet: 1 }, 25, "skillet", "#f0e8c0", sk({ riding: 4 }, { meRegen: 0.25 }),
    "Elderflower heads dipped in batter, fried, and sweetened. A summer treat."),
  waybread_porridge: dish("Waybread Porridge", { waybread_leaf: 1, grain: 1 }, 30, "porridge", "#a0a070", sk({ riding: 5 }, { ward: { slow: 0.3 } }),
    "Porridge with waybread leaves boiled in. It grows by every road, and keeps travellers going."),
  thistle_seed_bannock: dish("Thistle-Seed Bannock", { blessed_thistle_seed: 1, grain: 1 }, 30, "bread", "#c0b080", { ward: { fever: 0.6, poison: 0.3 } },
    "A flat loaf with blessed thistle seed baked in. A physician's bread."),
  cornflower_cakes: dish("Cornflower Cakes", { cornflower_petals: 1, grain: 1 }, 30, "bread", "#6a8ad0", { maxMe: 15, meRegen: 0.25 },
    "Little cakes tinted blue with cornflower. Clerks eat them to keep their wits."),
  acorn_bread: dish("Acorn Bread", { acorns: 1, grain: 1 }, 35, "bread", "#8a6a40", sk({ toughness: 4, woodcutting: 4 }),
    "Acorns leached and ground with meal. Dark and dense, a hungry year's bread."),
  bulrush_flatbread: dish("Bulrush Flatbread", { bulrush_root: 1, grain: 1 }, 30, "bread", "#c0a880", { wade: true, kinWard: { mire: 0.15 } },
    "Bulrush root dried and pounded into flour. Fen folk live on it."),
  clover_cakes: dish("Clover Cakes", { clover_blossom: 1, grain: 1 }, 30, "bread", "#d0a0b0", { xp: 0.1 },
    "Sweet little cakes with clover blossom baked in."),
  cowslip_tart: dish("Cowslip Tart", { cowslips: 1, grain: 1 }, 30, "pie", "#e8d060", { ward: { stun: 0.3 }, meRegen: 0.25 },
    "A tart of cowslip flowers in a sweet custard of meal. It calms the head."),
  gorse_syrup: dish("Gorse Syrup", { gorse_flowers: 1, sweet: 1 }, 20, "jar", "#f0c020", { resist: { fire: 0.3 } },
    "Gorse flowers steeped in something sweet. It smells of coconut, though nobody here knows what that is."),
  bramble_leaf_cordial: dish("Bramble-Leaf Cordial", { bramble_leaf: 1, sweet: 1 }, 20, "flask", "#6a5a3a", { thorns: 3 },
    "A cordial of bramble leaves. Like the bramble, it bites back."),
  poppy_petal_syrup: dish("Poppy-Petal Syrup", { poppy_petals: 1, sweet: 1 }, 20, "jar", "#d02a2a", sk({ stealth: 5 }, { veil: 0.15 }),
    "Red poppy petals in syrup. It makes you drowsy and quiet."),
  rose_petal_conserve: dish("Rose-Petal Conserve", { wild_rose_petals: 1, sweet: 1 }, 20, "jar", "#e08090", { spellPower: 0.1 },
    "Rose petals pounded with something sweet. Wizards keep a jar of it."),
  elderberry_rob: dish("Elderberry Rob", { elderberries: 1, sweet: 1 }, 25, "flask", "#4a2a4a", { ward: { fever: 0.5, poison: 0.2 } },
    "Elderberries boiled to a thick syrup. A spoonful keeps the winter coughs away."),
  rose_hip_syrup: dish("Rose-Hip Syrup", { rose_hips: 1, sweet: 1 }, 25, "flask", "#d05030", { ward: { fever: 0.4 }, hpRegen: 0.5 },
    "Rose hips boiled and strained through a cloth, and sweetened."),
  salep: dish("Salep", { orchid_tuber: 1, sweet: 1 }, 25, "mug", "#e0d0b0", { maxMe: 20, spellPower: 0.1 },
    "Orchid tuber ground and whisked into a hot, thick sweet drink. Costly, and worth it.", { value: 20 }),
  candied_eryngo: dish("Candied Eryngo", { eryngo_root: 1, sweet: 1 }, 30, "jar", "#c0c0a0", sk({ toughness: 3 }, { hpRegen: 1 }),
    "Sea holly root candied in syrup. It puts heart in you.", { value: 15 }),
  elm_gruel: dish("Elm Gruel", { slippery_elm_bark: 1, sweet: 1 }, 25, "porridge", "#c0a070", { ward: { poison: 0.5, fever: 0.3 } },
    "Slippery elm bark stirred into a sweet, soothing gruel. For the sick and the poisoned."),
  maple_brittle: dish("Maple Brittle", { field_maple_sap: 1, nut: 1 }, 25, "jar", "#c08a40", sk({ stealth: 3 }, { dodge: 0.06 }),
    "Maple sap boiled to a hard toffee with nuts set in it."),
  lime_flower_jelly: dish("Lime-Flower Jelly", { lime_blossom: 1, fruit: 1 }, 25, "jar", "#d8d070", { meRegen: 0.5 },
    "Fruit set to a jelly with lime blossom. It calms the mind wonderfully."),

  // ---------------------------------------------------------- by fare alone
  huntsmans_pie: dish("Huntsman's Pie", { meat: 2, grain: 1 }, 90, "pie", "#9a6a3a", sk({ skinning: 4, butchery: 4, bow: 4 }),
    "Two kinds of meat baked under a crust. What the hunt brings home, all in one pie.", { makes: 2, value: 30, secs: 1200 }),
  flesh_and_fish_pie: dish("Flesh-and-Fish Pie", { meat: 1, fish: 1, grain: 1 }, 80, "pie", "#a08050", sk({ toughness: 4, fishing: 4 }),
    "Meat and fish together under one crust. Odd, but it fills you.", { makes: 2 }),
  raised_meat_pie: dish("Raised Meat Pie", { meat: 1, grain: 1 }, 65, "pie", "#b08048", sk({ toughness: 4, shield: 3 }),
    "Meat baked inside a tall crust. You can carry it all day and it won't spill."),
  meat_and_mushrooms: dish("Meat and Mushrooms", { meat: 1, fungus: 1 }, 60, "skillet", "#8a6040", sk({ toughness: 3 }, { meRegen: 0.2 }),
    "Meat fried up with mushrooms. Simple and good."),
  hunters_stew: dish("Hunter's Stew", { meat: 1, root: 1 }, 80, "bowl", "#8a4a2a", sk({ skinning: 6, butchery: 6 }),
    "Meat and roots stewed down together until the spoon stands up. It sticks to your ribs.", { least: 3, mends: 60, makes: 2, value: 24 }),
  fishermans_stew: dish("Fisherman's Stew", { fish: 1, root: 1 }, 65, "bowl", "#b0905a", sk({ fishing: 6 }),
    "Fish and roots in a cloudy broth, the way they eat it on the dock.", { least: 3, mends: 60, makes: 2, value: 16 }),
  herb_roast_meat: dish("Herb-Roast Meat", { meat: 1, green: 1 }, 60, "roast", "#a0502a", sk({ toughness: 5, shield: 4 }),
    "Meat spitted and roasted with green herbs pressed into it. The smell alone is worth the work.", { mends: 45, value: 28 }),
  baked_fish_with_herbs: dish("Baked Fish with Herbs", { fish: 1, green: 1 }, 50, "plated_fish", "#c8a070", sk({ fishing: 8 }, { meRegen: 0.25 }),
    "Wrapped in leaves and baked in the embers. The flesh falls off the bones.", { mends: 45, value: 24 }),
  fish_pasty: dish("Fish Pasty", { fish: 1, grain: 1 }, 50, "pie", "#c0a070", sk({ fishing: 4, toughness: 2 }),
    "Fish baked in a crust of meal, for the boats."),
  mushroom_fry: dish("Mushroom Fry", { fungus: 2 }, 35, "skillet", "#a07a50", { meRegen: 0.6 },
    "Mushrooms fried in their own juice, with a leaf or two. Rich and dark.", { only: ["fungus", "green"], mends: 35, value: 12 }),
  mushroom_pasty: dish("Mushroom Pasty", { fungus: 1, grain: 1 }, 35, "pie", "#a08050", sk({ foraging: 3 }, { meRegen: 0.3 }),
    "Mushrooms baked in a crust of meal."),
  cheese_and_herb_tart: dish("Cheese and Herb Tart", { cheese: 1, grain: 1, green: 1 }, 40, "pie", "#d8c070", sk({ foraging: 3 }, { maxMe: 10 }),
    "Cheese and chopped herbs baked in an open crust."),
  hedgerow_pudding: dish("Hedgerow Pudding", { fruit: 1, nut: 1 }, 35, "pudding", "#6a2a4a", sk({ foraging: 6 }),
    "Berries and nuts pounded and boiled in a cloth. Purple to the elbows, but worth it.", { mends: 35, value: 8 }),
  // Grain alone, ground on a stone and baked on the hearth: the loaf the bakers sell (and it
  // goes in a trencher). Before porridge, so two grains and nothing else make bread.
  loaf_of_bread: dish("Loaf of Bread", { grain: 2 }, 15, "bread", "#c8945a", undefined,
    "Grain ground on a flat stone, wetted, and baked on the hearth.", { only: ["grain"], mends: 20, value: 2, good: true }),
  fruit_tart: dish("Fruit Tart", { fruit: 1, grain: 1, sweet: 1 }, 35, "pie", "#c05060", sk({ foraging: 3 }, { dodge: 0.04 }),
    "Fruit and something sweet in an open crust."),
  nut_bread: dish("Nut Bread", { nut: 1, grain: 1 }, 30, "bread", "#a07848", sk({ woodcutting: 5 }),
    "A brown loaf studded with nuts.", { only: ["nut", "grain"] }),
  sweet_porridge: dish("Sweet Porridge", { grain: 1 }, 28, "porridge", "#d8c890", sk({ woodcutting: 6 }),
    "Grain boiled thick, with something sweet stirred in. A labourer's breakfast.", { least: 2, only: ["grain", "fruit", "nut", "sweet"], mends: 40, value: 6 }),
  ember_roast_roots: dish("Ember-Roast Roots", { root: 2 }, 30, "roast", "#a07840", sk({ toughness: 4 }),
    "Roots buried in the embers until the skins blacken and the insides go soft.", { only: ["root"] }),
  spring_salad: dish("Spring Salad", { green: 2 }, 22, "bowl", "#7aa04a", sk({ foraging: 4 }, { meRegen: 0.2 }),
    "A heap of fresh green leaves and flowers.", { only: ["green"] }),
  green_pottage: dish("Green Pottage", { root: 1, green: 1 }, 28, "pot", "#6a8a3a", sk({ foraging: 3, woodcutting: 3 }),
    "Roots and greens boiled to a soft mess. What the poor eat, and what keeps them alive.", { only: ["root", "green"], mends: 40, value: 5 }),
  herb_cordial: dish("Herb Cordial", { green: 1, sweet: 1 }, 20, "flask", "#8ab060", { meRegen: 0.3 },
    "Herbs steeped in something sweet.", { only: ["green", "sweet"] }),
  bramble_jelly: dish("Bramble Jelly", { fruit: 2 }, 22, "jar", "#a02a3a", sk({ stealth: 4 }, { meRegen: 0.25 }),
    "Fruit boiled down to a stiff, bright jelly. It keeps through winter.", { only: ["fruit", "sweet"], mends: 25, value: 7 }),
  fruit_syrup: dish("Fruit Syrup", { fruit: 1, sweet: 1 }, 20, "flask", "#c04060", { dodge: 0.04 },
    "Fruit boiled with something sweet and strained.", { only: ["fruit", "sweet"] }),
  toasted_cheese: dish("Toasted Cheese", { cheese: 1, bread: 1 }, 35, "trencher", "#e0b050", sk({ toughness: 3, woodcutting: 3 }),
    "Cheese melted on bread before the fire.", { only: ["cheese", "bread"] }),
  cheese_and_apples: dish("Cheese and Apples", { cheese: 1, fruit: 1 }, 30, "cheese", "#d8c060", sk({ riding: 3, woodcutting: 3 }),
    "A wedge of cheese and something sharp and fruity with it. A ploughman's dinner."),
  loaded_trencher: dish("Loaded Trencher", { bread: 1 }, 50, "trencher", "#c8945a", sk({ toughness: 3, riding: 5 }),
    "A thick slice of bread heaped with whatever else there was. Eat the plate when you're done.", { least: 2, mends: 40, value: 10 }),
  sugared_nuts: dish("Sugared Nuts", { nut: 1, sweet: 1 }, 18, "jar", "#c09050", sk({ stealth: 3, foraging: 3 }),
    "Nuts boiled in something sweet until they crack and shine.", { only: ["nut", "sweet"] }),
};

/** A meal's good, stronger: a dish made with a prime cut or a big fish. Shares of protection
 *  stay short of whole. */
export function primeFed(c: Charm): Charm {
  const up = (n: number) => (Number.isInteger(n) ? Math.round(n * PRIME_FED) : Math.round(n * PRIME_FED * 100) / 100);
  const share = (n: number) => Math.min(0.8, up(n));
  const table = <T extends string>(t: Partial<Record<T, number>> | undefined, f: (n: number) => number) =>
    t && (Object.fromEntries(Object.entries(t).map(([k, v]) => [k, f(v as number)])) as Partial<Record<T, number>>);
  const out: Charm = {};
  for (const [k, v] of Object.entries(c) as [keyof Charm, unknown][]) {
    if (typeof v === "number") (out as Record<string, number>)[k] = k === "dodge" || k === "veil" || k === "block" ? share(v) : up(v);
    else if (k === "resist" || k === "ward" || k === "kinWard") (out as Record<string, unknown>)[k] = table(v as Record<string, number>, share);
    else if (k === "skills" || k === "schools") (out as Record<string, unknown>)[k] = table(v as Record<string, number>, up);
    else (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

function dishes(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const [id, d] of Object.entries(DISHES)) {
    if (d.good) continue;
    out[id] = { name: d.name, heal: d.heal, mends: d.mends, stacks: true, value: d.value, icon: d.icon, tint: d.tint, text: d.text, dish: true, ...(d.fed ? { fed: { ...d.fed, secs: d.secs } } : {}) };
  }
  return out;
}

/** The prime grade of a dish made with a prime cut or a big fish (rpg.ts makes one for each
 *  dish that can take one): the same, worth more, and its good stronger. */
export function primeDish(id: string): ItemDef | null {
  const d = DISHES[id];
  if (!d || d.good || !d.fed) return null;
  return {
    name: `Prime ${d.name}`, heal: d.heal, mends: d.mends, stacks: true, value: Math.round(d.value * 1.6), icon: d.icon, tint: d.tint, dish: true,
    text: `${d.text} Made with the best: it does you more good.`, fed: { ...primeFed(d.fed), secs: d.secs },
  };
}

/** The dish an item is, prime or not ("prime_hunters_stew" → "hunters_stew"); null if none. */
export function dishOf(item: string): string | null {
  if (DISHES[item]) return item;
  const base = item.startsWith("prime_") ? item.slice(6) : "";
  return DISHES[base] ? base : null;
}

/** Everything cooking and brewing make (rpg.ts merges them into ITEMS). */
export const MADE_ITEMS: Record<string, ItemDef> = { ...potions(), ...dishes() };
