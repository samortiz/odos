// Cooking and brewing: what goes in the pot, and what comes out.
//
// Every ingredient shows signs anyone can see: its colour, what sort of thing it is (a berry, a
// sap, a fish), where it grows (by the wayside, by water, in the hedges, on trees, on dead wood),
// and for a few the hour it is gathered (by night, at dawn; a fish that bites only then). Which signs carry which of the eight virtues
// (dishes.ts) is the world's lore, and it differs from one game to the next: it is drawn from
// the game's seed (People.seed) when the game begins. Each virtue has one colour and one other
// sign, drawn from those that suit it (fire from red or orange, from saps, berries or the hedges),
// and no two virtues share a sign. People let slip what they know of it (the `lore` effect in a
// conversation; the {hue:<virtue>} and {nature:<virtue>} words in a line), and the almanac keeps
// what they said.
//
// - Brewing: two to four ingredients. Their virtues are added up; the strongest makes the
//   potion if there is enough of it and it outweighs the next twice over. How
//   much there is sets its strength (thin, plain, strong).
// - Cooking: the same pot, but what matters is the fare (meat, roots, greens, fruit...) or the
//   very thing: a stew wants meat and roots, a pasty venison and grain (DISHES). The same in
//   every game. A prime cut or a big fish in it makes the dish's prime grade.
// A mix that makes nothing is lost. The journal keeps every potion mix and every failure by its
// ingredients, and every dish once, by its pattern ("venison, any grain": `patternText`).
// A person can teach a recipe (the `recipe` effect): a mix that works, drawn from the seed.

import { DISH_GROUPS, DISHES, type DishDef, FARES, type Fare, type Tier, VIRTUES, VIRTUE_IDS, type Virtue, dishOf, potionId } from "./dishes";
import { FORAGE_ITEMS, HABITAT, type Habitat, PLANTS } from "./forage";
import { FISH, ITEMS, sortOf } from "./rpg";

export type Mode = "cook" | "brew";
/** Fewest and most ingredients in a pot. */
export const POT_MIN = 2;
export const POT_MAX = 4;

// ------------------------------------------------------------------ signs

export type Hue = "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "white" | "brown" | "dark";
export type Sort = "herb" | "flower" | "berry" | "root" | "mushroom" | "sap" | "nut" | "bark" | "fish" | "meat";
export type Sign = `hue:${Hue}` | `sort:${Sort}` | `home:${Habitat}` | "time:night" | "time:dawn";

/** Kitchen staples that go in a pot as well as what is gathered, caught and butchered. */
const STAPLES = new Set(["loaf_of_bread", "wedge_of_cheese"]);

/** Can it go in the pot? Foraged goods, fish, raw meat, bread and cheese. */
export function isIngredient(id: string): boolean {
  const d = ITEMS[id];
  if (!d || d.dish || d.boon || d.bait) return false;
  return !!d.forage || sortOf(d) === "fish" || sortOf(d) === "meat" || STAPLES.has(id);
}

/** A colour's name, from an item's tint. */
export function hueOf(tint: string): Hue {
  const n = parseInt(tint.slice(1, 7), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max !== min) {
    h = max === r ? ((g - b) / (max - min)) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4;
    h = (h * 60 + 360) % 360;
  }
  if (l < 0.3) return "dark";
  if (s < 0.2) return l > 0.62 ? "white" : l < 0.4 ? "dark" : "brown";
  if (l > 0.8) return "white";
  if (h >= 18 && h < 50 && (l < 0.5 || s < 0.45)) return "brown";
  if (h < 15 || h >= 335) return "red";
  if (h < 42) return "orange";
  if (h < 70) return "yellow";
  if (h < 165) return "green";
  if (h < 255) return "blue";
  return "purple";
}

/** Goods only found at some hours: gathered by night, or at dawn. A fish that bites only by
 *  night, or only at dawn, counts too (a big one or a smoked one as the fish). */
function timeOf(id: string): "night" | "dawn" | null {
  const f = FISH.find((x) => x.id === id || `smoked_${x.id}` === id || `prime_${x.id}` === id);
  if (f?.when?.length === 1 && (f.when[0] === "night" || f.when[0] === "dawn")) return f.when[0];
  for (const p of Object.values(PLANTS)) {
    for (const q of p.parts) {
      if (q.item !== id || !q.hours) continue;
      const [from] = q.hours;
      return from >= 3 && from < 6 ? "dawn" : "night";
    }
  }
  return null;
}

const signCache = new Map<string, Sign[]>();

/** What anyone can see of an ingredient: its colour, its sort, where it grows, and when. */
export function signsOf(id: string): Sign[] {
  const hit = signCache.get(id);
  if (hit) return hit;
  const d = ITEMS[id];
  const out: Sign[] = [];
  if (d && isIngredient(id)) {
    out.push(`hue:${hueOf(d.tint)}`);
    const sort = sortOf(d) === "fish" || sortOf(d) === "meat" || FORAGE_ITEMS[id] ? sortOf(d) : null;
    if (sort) out.push(`sort:${sort as Sort}`);
    const home = HABITAT[id] ?? (sortOf(d) === "fish" ? "water" : undefined);
    if (home) out.push(`home:${home}`);
    const t = timeOf(id);
    if (t) out.push(`time:${t}`);
  }
  signCache.set(id, out);
  return out;
}

const SIGN_WORD: Record<string, string> = {
  "sort:herb": "a herb", "sort:flower": "a flower", "sort:berry": "a berry", "sort:root": "a root", "sort:mushroom": "a fungus",
  "sort:sap": "a sap", "sort:nut": "a nut or seed", "sort:bark": "a bark", "sort:fish": "a fish", "sort:meat": "meat",
  "home:wayside": "by the wayside", "home:water": "by water", "home:hedge": "in the hedges", "home:tree": "from a tree",
  "home:deadwood": "on dead wood", "time:night": "by night", "time:dawn": "at dawn",
};

/** A sign in a word or two, for a list: "red", "a sap", "by water". */
export function signWord(s: Sign): string {
  return s.startsWith("hue:") ? s.slice(4) : SIGN_WORD[s] ?? s;
}

/** What folk call the things with a sign, as they would say it: "anything red", "saps and
 *  resins", "what grows by water". */
const SIGN_PHRASE: Record<string, string> = {
  "sort:herb": "leaves and herbs", "sort:flower": "flowers", "sort:berry": "berries", "sort:root": "roots", "sort:mushroom": "mushrooms",
  "sort:sap": "saps and resins", "sort:nut": "nuts and seeds", "sort:bark": "bark", "sort:fish": "fish", "sort:meat": "meat",
  "home:wayside": "what grows by the wayside", "home:water": "what grows by water", "home:hedge": "what grows in the hedgerows",
  "home:tree": "what the trees give", "home:deadwood": "what grows on dead wood", "time:night": "what is gathered by night",
  "time:dawn": "what is gathered at dawn",
};
export function signPhrase(s: Sign): string {
  return s.startsWith("hue:") ? `anything ${s.slice(4)}` : SIGN_PHRASE[s] ?? s;
}

// ------------------------------------------------------------------ the world's lore

/** Which colours and which other signs suit each virtue; the seed picks one of each. */
const HUE_POOL: Record<Virtue, Hue[]> = {
  fire: ["red", "orange"],
  frost: ["blue", "white"],
  vigour: ["green", "red", "yellow"],
  mind: ["purple", "blue", "white"],
  strength: ["brown", "red", "dark"],
  swiftness: ["yellow", "white", "green"],
  warding: ["brown", "green", "dark"],
  shadow: ["dark", "purple"],
};
const NATURE_POOL: Record<Virtue, Sign[]> = {
  fire: ["sort:sap", "sort:berry", "home:hedge"],
  frost: ["home:water", "sort:root", "sort:fish"],
  vigour: ["sort:herb", "home:wayside", "sort:flower"],
  mind: ["sort:mushroom", "sort:flower", "time:night"],
  strength: ["sort:meat", "sort:nut", "sort:bark", "home:tree"],
  swiftness: ["sort:fish", "home:water", "home:wayside", "sort:flower"],
  warding: ["sort:bark", "home:tree", "sort:nut", "sort:root"],
  shadow: ["time:night", "home:deadwood", "sort:mushroom", "sort:root"],
};
/** How much of its virtue a sign gives: the night's is strong, being rare. */
const SIGN_WEIGHT: Partial<Record<Sign, number>> = { "time:night": 2 };
/** Goods worth this many copper or more are rare, and hold their virtues half again as strongly.
 *  Fish are priced for the time they take to land, so a fish is rare by the Fishing level it
 *  bites from instead (smoked eel as an eel). */
const RARE_VALUE = 12;
/** Meat is priced by the size of the beast, so only a prime cut of good game or stock is rare. */
const RARE_MEAT_VALUE = 22;
const RARE_FISH_LEVEL = 14;
const RARE_SCALE = 1.5;

/** Is a good rare: dear, or a fish that only bites for a practised hand? */
function rare(id: string): boolean {
  const d = ITEMS[id];
  if (!d) return false;
  if (sortOf(d) === "meat") return d.value >= RARE_MEAT_VALUE;
  if (sortOf(d) !== "fish") return d.value >= RARE_VALUE;
  const f = FISH.find((x) => x.id === id || `smoked_${x.id}` === id || `prime_${x.id}` === id);
  return !!f && f.min >= RARE_FISH_LEVEL;
}
/** Some goods hold a little of a virtue none of their signs explain (the seed's whim). */
const QUIRK_CHANCE = 0.25;
const QUIRK = 0.5;

/** Each virtue's two signs in this world. */
export type Lore = Record<Virtue, { hue: Sign; nature: Sign }>;

/** A small seeded random number generator (mulberry32): the same seed, the same numbers. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(xs: T[], rnd: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Gives each virtue one sign of its pool, no two the same (a search, the seed choosing the
 *  order things are tried in). */
function assign<S>(pools: Record<Virtue, S[]>, rnd: () => number): Record<Virtue, S> {
  const order = shuffled(VIRTUE_IDS, rnd);
  const choice = Object.fromEntries(order.map((v) => [v, shuffled(pools[v], rnd)])) as Record<Virtue, S[]>;
  const got = {} as Record<Virtue, S>;
  const used = new Set<S>();
  const go = (i: number): boolean => {
    if (i === order.length) return true;
    const v = order[i];
    for (const s of choice[v]) {
      if (used.has(s)) continue;
      used.add(s);
      got[v] = s;
      if (go(i + 1)) return true;
      used.delete(s);
    }
    return false;
  };
  if (!go(0)) throw new Error("recipes: the virtues' sign pools cannot all be filled");
  return got;
}

const loreCache = new Map<number, Lore>();

/** This world's lore: each virtue's colour and other sign. */
export function loreOf(seed: number): Lore {
  let l = loreCache.get(seed);
  if (l) return l;
  const rnd = seeded(seed ^ 0x51ed);
  const hues = assign(HUE_POOL, rnd);
  const natures = assign(NATURE_POOL, rnd);
  l = Object.fromEntries(VIRTUE_IDS.map((v) => [v, { hue: `hue:${hues[v]}` as Sign, nature: natures[v] }])) as Lore;
  loreCache.set(seed, l);
  return l;
}

/** What someone says of a virtue: "anything red" (its colour) or "saps and resins". */
export function lorePhrase(seed: number, v: Virtue, half: "hue" | "nature"): string {
  return signPhrase(loreOf(seed)[v][half]);
}

/** A string's hash, to give each ingredient its own draw from the seed. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const virtueCache = new Map<string, Partial<Record<Virtue, number>>>();

/** The virtues an ingredient holds in this world. */
export function virtuesOf(seed: number, id: string): Partial<Record<Virtue, number>> {
  const key = `${seed}|${id}`;
  const hit = virtueCache.get(key);
  if (hit) return hit;
  const lore = loreOf(seed);
  const out: Partial<Record<Virtue, number>> = {};
  const signs = signsOf(id);
  for (const v of VIRTUE_IDS) {
    for (const s of [lore[v].hue, lore[v].nature]) if (signs.includes(s)) out[v] = (out[v] ?? 0) + (SIGN_WEIGHT[s] ?? 1);
  }
  const rnd = seeded(seed ^ hash(id));
  if (signs.length && rnd() < QUIRK_CHANCE) {
    const v = VIRTUE_IDS[Math.floor(rnd() * VIRTUE_IDS.length)];
    out[v] = (out[v] ?? 0) + QUIRK;
  }
  if (rare(id)) for (const v of Object.keys(out) as Virtue[]) out[v]! *= RARE_SCALE;
  virtueCache.set(key, out);
  return out;
}

// ------------------------------------------------------------------ the kitchen

/** Poisonous: no cook puts them in a pot to eat. */
const TOXIC = new Set([
  "hemlock_root", "foxglove_leaf", "fairy_thimble_bells", "yew_berries", "fly_agaric_cap", "holly_berries", "bluebell_bulb",
  "spindle_berries", "crowfoot_sap", "buttercup_petals", "box_leaves", "poppy_milk",
  "lily_of_the_valley_bells", "corncockle_petals", "corncockle_seed", "pasqueflower", "truelove_berry", "dwale_berries", "dwale_root",
]);
/** Fare that is not what its sort suggests. */
const FARE: Record<string, Fare | null> = {
  wild_oats: "grain", slippery_elm_bark: "grain", loaf_of_bread: "bread", wedge_of_cheese: "cheese",
  field_maple_sap: "sweet", birch_sap: "sweet", flame_maple_sap: "sweet", clover_blossom: "sweet", lime_blossom: "sweet",
  crab_apples: "fruit", haws: "fruit", rose_hips: "fruit",
  cow_parsley_seed: "green", blessed_thistle_seed: "green", beechnuts: "nut", hazelnuts: "nut", acorns: "nut", ash_keys: "green",
  bulrush_root: "root", arrowhead_tuber: "root", dandelion_root: "root",
  // Not food, though gathered with it.
  nettle_fibre: null, thistle_down: null, cattail_fluff: null, rush_pith: null, horsetail_stems: null, pine_resin: null,
  tinder_fungus: null, birch_polypore: null, turkey_tail_bracket: null, ghostlight_cap: null, oak_gall: null, brandy_bottle_seedhead: null,
  four_leaf_clover: null, white_heather_sprig: null, fern_seed: null, wishing_clock_seeds: null, witchwood_twig: null,
  elder_mothers_bark: null, winter_berry_root: null, hags_taper_spike: null, flag_iris_root: null, water_lily_root: null, cushion_moss: null,
  dewmoss: null, mullein_leaf: null, yellow_dock_root: null, kingcup_petals: null,
  fatwood: null, sundew: null, sea_pinks: null, harebells: null, valerian_root: null, valerian_flowers: null,
  marsh_orchid: null, roseroot: null, cowslip_root: null, meadowsweet: null, bladderwrack: null,
  fat_hen_seed: "grain", cowslips: "sweet",
};
const SORT_FARE: Partial<Record<string, Fare>> = {
  meat: "meat", fish: "fish", root: "root", herb: "green", flower: "green", berry: "fruit", nut: "nut", mushroom: "fungus",
};

/** What an ingredient counts as in the kitchen; null if it is no food, or poison. */
export function fareOf(id: string): Fare | null {
  if (TOXIC.has(id)) return null;
  if (id in FARE) return FARE[id];
  const d = ITEMS[id];
  return (d && SORT_FARE[sortOf(d)]) ?? null;
}

export function isToxic(id: string): boolean {
  return TOXIC.has(id);
}

// ------------------------------------------------------------------ mixing

export type Outcome =
  | { ok: true; item: string; qty: number; virtue?: Virtue; tier?: Tier; dish?: string }
  | { ok: false; why: string };

/** Enough of a virtue to make a potion, and how far it must outweigh the next strongest. */
const BREW_LEAST = 3;
const BREW_OVER = 2;
/** The most of a virtue for a thin potion, and for a plain one; more is strong. */
const TIER_UP: [number, number] = [4.5, 6.5];

/** A pot's key: the mode and its ingredients, sorted (the same mix, whatever the order). */
export function recipeKey(mode: Mode, items: string[]): string {
  return `${mode}:${[...items].sort().join("+")}`;
}

/** A known dish's key in the journal: one for the dish, whatever it was made with. */
export function dishKey(dish: string): string {
  return `dish:${dish}`;
}

/** Where the journal keeps a mix that made something: a dish by its pattern, a potion by its
 *  ingredients. */
export function madeKey(mode: Mode, items: string[], result: string): string {
  const d = mode === "cook" ? dishOf(result) : null;
  return d ? dishKey(d) : recipeKey(mode, items);
}

/** The virtues of a whole pot, added up. */
export function potVirtues(seed: number, items: string[]): Partial<Record<Virtue, number>> {
  const out: Partial<Record<Virtue, number>> = {};
  for (const id of items) for (const [v, n] of Object.entries(virtuesOf(seed, id)) as [Virtue, number][]) out[v] = (out[v] ?? 0) + n;
  return out;
}

/** What a pot makes, or why it makes nothing. */
export function mix(seed: number, mode: Mode, items: string[]): Outcome {
  if (items.length < POT_MIN) return { ok: false, why: "It takes at least two things." };
  if (items.length > POT_MAX) return { ok: false, why: "The pot holds four things at most." };
  const odd = items.find((id) => !isIngredient(id));
  if (odd) return { ok: false, why: `${ITEMS[odd]?.name ?? odd} has no place in a pot.` };
  return mode === "brew" ? brew(seed, items) : cook(items);
}

function brew(seed: number, items: string[]): Outcome {
  const sum = potVirtues(seed, items);
  const ranked = (Object.entries(sum) as [Virtue, number][]).sort((a, b) => b[1] - a[1]);
  if (!ranked.length || ranked[0][1] < 1) return { ok: false, why: "It simmers down to brown water that tastes of nothing much. Whatever it was meant to hold, there is none in it." };
  const [v, n] = ranked[0];
  if (ranked.length > 1 && n < BREW_OVER * ranked[1][1]) {
    const others = ranked.slice(1, 3).map(([o]) => VIRTUES[o].name.toLowerCase());
    return { ok: false, why: `It curdles and stinks: the virtues in it fight one another (${[VIRTUES[v].name.toLowerCase(), ...others].join(", ")}). It wants fewer kinds of thing, or more of one.` };
  }
  if (n < BREW_LEAST) return { ok: false, why: `There is a little ${VIRTUES[v].name.toLowerCase()} in it, but not enough to take: it fades as it cools. It wants more of the same.` };
  const tier: Tier = n < TIER_UP[0] ? 1 : n < TIER_UP[1] ? 2 : 3;
  return { ok: true, item: potionId(v, tier), qty: 1, virtue: v, tier };
}

function cook(items: string[]): Outcome {
  const bad = items.find((id) => isToxic(id));
  if (bad) return { ok: false, why: `Whoever ate that would sicken: ${ITEMS[bad].name} is poison. You throw it out.` };
  const fares = items.map(fareOf);
  const none = items.find((_, i) => fares[i] === null);
  if (none) return { ok: false, why: `Nobody could eat that: ${ITEMS[none].name} is no food. It is spoiled.` };
  for (const [id, d] of Object.entries(DISHES)) {
    if (items.length < (d.least ?? POT_MIN)) continue;
    if (d.only && !(fares as Fare[]).every((f) => d.only!.includes(f))) continue;
    const pick = fillNeeds(d, items);
    if (!pick) continue;
    const prime = pick.some((i) => isPrime(items[i])) && ITEMS[`prime_${id}`];
    return { ok: true, item: prime ? `prime_${id}` : id, qty: d.makes, dish: id };
  }
  return { ok: false, why: "It doesn't come together as anything: a sorry mess that even the dogs would leave." };
}

// ------------------------------------------------------------------ dishes' needs

const isPrime = (id: string) => id.startsWith("prime_") && !!ITEMS[id.slice(6)];
const baseOf = (id: string) => (isPrime(id) ? id.slice(6) : id);

/** Does a thing answer one of a dish's needs: its fare, its group, or the very thing (a prime
 *  cut or a big fish counts as the plain one)? */
export function meets(id: string, need: string): boolean {
  if ((FARES as string[]).includes(need)) return fareOf(id) === need;
  const g = DISH_GROUPS[need];
  return g ? g.items.includes(baseOf(id)) : baseOf(id) === need;
}

/** A dish's needs one by one ("meat", "meat", "grain"). */
function slotsOf(d: DishDef): string[] {
  return Object.entries(d.needs).flatMap(([k, n]) => Array<string>(n).fill(k));
}

/** Which of a pot's things fill a dish's needs, a different one each, by index; null if they
 *  can't all be filled. Prime things are tried first, so a prime cut fills a need if it can. */
function fillNeeds(d: DishDef, items: string[]): number[] | null {
  const slots = slotsOf(d);
  if (slots.length > items.length) return null;
  const order = items.map((_, i) => i).sort((a, b) => Number(isPrime(items[b])) - Number(isPrime(items[a])));
  const used = new Set<number>();
  const pick: number[] = [];
  const go = (s: number): boolean => {
    if (s === slots.length) return true;
    for (const i of order) {
      if (used.has(i) || !meets(items[i], slots[s])) continue;
      used.add(i);
      pick.push(i);
      if (go(s + 1)) return true;
      used.delete(i);
      pick.pop();
    }
    return false;
  };
  return go(0) ? pick : null;
}

const FARE_WORD: Record<Fare, string> = {
  meat: "any meat", fish: "any fish", root: "any root", green: "any green", fruit: "any fruit", nut: "any nut",
  grain: "any grain", fungus: "any mushroom", sweet: "anything sweet", bread: "bread", cheese: "cheese",
};
const FARE_PLURAL: Record<Fare, string> = {
  meat: "meat", fish: "fish", root: "roots", green: "greens", fruit: "fruit", nut: "nuts",
  grain: "grain", fungus: "mushrooms", sweet: "sweet things", bread: "bread", cheese: "cheese",
};

/** A need in words: "any meat", "any shellfish", "Venison". */
export function needWord(need: string): string {
  if ((FARES as string[]).includes(need)) return FARE_WORD[need as Fare];
  if (DISH_GROUPS[need]) return `any ${DISH_GROUPS[need].name}`;
  return ITEMS[need]?.name ?? need;
}

/** Is a need a thing by name (not a fare or a group)? */
export function needIsItem(need: string): boolean {
  return !(FARES as string[]).includes(need) && !DISH_GROUPS[need] && !!ITEMS[need];
}

/** A dish's needs, each with how many. */
export function dishNeeds(dish: string): { need: string; n: number }[] {
  return Object.entries(DISHES[dish]?.needs ?? {}).map(([need, n]) => ({ need, n }));
}

/** What a dish takes, in words: "Venison, any grain"; "any meat ×2, any grain";
 *  "any fruit ×2 · only fruit and sweet things"; "any meat, any root, and one more". */
export function patternText(dish: string): string {
  const d = DISHES[dish];
  if (!d) return "";
  const parts = dishNeeds(dish).map(({ need, n }) => `${needWord(need)}${n > 1 ? ` ×${n}` : ""}`);
  const more = (d.least ?? 0) - slotsOf(d).length;
  if (more > 0) parts.push(`${more === 1 ? "one more" : `${more} more`}${d.only ? "" : " of anything"}`);
  let out = parts.join(", ");
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (d.only) {
    const w = d.only.map((f) => FARE_PLURAL[f]);
    out += ` · nothing but ${w.length > 1 ? `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}` : w[0]}`;
  }
  return out;
}

/** Does a thing answer one of a dish's needs? (For the almanac: the dishes a thing goes in.) */
export function dishTakes(dish: string, id: string): boolean {
  return Object.keys(DISHES[dish]?.needs ?? {}).some((need) => meets(id, need));
}

/** The needs of a dish that nothing to hand fills (`have`: how many of each), in words. */
export function lacking(dish: string, have: Map<string, number>): string[] {
  const d = DISHES[dish];
  if (!d) return [];
  const left = new Map(have);
  const out: string[] = [];
  // Things by name first, then groups, then fares: the narrow needs take their pick first.
  const rank = (s: string) => (needIsItem(s) ? 0 : DISH_GROUPS[s] ? 1 : 2);
  for (const s of [...slotsOf(d)].sort((a, b) => rank(a) - rank(b))) {
    const id = [...left.keys()].find((x) => (left.get(x) ?? 0) > 0 && !isToxic(x) && meets(x, s));
    if (id) left.set(id, left.get(id)! - 1);
    else out.push(needWord(s));
  }
  return [...new Set(out)];
}

/** A pot that makes a dish from what is to hand (`have`: how many of each), trying the things
 *  in `prefer` first. `items` is null if none will do: `lack` names the needs nothing to hand
 *  fills (empty when everything is there but makes something else first). */
export function potFor(dish: string, have: Map<string, number>, prefer: string[] = []): { items: string[] | null; lack: string[] } {
  const d = DISHES[dish];
  if (!d) return { items: null, lack: [] };
  const slots = slotsOf(d);
  const extra = Math.max(0, (d.least ?? POT_MIN) - slots.length, POT_MIN - slots.length);
  const rank = (id: string) => (prefer.includes(id) ? 0 : isPrime(id) ? 2 : 1);
  const ids = [...have.keys()].filter((id) => isIngredient(id) && fareOf(id) !== null && !isToxic(id))
    .sort((a, b) => rank(a) - rank(b) || (have.get(b) ?? 0) - (have.get(a) ?? 0) || a.localeCompare(b));
  const lack = slots.filter((s) => !ids.some((id) => meets(id, s))).map(needWord);
  if (lack.length) return { items: null, lack: [...new Set(lack)] };
  // The extra things: more of what is needed if there is, else anything the dish allows.
  const extras = ids.filter((id) => (!d.only || d.only.includes(fareOf(id)!)));
  const extrasSorted = [...extras].sort((a, b) => Number(slots.some((s) => meets(b, s))) - Number(slots.some((s) => meets(a, s))));
  const pot: string[] = [];
  const left = new Map(have);
  let tries = 0;
  const go = (s: number): boolean => {
    if (++tries > 4000) return false;
    const total = slots.length + extra;
    if (s === total) {
      const o = mix(0, "cook", pot);
      return o.ok && o.dish === dish;
    }
    const cands = s < slots.length ? ids.filter((id) => meets(id, slots[s])) : extrasSorted;
    for (const id of cands) {
      if ((left.get(id) ?? 0) <= 0) continue;
      left.set(id, left.get(id)! - 1);
      pot.push(id);
      if (go(s + 1)) return true;
      pot.pop();
      left.set(id, left.get(id)! + 1);
    }
    return false;
  };
  if (go(0)) return { items: [...pot], lack: [] };
  if (extra && !extras.length) return { items: null, lack: [extra === 1 ? "one more thing" : `${extra} more things`] };
  return { items: null, lack: [] };
}

// ------------------------------------------------------------------ teaching

/** What can be taught: a potion of a virtue ("potion_fire"), or a dish ("hunters_stew"). */
export function teachable(what: string): boolean {
  return what.startsWith("potion_") ? VIRTUE_IDS.includes(what.slice(7) as Virtue) : !!DISHES[what];
}

/** The lowest Foraging level a good is found at (1 for anything not foraged). */
function forageLevel(id: string): number {
  let lo = Infinity;
  for (const p of Object.values(PLANTS)) for (const q of p.parts) if (q.item === id) lo = Math.min(lo, q.min ?? 1);
  return lo === Infinity ? 1 : lo;
}

/** Common things a teacher would use: gathered, not bought (bread, cheese, smoked fish), cheap,
 *  found early, not gathered only at odd hours. */
function common(id: string): boolean {
  const d = ITEMS[id];
  if (!d || !isIngredient(id) || rare(id) || id.startsWith("prime_") || id.startsWith("smoked_") || STAPLES.has(id)) return false;
  return !d.forage || (forageLevel(id) <= 5 && !timeOf(id));
}

/** A recipe someone teaches: a mix that makes `what` in this world (a plain potion where it
 *  can, else any strength), from common things where it can be. Null if there is none (the
 *  check catches it). */
export function teachRecipe(seed: number, what: string): { mode: Mode; items: string[]; result: string } | null {
  const all = Object.keys(ITEMS).filter(isIngredient).sort();
  return findMix(seed, what, all.filter(common)) ?? findMix(seed, what, all);
}

function findMix(seed: number, what: string, pool: string[]): { mode: Mode; items: string[]; result: string } | null {
  const mode: Mode = what.startsWith("potion_") ? "brew" : "cook";
  const rnd = seeded(seed ^ hash(what));
  if (mode === "brew") {
    const v = what.slice(7) as Virtue;
    const holds = pool.filter((id) => (virtuesOf(seed, id)[v] ?? 0) > 0);
    for (const want of [2, 1, 3] as Tier[]) {
      for (let i = 0; i < 2000; i++) {
        const n = POT_MIN + Math.floor(rnd() * (POT_MAX - POT_MIN + 1));
        const items = Array.from({ length: n }, () => holds[Math.floor(rnd() * holds.length)]);
        const o = mix(seed, "brew", items);
        if (o.ok && o.virtue === v && o.tier === want) return { mode, items: items.sort(), result: o.item };
      }
    }
    return null;
  }
  // A dish: each need filled from the pool (a thing named by the dish from anywhere, if the
  // pool lacks it), and any more it wants from what it allows.
  const d = DISHES[what];
  const all = Object.keys(ITEMS).filter((id) => isIngredient(id) && !isPrime(id) && fareOf(id) !== null && !isToxic(id));
  const plain = pool.filter((id) => !isPrime(id));
  const slots = slotsOf(d);
  const cands = slots.map((s) => {
    const c = plain.filter((id) => meets(id, s));
    return c.length ? c : all.filter((id) => meets(id, s));
  });
  const extras = plain.filter((id) => (d.only ? d.only.includes(fareOf(id)!) : slots.some((s) => meets(id, s))));
  const more = Math.max(0, (d.least ?? POT_MIN) - slots.length, POT_MIN - slots.length);
  if (cands.some((c) => !c.length) || (more && !extras.length)) return null;
  for (let i = 0; i < 4000; i++) {
    const items = [...cands.map((c) => c[Math.floor(rnd() * c.length)]), ...Array.from({ length: more }, () => extras[Math.floor(rnd() * extras.length)])];
    const o = mix(seed, "cook", items);
    if (o.ok && o.dish === what) return { mode, items: items.sort(), result: what };
  }
  return null;
}

/** For the map compiler: the lore can be drawn for any seed, and every potion and dish can be
 *  taught in any world. */
export function checkRecipes(seeds = 200): string[] {
  const errs: string[] = [];
  for (let s = 1; s <= seeds; s++) {
    const seed = Math.imul(s, 2654435761) >>> 0;
    try {
      loreOf(seed);
    } catch (e) {
      errs.push(`recipes: seed ${seed}: ${(e as Error).message}`);
      continue;
    }
    if (s > 40) continue;
    for (const v of VIRTUE_IDS) if (!teachRecipe(seed, `potion_${v}`)) errs.push(`recipes: seed ${seed}: no mix makes a ${VIRTUES[v].potion}`);
    for (const d of Object.keys(DISHES)) if (!teachRecipe(seed, d)) errs.push(`recipes: seed ${seed}: no mix makes ${DISHES[d].name}`);
  }
  for (const id of Object.keys(FARE)) if (!ITEMS[id]) errs.push(`recipes: fare for unknown item ${id}`);
  errs.push(...checkDishes());
  for (const id of TOXIC) if (!ITEMS[id]) errs.push(`recipes: unknown poison ${id}`);
  return errs;
}

/** Every dish's needs are real, and every meat, fish and edible plant has a dish of its own. */
function checkDishes(): string[] {
  const errs: string[] = [];
  for (const [g, def] of Object.entries(DISH_GROUPS)) {
    if (ITEMS[g] || (FARES as string[]).includes(g)) errs.push(`recipes: dish group ${g} is also an item or a fare`);
    for (const id of def.items) if (!ITEMS[id] || fareOf(id) === null) errs.push(`recipes: dish group ${g} has ${id}, no food`);
  }
  const named = new Set<string>();
  for (const [id, d] of Object.entries(DISHES)) {
    for (const need of Object.keys(d.needs)) {
      if ((FARES as string[]).includes(need)) continue;
      if (DISH_GROUPS[need]) DISH_GROUPS[need].items.forEach((i) => named.add(i));
      else if (!ITEMS[need] || !isIngredient(need) || fareOf(need) === null) errs.push(`recipes: dish ${id} needs ${need}, which is no food`);
      else named.add(need);
    }
    if (d.only) for (const need of Object.keys(d.needs)) {
      const f = (FARES as string[]).includes(need) ? need : fareOf(DISH_GROUPS[need]?.items[0] ?? need);
      if (!d.only.includes(f as Fare)) errs.push(`recipes: dish ${id} needs ${need}, which its own \`only\` keeps out`);
    }
  }
  for (const id of Object.keys(ITEMS)) {
    if (!isIngredient(id) || isPrime(id) || isToxic(id) || fareOf(id) === null || STAPLES.has(id)) continue;
    const s = sortOf(ITEMS[id]);
    if ((s === "meat" || s === "fish" || FORAGE_ITEMS[id]) && !named.has(id)) errs.push(`recipes: no dish names ${id}`);
  }
  return errs;
}
