// What cooking and brewing make (recipes.ts has the rules): the eight virtues a potion can
// hold, what each does while it lasts (a boon on the Hero, rpg.ts), and the items made: a
// potion of each virtue at three strengths, and the dishes of the kitchen.
//
// Pure data, so rpg.ts can merge the items into ITEMS without a cycle.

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

/** What a good meal does for a while after (Hero.fed): skills raised by some levels, ME back
 *  faster (a share more), for its seconds. One meal's at a time: the last one eaten. */
export interface FedDef {
  skills?: Partial<Record<SkillId, number>>;
  mind?: number;
  secs: number;
}

/** How long a meal's good lasts, seconds. */
const MEAL_GOOD = 600;

export interface DishDef {
  name: string;
  /** What the pot must hold, at least, by fare; `alone` means only those fares. */
  needs: Partial<Record<Fare, number>>;
  /** Fewest ingredients in all. */
  least?: number;
  /** Only the fares in `needs` (and `with`) may go in. */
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
  /** What it does for a while after eating it (every dish but a good has one). */
  fed?: FedDef;
  /** It makes a good that is also bought (rpg.ts ITEMS, under the same id: bread), not a dish
   *  of its own: no dish item is made for it, and it still goes in a pot. */
  good?: true;
}

/** The dishes, in the order a pot is matched against them: the first that fits is made. */
export const DISHES: Record<string, DishDef> = {
  hunters_stew: {
    name: "Hunter's Stew", needs: { meat: 1, root: 1 }, least: 3, heal: 80, mends: 60, makes: 2, value: 24, icon: "bowl", tint: "#8a4a2a",
    text: "Meat and roots stewed down together until the spoon stands up. It sticks to your ribs.",
    fed: { skills: { skinning: 6, butchery: 6 }, secs: MEAL_GOOD },
  },
  fishermans_stew: {
    name: "Fisherman's Stew", needs: { fish: 1, root: 1 }, least: 3, heal: 65, mends: 60, makes: 2, value: 16, icon: "bowl", tint: "#b0905a",
    text: "Fish and roots in a cloudy broth, the way they eat it on the dock.",
    fed: { skills: { fishing: 6 }, secs: MEAL_GOOD },
  },
  herb_roast_meat: {
    name: "Herb-Roast Meat", needs: { meat: 1, green: 1 }, heal: 60, mends: 45, makes: 1, value: 28, icon: "roast", tint: "#a0502a",
    text: "Meat spitted and roasted with green herbs pressed into it. The smell alone is worth the work.",
    fed: { skills: { toughness: 5, shield: 4 }, secs: MEAL_GOOD },
  },
  baked_fish_with_herbs: {
    name: "Baked Fish with Herbs", needs: { fish: 1, green: 1 }, heal: 50, mends: 45, makes: 1, value: 24, icon: "plated_fish", tint: "#c8a070",
    text: "Wrapped in leaves and baked in the embers. The flesh falls off the bones.",
    fed: { skills: { fishing: 8 }, mind: 0.25, secs: MEAL_GOOD },
  },
  mushroom_fry: {
    name: "Mushroom Fry", needs: { fungus: 2 }, only: ["fungus", "green"], heal: 35, mends: 35, makes: 1, value: 12, icon: "skillet", tint: "#a07a50",
    text: "Mushrooms fried in their own juice, with a leaf or two. Rich and dark.",
    fed: { mind: 0.6, secs: MEAL_GOOD },
  },
  hedgerow_pudding: {
    name: "Hedgerow Pudding", needs: { fruit: 1, nut: 1 }, heal: 35, mends: 35, makes: 1, value: 8, icon: "pudding", tint: "#6a2a4a",
    text: "Berries and nuts pounded and boiled in a cloth. Purple to the elbows, but worth it.",
    fed: { skills: { foraging: 6 }, secs: MEAL_GOOD },
  },
  // Grain alone, ground on a stone and baked on the hearth: the loaf the bakers sell (and it
  // goes in a trencher). Before porridge, so two grains and nothing else make bread.
  loaf_of_bread: {
    name: "Loaf of Bread", needs: { grain: 2 }, only: ["grain"], heal: 15, mends: 20, makes: 1, value: 2, icon: "bread", tint: "#c8945a",
    text: "Grain ground on a flat stone, wetted, and baked on the hearth.", good: true,
  },
  sweet_porridge: {
    name: "Sweet Porridge", needs: { grain: 1 }, least: 2, only: ["grain", "fruit", "nut", "sweet"], heal: 28, mends: 40, makes: 1, value: 6, icon: "porridge", tint: "#d8c890",
    text: "Grain boiled thick, with something sweet stirred in. A labourer's breakfast.",
    fed: { skills: { woodcutting: 6 }, secs: MEAL_GOOD },
  },
  green_pottage: {
    name: "Green Pottage", needs: {}, least: 2, only: ["root", "green"], heal: 28, mends: 40, makes: 1, value: 5, icon: "pot", tint: "#6a8a3a",
    text: "Roots and greens boiled to a soft mess. What the poor eat, and what keeps them alive.",
    fed: { skills: { foraging: 3, woodcutting: 3 }, secs: MEAL_GOOD },
  },
  bramble_jelly: {
    name: "Bramble Jelly", needs: { fruit: 2 }, only: ["fruit", "sweet"], heal: 22, mends: 25, makes: 1, value: 7, icon: "jar", tint: "#a02a3a",
    text: "Fruit boiled down to a stiff, bright jelly. It keeps through winter.",
    fed: { skills: { stealth: 4 }, mind: 0.25, secs: MEAL_GOOD },
  },
  loaded_trencher: {
    name: "Loaded Trencher", needs: { bread: 1 }, least: 2, heal: 50, mends: 40, makes: 1, value: 10, icon: "trencher", tint: "#c8945a",
    text: "A thick slice of bread heaped with whatever else there was. Eat the plate when you're done.",
    fed: { skills: { toughness: 3, riding: 5 }, secs: MEAL_GOOD },
  },
};

function dishes(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const [id, d] of Object.entries(DISHES)) {
    if (d.good) continue;
    out[id] = { name: d.name, heal: d.heal, mends: d.mends, stacks: true, value: d.value, icon: d.icon, tint: d.tint, text: d.text, dish: true, fed: d.fed };
  }
  return out;
}

/** What a meal's good does, in words ("Fishing +6, ME back 25% faster"). */
export function fedText(f: FedDef, names: Record<string, { name: string }>): string {
  const parts = Object.entries(f.skills ?? {}).map(([id, n]) => `${names[id]?.name ?? id} +${n}`);
  if (f.mind) parts.push(`ME back ${Math.round(f.mind * 100)}% faster`);
  return parts.join(", ");
}

/** Everything cooking and brewing make (rpg.ts merges them into ITEMS). */
export const MADE_ITEMS: Record<string, ItemDef> = { ...potions(), ...dishes() };
