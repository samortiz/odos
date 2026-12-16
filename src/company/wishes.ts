// What people at work can be sent for (a step's `only`, schedule.ts), besides things by name. A wish is
// an item's id, or a word with a colon in it:
//
//   kind:root     a sort of thing, by the items' own sorts (ITEMS)
//   home:water    a plant's good, as a potion recipe asks for it (recipes.ts, fills): by where it grows
//   hue: sort: time: scarce:     the same, by its colour, its kind, its hours, how scarce it is
//   need:grain    what answers a need of a dish (recipes.ts, meets); need:food, anything that can be eaten
//   haunt:deep    for fishing: not a fish, but where to cast (Haunt, rpg.ts)
//
// Any one of them will do. Docs: docs/company.md, Schedules.

import { COLOURS, HABITATS, HABITAT_NAMES, KIND_NAMES, PLANT_KINDS, SCARCITIES, TIME_NAMES, isEdible } from "../attributes";
import { HABITAT } from "../data/forage";
import { DISH_GROUPS } from "../dishes";
import { fills, meets, needWord, slotWord } from "../recipes";
import { HAUNT_WORD, type Haunt, ITEMS } from "../rpg";
import { upperFirst } from "../talk";

/** Kinds of foraged things, by the items' sort. */
const KINDS: [sort: string, name: string][] = [
  ["root", "Roots"], ["herb", "Herbs and leaves"], ["flower", "Flowers"], ["berry", "Berries and fruit"], ["nut", "Nuts and seeds"],
  ["mushroom", "Mushrooms"], ["bark", "Bark"], ["sap", "Sap and resin"], ["fish", "Shellfish"],
];
const FOOD = "need:food";

/** Does a thing answer a wish? */
function answers(item: string, wish: string): boolean {
  const colon = wish.indexOf(":");
  if (colon < 0) return item === wish;
  const of = wish.slice(colon + 1);
  switch (wish.slice(0, colon)) {
    case "kind": return ITEMS[item]?.sort === of;
    case "need": return wish === FOOD ? isEdible(item) : meets(item, of);
    case "haunt": return false;
  }
  return fills(item, wish);
}

const isHaunt = (wish: string) => wish.startsWith("haunt:");

/** Is a thing among those wanted? Where to fish says nothing of what is caught. */
export function wanted(item: string, only?: string[]): boolean {
  const things = only?.filter((o) => !isHaunt(o));
  return !things?.length || things.some((o) => answers(item, o));
}

/** Is a place to fish like those asked for? They go to such first, but make do with others. */
export function castWanted(haunts: Haunt[], only?: string[]): boolean {
  const where = only?.filter(isHaunt);
  return !where?.length || where.some((o) => haunts.includes(o.slice(6) as Haunt));
}

/** A wish in words, as it stands by itself: "Roots", "Anything green", "Deep water". */
export function wishName(wish: string): string {
  const colon = wish.indexOf(":");
  if (colon < 0) return ITEMS[wish]?.name ?? wish;
  const of = wish.slice(colon + 1);
  switch (wish.slice(0, colon)) {
    case "kind": return KINDS.find(([k]) => k === of)?.[1] ?? of;
    case "need": return wish === FOOD ? "Anything to eat" : upperFirst(needWord(of));
    case "haunt": return upperFirst(HAUNT_WORD[of as Haunt] ?? of);
  }
  return upperFirst(slotWord(wish));
}

/** A name for a wish where the heading over it says what it is about ("By water", "Green"). */
export interface Wish {
  wish: string;
  name: string;
}

/** Where to fish. */
export const HAUNT_WISHES: Wish[] = (Object.keys(HAUNT_WORD) as Haunt[]).map((h) => ({ wish: `haunt:${h}`, name: upperFirst(HAUNT_WORD[h]) }));

/** Those of some wishes that something foraged answers. */
const had = (list: Wish[]) => list.filter(({ wish }) => Object.keys(HABITAT).some((id) => answers(id, wish)));
let groups: { name: string; wishes: Wish[] }[] | null = null;

/** What foragers can be sent for, under headings: everything the recipes ask for by its kind. The first
 *  two are asked for most. */
export function forageWishes(): { name: string; wishes: Wish[] }[] {
  return (groups ??= [
    { name: "Kind", wishes: had(KINDS.map(([k, name]) => ({ wish: `kind:${k}`, name }))) },
    { name: "Where it grows", wishes: had(HABITATS.map((h) => ({ wish: `home:${h}`, name: upperFirst(HABITAT_NAMES[h]) }))) },
    { name: "Colour", wishes: had(COLOURS.map((c) => ({ wish: `hue:${c}`, name: `Anything ${c}` }))) },
    { name: "For the kitchen", wishes: had([FOOD, "need:grain", "need:sweet", ...Object.keys(DISH_GROUPS).map((g) => `need:${g}`)].map((wish) => ({ wish, name: wishName(wish) }))) },
    { name: "As recipes name them", wishes: had(PLANT_KINDS.map((k) => ({ wish: `sort:${k}`, name: KIND_NAMES[k].many }))) },
    { name: "When it is found", wishes: had((Object.keys(TIME_NAMES) as (keyof typeof TIME_NAMES)[]).map((t) => ({ wish: `time:${t}`, name: `Only ${TIME_NAMES[t]}` }))) },
    { name: "How scarce", wishes: had(SCARCITIES.slice(1).map((n) => ({ wish: `scarce:${n}`, name: wishName(`scarce:${n}`) }))) },
  ]);
}
