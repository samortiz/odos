// What cooking makes (recipes.ts has the rules): the dishes of the kitchen, what each takes,
// heals and does for a while after (a meal in force on the Hero, rpg.ts). Potions are in
// potions.ts; both are merged into the items here.
//
// The dishes themselves are in data/dishes.ts; this makes items of them.

import type { Charm } from "./gear";
import { POTION_ITEMS } from "./potions";
import { DISHES, PRIME_FED } from "./data/dishes";
import type { ItemDef } from "./rpg";

// ------------------------------------------------------------------ what a dish asks for

/** Kinds of ingredient a dish may ask for (attributes.ts Kind): "any root". */
export const NEED_KINDS = ["leaves", "herb", "blossoms", "petals", "fruit", "berry", "root", "fungus", "nut", "meat", "fish", "seafood"] as const;
/** Fish and meat by their tags (attributes.ts): "any game", "any salt-water fish". */
export const NEED_TAGS = ["game", "fowl", "farm", "small_fry", "salt_fish", "fresh_fish"] as const;
/** The kitchen's own classes, which are not kinds (recipes.ts KITCHEN): grain (oats, seed,
 *  meal), sweet things (saps, honeyed flowers), bread and cheese. */
export const NEED_CLASSES = ["grain", "sweet", "bread", "cheese"] as const;
export type NeedClass = (typeof NEED_KINDS)[number] | (typeof NEED_TAGS)[number] | (typeof NEED_CLASSES)[number];
export const NEEDS: NeedClass[] = [...NEED_KINDS, ...NEED_TAGS, ...NEED_CLASSES];
/** The needs a meat or fish answers: a dish with one of them can take a prime cut or a big
 *  fish (rpg.ts makes its prime grade). */
export const ANIMAL_NEEDS: string[] = ["meat", "fish", "game", "fowl", "farm", "small_fry", "salt_fish", "fresh_fish"];

/** Small kinds a dish may ask for, narrower than a kind: any of these items. */
export const DISH_GROUPS: Record<string, { name: string; items: string[] }> = {
  eels: { name: "eel", items: ["eel", "smoked_eel"] },
  sea_greens: { name: "sea green", items: ["samphire", "sea_kale", "sea_beet"] },
};

/** What a good meal does for a while after (Hero.fed): a charm (gear.ts) for its seconds, as
 *  worn gear and spells give. One meal's at a time: the last one eaten. A meal does only what
 *  food does: skills, mending out of a fight, wards against ailments and grabs, light, coin,
 *  experience, speed on foot and on horseback, wading, and going unnoticed (checked). */
export type FedDef = Charm & { secs: number };
export const FED_KEYS: (keyof Charm)[] = ["skills", "restRegen", "ward", "light", "gold", "xp", "speed", "rideSpeed", "wade", "veil"];

export interface DishDef {
  name: string;
  /** What the pot must hold, at least, each counted once: a kind ("root"), a tag ("game"), a
   *  kitchen class ("grain"), a group of DISH_GROUPS ("eels"), or an item by its id ("venison";
   *  its prime grade counts too). */
  needs: Record<string, number>;
  /** Fewest ingredients in all (the rest anything, or within `only`). */
  least?: number;
  /** Only things answering one of these needs may go in. */
  only?: NeedClass[];
  heal: number;
  /** Seconds it takes to mend its `heal` (and its `me`): food heals over time, never at once. */
  mends: number;
  /** ME it gives back over its `mends` seconds. */
  me?: number;
  /** How many it makes. */
  makes: number;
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

/** A meal's good, stronger: a dish made with a prime cut or a big fish. Shares of protection
 *  stay short of whole. */
export function primeFed(c: Charm): Charm {
  const up = (n: number) => (Number.isInteger(n) ? Math.round(n * PRIME_FED) : Math.round(n * PRIME_FED * 100) / 100);
  const share = (n: number) => Math.min(0.8, up(n));
  const table = <T extends string>(t: Partial<Record<T, number>> | undefined, f: (n: number) => number) =>
    t && (Object.fromEntries(Object.entries(t).map(([k, v]) => [k, f(v as number)])) as Partial<Record<T, number>>);
  const out: Charm = {};
  for (const [k, v] of Object.entries(c) as [keyof Charm, unknown][]) {
    if (typeof v === "number") (out as Record<string, number>)[k] = k === "veil" ? share(v) : up(v);
    else if (k === "ward") (out as Record<string, unknown>)[k] = table(v as Record<string, number>, share);
    else if (k === "skills") (out as Record<string, unknown>)[k] = table(v as Record<string, number>, up);
    else (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

function dishes(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const [id, d] of Object.entries(DISHES)) {
    if (d.good) continue;
    out[id] = {
      name: d.name, heal: d.heal, mends: d.mends, stacks: true, value: 0, icon: d.icon, tint: d.tint, text: d.text, dish: true,
      ...(d.me ? { restoresMe: d.me } : {}), ...(d.fed ? { fed: { ...d.fed, secs: d.secs } } : {}),
    };
  }
  return out;
}

/** The prime grade of a dish made with a prime cut or a big fish (rpg.ts makes one for each
 *  dish that can take one): the same, worth more, and its good stronger. */
export function primeDish(id: string): ItemDef | null {
  const d = DISHES[id];
  if (!d || d.good || !d.fed) return null;
  return {
    name: `Prime ${d.name}`, heal: d.heal, mends: d.mends, stacks: true, value: 0, icon: d.icon, tint: d.tint, dish: true,
    ...(d.me ? { restoresMe: d.me } : {}),
    text: `${d.text} Made with the best: it does you more good.`, fed: { ...primeFed(d.fed), secs: d.secs },
  };
}

/** The dish an item is, prime or not ("prime_hunters_stew" → "hunters_stew"); null if none. */
export function dishOf(item: string): string | null {
  if (DISHES[item]) return item;
  const base = item.startsWith("prime_") ? item.slice(6) : "";
  return DISHES[base] ? base : null;
}

/** Everything cooking and brewing make (rpg.ts merges them into ITEMS). A dish's worth needs
 *  what its ingredients are worth, so recipes.ts sets it once ITEMS is whole (priceDishes). */
export const MADE_ITEMS: Record<string, ItemDef> = { ...POTION_ITEMS, ...dishes() };
