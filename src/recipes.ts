// Cooking and brewing: what goes in the pot, and what comes out. The same in every game.
//
// Every ingredient has attributes anyone can see (attributes.ts): its colour, its kind (leaves, a
// berry, a fish), where it grows, the hours it is found at, how scarce it is, and whether it
// can be eaten.
//
// - Brewing: two to four ingredients against the fixed potion recipes (potions.ts). A recipe
//   asks for a thing by name, or a plant by its attributes ("anything red, any sap"). The
//   narrowest recipe the pot fills wins; three or four things that fill no recipe of their size
//   make the best smaller one they hold, the rest going in as filler. A pot of scarce things
//   comes out a step stronger.
// - Cooking: the same pot against the dishes (dishes.ts), each asking for kinds ("any meat, any
//   root"), tags ("any game"), kitchen classes (grain, something sweet), groups, or the very
//   thing. The first that fits is made. A prime cut or a big fish makes the prime grade.
// What a pot makes (`mix`) is the same whoever makes it. The skill of the cook or brewer comes
// after (`craft`): now and then one more of it, a better grade, or an ingredient left over.
//
// A mix that makes nothing is lost. The journal keeps every recipe that made something by the
// recipe (a dish by its id, a potion by its recipe's id), shown as its pattern ("Venison, any
// grain"; "Anything red, any sap"), and every failure by its ingredients. People teach recipes
// (the `recipe` effect), and hints that point toward them (the `lore` effect, potions.ts HINTS).

import { DISH_GROUPS, type DishDef, FED_KEYS, NEEDS, NEED_KINDS, type NeedClass } from "./dishes";
import { DISHES, DISH_WORTH } from "./data/dishes";
import { COLOURS, HABITATS, HABITAT_NAMES, KIND_NAMES, PLANT_KINDS, SCARCITY_NAMES, type Kind, type Scarcity, attributesOf, hueOf, isEdible, isPoison } from "./attributes";
import { POTION_RECIPES, type PotionRecipe, STRONGER, WRITTEN_RECIPES, type Variant, effectCount, plainVariant, potionId, potionOf, variantsOf } from "./potions";
import { HINTS } from "./data/potion_recipes";
import { POTION_BASES } from "./data/potions";
import { PLANTS } from "./data/plants";
import { CRAFT } from "./data/skills";
import { ITEMS, type SkillId, dishRecipeWorth, gain, sortOf } from "./rpg";
import type { DayPart } from "./daytime";

export type Mode = "cook" | "brew";
/** The skill each is done by. */
export const CRAFT_SKILL = { cook: "cooking", brew: "brewing" } as const satisfies Record<Mode, SkillId>;
/** Fewest and most ingredients in a pot. */
export const POT_MIN = 2;
export const POT_MAX = 4;
export { hueOf };

/** Kitchen staples that go in a pot as well as what is gathered, caught and butchered. */
const STAPLES = new Set(["loaf_of_bread", "wedge_of_cheese"]);

/** Can it go in the pot? Foraged goods, fish, raw meat, animal parts, bread and cheese. */
export function isIngredient(id: string): boolean {
  const d = ITEMS[id];
  if (!d || d.dish || d.draught || d.bait) return false;
  return !!d.forage || sortOf(d) === "fish" || sortOf(d) === "meat" || STAPLES.has(id) || attributesOf(id)?.kind === "parts";
}

const isPrime = (id: string) => id.startsWith("prime_") && !!ITEMS[id.slice(6)];
const baseOf = (id: string) => (isPrime(id) ? id.slice(6) : id);

/** A plant's good (it answers a recipe's slots by its attributes; meat, fish and parts don't). */
const isPlant = (id: string) => (PLANT_KINDS as (Kind | null | undefined)[]).includes(attributesOf(id)?.kind);

// ------------------------------------------------------------------ the kitchen's classes

/** What counts as grain and as something sweet in the kitchen (not a kind: oats are a seed,
 *  elm bark a bark, maple sap a sap). Bread and cheese are themselves. */
const KITCHEN: Record<string, "grain" | "sweet"> = {
  wild_oats: "grain", fat_hen_seed: "grain", slippery_elm_bark: "grain",
  field_maple_sap: "sweet", birch_sap: "sweet", flame_maple_sap: "sweet", clover_blossom: "sweet", lime_blossom: "sweet",
  cowslips: "sweet", woodbine_flowers: "sweet",
};

/** Does a thing answer one of a dish's needs: its kind, its tags, its kitchen class, its group,
 *  or the very thing (a prime cut or a big fish counts as the plain one)? Only food does. */
export function meets(id: string, need: string): boolean {
  if (!isEdible(id)) return false;
  const a = attributesOf(id);
  const b = baseOf(id);
  if ((NEED_KINDS as readonly string[]).includes(need)) return a?.kind === need;
  switch (need) {
    case "game": case "fowl": case "farm": return !!a?.meat?.includes(need);
    case "small_fry": return !!a?.fish?.tags.includes("small_fry");
    case "salt_fish": return a?.kind === "fish" && !!a.fish?.tags.includes("salt");
    case "fresh_fish": return a?.kind === "fish" && !!a.fish?.tags.includes("fresh");
    case "grain": case "sweet": return KITCHEN[b] === need;
    case "bread": return b === "loaf_of_bread";
    case "cheese": return b === "wedge_of_cheese";
  }
  const g = DISH_GROUPS[need];
  return g ? g.items.includes(b) : b === need;
}

const NEED_WORD: Record<NeedClass, [one: string, many: string]> = {
  leaves: ["any leaves", "leaves"], herb: ["any herb", "herbs"], blossoms: ["any blossoms", "blossoms"], petals: ["any petals", "petals"],
  fruit: ["any fruit", "fruit"], berry: ["any berry", "berries"], root: ["any root", "roots"], fungus: ["any mushroom", "mushrooms"],
  nut: ["any nut or seed", "nuts and seeds"], meat: ["any meat", "meat"], fish: ["any fish", "fish"], seafood: ["any shellfish", "shellfish"],
  game: ["any game", "game"], fowl: ["any fowl", "fowl"], farm: ["any farm meat", "farm meat"], small_fry: ["any small fry", "small fry"],
  salt_fish: ["any sea fish", "sea fish"], fresh_fish: ["any river fish", "river fish"],
  grain: ["any grain", "grain"], sweet: ["anything sweet", "sweet things"], bread: ["bread", "bread"], cheese: ["cheese", "cheese"],
};

/** A need in words: "any meat", "any eel", "Venison". */
export function needWord(need: string): string {
  if (NEED_WORD[need as NeedClass]) return NEED_WORD[need as NeedClass][0];
  if (DISH_GROUPS[need]) return `any ${DISH_GROUPS[need].name}`;
  return ITEMS[need]?.name ?? need;
}

/** Is a need a thing by name (not a kind, tag, class or group)? */
export function needIsItem(need: string): boolean {
  return !(NEEDS as string[]).includes(need) && !DISH_GROUPS[need] && !!ITEMS[need];
}

// ------------------------------------------------------------------ potion slots

/** Does a thing fill a potion recipe's slot? Plants by their attributes; anything by name. */
export function fills(id: string, slot: string): boolean {
  const colon = slot.indexOf(":");
  if (colon < 0) return baseOf(id) === slot;
  if (!isPlant(id)) return false;
  const a = attributesOf(id)!;
  const [k, v] = [slot.slice(0, colon), slot.slice(colon + 1)];
  switch (k) {
    case "sort": return a.kind === v;
    case "hue": return a.colour === v;
    case "home": return a.home === v;
    case "time": return a.times.includes(v as DayPart);
    case "scarce": return a.scarcity >= Number(v);
  }
  return false;
}

const SLOT_TIME: Record<string, string> = { dawn: "at dawn", day: "by day", dusk: "at dusk", night: "by night" };

/** A slot in words: "Bear Claw", "any sap", "anything red", "anything from by water". */
export function slotWord(slot: string): string {
  const colon = slot.indexOf(":");
  if (colon < 0) return ITEMS[slot]?.name ?? slot;
  const [k, v] = [slot.slice(0, colon), slot.slice(colon + 1)];
  switch (k) {
    case "sort": return `any ${KIND_NAMES[v as Kind]?.one.replace(/^an? /, "") ?? v}`;
    case "hue": return `anything ${v}`;
    case "home": return `anything ${HABITAT_NAMES[v as keyof typeof HABITAT_NAMES] ?? v}`;
    case "time": return `anything picked ${SLOT_TIME[v] ?? v}`;
    case "scarce": return `anything ${(SCARCITY_NAMES[Number(v) as Scarcity] ?? v).toLowerCase()}${Number(v) < 4 ? " or rarer" : ""}`;
  }
  return slot;
}

/** Things a slot is filled from, for ordering recipes: every brewable thing. */
const brewable = (): string[] => Object.keys(ITEMS).filter((id) => isIngredient(id) && !isPrime(id) && !id.startsWith("smoked_"));

let ordered: PotionRecipe[] | null = null;

/** The recipes, narrowest first: by how many things could fill each slot, multiplied. (Named
 *  things are narrowest; then the rarer attributes.) The order written breaks ties. */
function orderedRecipes(): PotionRecipe[] {
  if (ordered) return ordered;
  const pool = brewable();
  const count = new Map<string, number>();
  const n = (slot: string) => {
    if (!count.has(slot)) count.set(slot, Math.max(1, pool.filter((id) => fills(id, slot)).length));
    return count.get(slot)!;
  };
  const score = (r: PotionRecipe) => r.needs.reduce((s, slot) => s + Math.log(n(slot)), 0);
  ordered = POTION_RECIPES.map((r, i) => ({ r, i, s: score(r) })).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.r);
  return ordered;
}

const RECIPE_BY_ID = new Map(POTION_RECIPES.map((r) => [r.id, r]));
export const potionRecipe = (id: string): PotionRecipe | undefined => RECIPE_BY_ID.get(id);

/** Which of a pot's things fill the slots, a different one each, by index; null if they can't
 *  all be filled. More things than slots may be in the pot: the rest are left over. Prime
 *  things are tried first, so a prime cut fills a slot if it can. */
function fillSlots(slots: string[], items: string[], ok: (id: string, slot: string) => boolean): number[] | null {
  if (slots.length > items.length) return null;
  const order = items.map((_, i) => i).sort((a, b) => Number(isPrime(items[b])) - Number(isPrime(items[a])));
  const used = new Set<number>();
  const pick: number[] = [];
  const go = (s: number): boolean => {
    if (s === slots.length) return true;
    for (const i of order) {
      if (used.has(i) || !ok(items[i], slots[s])) continue;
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

// ------------------------------------------------------------------ mixing

export type Outcome =
  | {
    ok: true; item: string; qty: number;
    /** Where the journal keeps the recipe (dishKey, potionKey). */
    key: string;
    dish?: string;
    /** The potion recipe that made it, its variant (after scarcity), and how many things the
     *  potion does. */
    recipe?: string; variant?: Variant; effects?: number;
  }
  | { ok: false; why: string };

/** Scarcity a pot holds (each thing's steps above common, added up) for its potion to come out
 *  a step stronger. */
export const SCARCE_BUMP = 7;

/** A pot's key: the mode and its ingredients, sorted (the same mix, whatever the order). The
 *  journal keeps failures by it. */
export function recipeKey(mode: Mode, items: string[]): string {
  return `${mode}:${[...items].sort().join("+")}`;
}

/** A known dish's key in the journal: one for the dish, whatever it was made with. */
export function dishKey(dish: string): string {
  return `dish:${dish}`;
}

/** A known potion recipe's key in the journal: one for the recipe, whatever filled it. */
export function potionKey(recipe: string): string {
  return `potion:${recipe}`;
}

/** What a recipe key makes, as the journal shows it: a dish, or a potion recipe's own variant
 *  (a pot of scarce things may have made it stronger). */
export function keyResult(key: string): string | null {
  if (key.startsWith("dish:")) return DISHES[key.slice(5)] ? key.slice(5) : null;
  if (key.startsWith("potion:")) {
    const r = potionRecipe(key.slice(7));
    return r ? potionId(r.makes, r.variant) : null;
  }
  return null;
}

/** What a pot makes, or why it makes nothing. */
export function mix(mode: Mode, items: string[]): Outcome {
  if (items.length < POT_MIN) return { ok: false, why: "It takes at least two things." };
  if (items.length > POT_MAX) return { ok: false, why: "The pot holds four things at most." };
  const odd = items.find((id) => !isIngredient(id));
  if (odd) return { ok: false, why: `${ITEMS[odd]?.name ?? odd} has no place in a pot.` };
  return mode === "brew" ? brew(items) : cook(items);
}

/** How scarce a pot's things are, all told (steps above common). */
function scarcityOf(items: string[]): number {
  return items.reduce((s, id) => s + ((attributesOf(id)?.scarcity ?? 1) - 1), 0);
}

/** The recipe a pot of things makes: the narrowest of their own number, else the narrowest of
 *  fewer, the rest as filler. */
export function brewRecipe(items: string[]): PotionRecipe | null {
  const all = orderedRecipes();
  for (let size = Math.min(items.length, POT_MAX); size >= POT_MIN; size--) {
    for (const r of all) if (r.needs.length === size && fillSlots(r.needs, items, fills)) return r;
  }
  return null;
}

function brew(items: string[]): Outcome {
  const r = brewRecipe(items);
  if (!r) {
    const dead = items.filter((id) => !POTION_RECIPES.some((x) => x.needs.some((s) => fills(id, s))));
    if (dead.length === items.length) return { ok: false, why: "It simmers down to brown water that tastes of nothing much. There is nothing in it a brewer can use." };
    if (dead.length) return { ok: false, why: `It simmers down to nothing: ${[...new Set(dead.map((id) => ITEMS[id].name))].join(" and ")} hold${dead.length === 1 ? "s" : ""} nothing a brewer can use.` };
    return { ok: false, why: "It curdles and stinks: what is in it won't come together. It wants things that go together." };
  }
  let variant = r.variant;
  if (scarcityOf(items) >= SCARCE_BUMP && variantsOf(r.makes).includes(STRONGER[variant])) variant = STRONGER[variant];
  return { ok: true, item: potionId(r.makes, variant), qty: 1, key: potionKey(r.id), recipe: r.id, variant, effects: effectCount(POTION_BASES[r.makes]) };
}

function cook(items: string[]): Outcome {
  const bad = items.find((id) => isPoison(id));
  if (bad) return { ok: false, why: `Whoever ate that would sicken: ${ITEMS[bad].name} is poison. You throw it out.` };
  const none = items.find((id) => !isEdible(id));
  if (none) return { ok: false, why: `Nobody could eat that: ${ITEMS[none].name} is not food. It is spoiled.` };
  for (const [id, d] of Object.entries(DISHES)) {
    if (items.length < (d.least ?? POT_MIN)) continue;
    if (d.only && !items.every((i) => d.only!.some((n) => meets(i, n)))) continue;
    const pick = fillSlots(slotsOf(d), items, meets);
    if (!pick) continue;
    const prime = pick.some((i) => isPrime(items[i])) && ITEMS[`prime_${id}`];
    return { ok: true, item: prime ? `prime_${id}` : id, qty: d.makes, key: dishKey(id), dish: id };
  }
  return { ok: false, why: "It doesn't come together as anything: a sorry mess that even the dogs would leave." };
}

// ------------------------------------------------------------------ skill

/** What a pot came to in someone's hands. */
export interface Crafted {
  item: string;
  /** How many, an extra one among them. */
  qty: number;
  extra: boolean;
  /** It came out a grade better than the pot makes by itself. */
  better: boolean;
  /** An ingredient left over, to go back where it came from. */
  saved: string | null;
}

/** The grade above a thing a pot makes, if there is one: a dish's prime grade, or the next
 *  stronger of a weak or regular potion (a long one is left as it is: strong, it would be
 *  shorter). */
function betterOf(out: Outcome & { ok: true }): string | null {
  if (out.dish) return !isPrime(out.item) && ITEMS[`prime_${out.dish}`] ? `prime_${out.dish}` : null;
  const p = potionOf(out.item);
  if (!p || p.variant === "long" || p.variant === "strong") return null;
  const up = STRONGER[p.variant];
  return variantsOf(p.base).includes(up) ? potionId(p.base, up) : null;
}

/** What a pot of `items` that makes `out` comes to at a level of Cooking or Brewing (CRAFT,
 *  data/skills.ts). `rng` gives numbers from 0 to 1; it is always asked four times. */
export function craft(items: string[], out: Outcome & { ok: true }, level: number, rng: () => number): Crafted {
  const [more, left, which, grade] = [rng(), rng(), rng(), rng()];
  const up = grade < gain(CRAFT.better, level) ? betterOf(out) : null;
  const extra = more < gain(CRAFT.extra, level);
  return {
    item: up ?? out.item, qty: out.qty + (extra ? 1 : 0), extra, better: !!up,
    saved: left < gain(CRAFT.saved, level) ? items[Math.floor(which * items.length)] : null,
  };
}

/** Practice at Cooking or Brewing for a pot: by the worth of what it made, or a little for one
 *  that failed (null). */
export function craftXp(made: { item: string; qty: number } | null): number {
  const p = CRAFT.practice;
  return made ? Math.min(p.most, p.base + p.worth * ITEMS[made.item].value * made.qty) : p.failed;
}

// ------------------------------------------------------------------ patterns

/** A dish's needs one by one ("meat", "meat", "grain"). */
function slotsOf(d: DishDef): string[] {
  return Object.entries(d.needs).flatMap(([k, n]) => Array<string>(n).fill(k));
}

/** A dish's needs, each with how many. */
export function dishNeeds(dish: string): { need: string; n: number }[] {
  return Object.entries(DISHES[dish]?.needs ?? {}).map(([need, n]) => ({ need, n }));
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What a dish takes, in words: "Venison, any grain"; "any meat ×2, any grain";
 *  "any berry ×2 · nothing but berries, fruit and sweet things"; "any meat, any root, and one more". */
export function patternText(dish: string): string {
  const d = DISHES[dish];
  if (!d) return "";
  const parts = dishNeeds(dish).map(({ need, n }) => `${needWord(need)}${n > 1 ? ` ×${n}` : ""}`);
  const more = (d.least ?? 0) - slotsOf(d).length;
  if (more > 0) parts.push(`${more === 1 ? "one more" : `${more} more`}${d.only ? "" : " of anything"}`);
  let out = cap(parts.join(", "));
  if (d.only) {
    const w = d.only.map((f) => NEED_WORD[f][1]);
    out += ` · nothing but ${w.length > 1 ? `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}` : w[0]}`;
  }
  return out;
}

/** What a potion recipe takes, in words: "Anything red, any sap". */
export function slotsText(recipe: string): string {
  const r = potionRecipe(recipe);
  if (!r) return "";
  const n = new Map<string, number>();
  for (const s of r.needs) n.set(s, (n.get(s) ?? 0) + 1);
  return cap([...n].map(([s, k]) => `${slotWord(s)}${k > 1 ? ` ×${k}` : ""}`).join(", "));
}

/** What a journal key's recipe takes, in words (a failure's key: its ingredients). */
export function keyText(key: string, items: string[] = []): string {
  if (key.startsWith("dish:")) return patternText(key.slice(5));
  if (key.startsWith("potion:")) return slotsText(key.slice(7));
  return items.map((i) => ITEMS[i]?.name ?? i).join(", ");
}

/** A recipe key's slots or needs, one each, and whether a thing answers one. */
function keySlots(key: string): { slots: string[]; ok: (id: string, s: string) => boolean; extra: number; allowed: (id: string) => boolean; only?: boolean } | null {
  if (key.startsWith("dish:")) {
    const d = DISHES[key.slice(5)];
    if (!d) return null;
    const slots = slotsOf(d);
    return {
      slots, ok: meets, extra: Math.max(0, (d.least ?? POT_MIN) - slots.length, POT_MIN - slots.length),
      allowed: (id) => isEdible(id) && (!d.only || d.only.some((n) => meets(id, n))), only: !!d.only,
    };
  }
  const r = potionRecipe(key.slice(7));
  return r ? { slots: r.needs, ok: fills, extra: 0, allowed: () => true } : null;
}

/** Does a thing answer one of a dish's needs? (For the almanac: the dishes a thing goes in.) */
export function dishTakes(dish: string, id: string): boolean {
  return Object.keys(DISHES[dish]?.needs ?? {}).some((need) => meets(id, need));
}

/** Might a thing go in a pot that makes a recipe (a journal key)? */
export function goesIn(key: string, id: string): boolean {
  const k = keySlots(key);
  return !!k && isIngredient(id) && k.allowed(id) && (k.slots.some((s) => k.ok(id, s)) || (k.extra > 0 && k.only === true));
}

/** The needs or slots of a recipe that nothing to hand fills (`have`: how many of each), in
 *  words. */
export function lacking(key: string, have: Map<string, number>): string[] {
  const k = keySlots(key);
  if (!k) return [];
  const left = new Map(have);
  const out: string[] = [];
  const word = key.startsWith("dish:") ? needWord : slotWord;
  // Things by name first, then the narrow, then the broad: the narrow take their pick first.
  const reach = (s: string) => [...left.keys()].filter((x) => k.ok(x, s)).length;
  for (const s of [...k.slots].sort((a, b) => reach(a) - reach(b))) {
    const id = [...left.keys()].find((x) => (left.get(x) ?? 0) > 0 && k.ok(x, s));
    if (id) left.set(id, left.get(id)! - 1);
    else out.push(word(s));
  }
  return [...new Set(out)];
}

/** A pot that makes a recipe (a journal key: a dish, or a potion recipe) from what is to hand
 *  (`have`: how many of each), trying the things in `prefer` first. `items` is null if none
 *  will do: `lack` names what nothing to hand fills (empty when everything is there but makes
 *  something else first). */
export function potFor(key: string, have: Map<string, number>, prefer: string[] = []): { items: string[] | null; lack: string[] } {
  const k = keySlots(key);
  if (!k) return { items: null, lack: [] };
  const mode: Mode = key.startsWith("dish:") ? "cook" : "brew";
  const word = mode === "cook" ? needWord : slotWord;
  const rank = (id: string) => (prefer.includes(id) ? 0 : isPrime(id) ? 2 : 1) + (mode === "brew" ? 0.1 * ((attributesOf(id)?.scarcity ?? 1) - 1) : 0);
  const ids = [...have.keys()].filter((id) => isIngredient(id) && k.allowed(id) && (mode === "brew" || !isPoison(id)))
    .sort((a, b) => rank(a) - rank(b) || (have.get(b) ?? 0) - (have.get(a) ?? 0) || a.localeCompare(b));
  const lack = k.slots.filter((s) => !ids.some((id) => k.ok(id, s))).map(word);
  if (lack.length) return { items: null, lack: [...new Set(lack)] };
  // The extra things a dish wants: more of what is needed if there is, else anything it allows.
  const extras = [...ids].sort((a, b) => Number(k.slots.some((s) => k.ok(b, s))) - Number(k.slots.some((s) => k.ok(a, s))));
  const pot: string[] = [];
  const left = new Map(have);
  let tries = 0;
  const total = k.slots.length + k.extra;
  const go = (s: number): boolean => {
    if (++tries > 4000) return false;
    if (s === total) {
      const o = mix(mode, pot);
      return o.ok && o.key === key;
    }
    const cands = s < k.slots.length ? ids.filter((id) => k.ok(id, k.slots[s])) : extras;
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
  if (k.extra && !extras.length) return { items: null, lack: [k.extra === 1 ? "one more thing" : `${k.extra} more things`] };
  return { items: null, lack: [] };
}

// ------------------------------------------------------------------ teaching

/** What can be taught: a potion ("potion_embers": its simplest recipe), one regular or strong
 *  recipe ("potion_embers_strong", "potion_embers_regular_2": WRITTEN_RECIPES), or a dish
 *  ("hunters_stew"). */
export function teachable(what: string): boolean {
  return what.startsWith("potion_") ? !!POTION_BASES[what.slice(7)] || !!WRITTEN_RECIPES[what] : !!DISHES[what];
}

/** The journal key of the one recipe something teaches (a written regular or strong one), or
 *  null where any recipe for it will do (a base, a dish). */
export function teachesKey(what: string): string | null {
  const r = WRITTEN_RECIPES[what];
  return r ? potionKey(r.id) : null;
}

/** The lowest Foraging level a good is found at (1 for anything not foraged). */
function forageLevel(id: string): number {
  let lo = Infinity;
  for (const p of Object.values(PLANTS)) for (const q of p.parts) if (q.item === id) lo = Math.min(lo, q.min ?? 1);
  return lo === Infinity ? 1 : lo;
}

/** Common things a teacher would use: gathered, not bought (bread, cheese, smoked fish), not
 *  scarce, found early, at any hour. */
function common(id: string): boolean {
  const a = attributesOf(id);
  if (!a || !isIngredient(id) || id.startsWith("prime_") || id.startsWith("smoked_") || STAPLES.has(id)) return false;
  return a.scarcity <= 2 && !a.times.length && forageLevel(id) <= 5;
}

/** A recipe someone teaches, with things that make it (from common things where they can):
 *  for a potion, its simplest recipe that common things fill; for a dish, the dish. Null if
 *  there is none (the check catches it). */
export function teachRecipe(what: string): { mode: Mode; key: string; items: string[]; result: string } | null {
  const written = WRITTEN_RECIPES[what];
  if (written) {
    const all = brewable().sort();
    const key = potionKey(written.id);
    const items = sample(key, all.filter(common)) ?? sample(key, all);
    return items ? { mode: "brew", key, items, result: potionId(written.makes, written.variant) } : null;
  }
  if (what.startsWith("potion_")) {
    const base = what.slice(7);
    const mine = POTION_RECIPES.filter((r) => r.makes === base).sort((a, b) => a.needs.length - b.needs.length);
    const all = brewable().sort();
    for (const pool of [all.filter(common), all]) {
      for (const r of mine) {
        const items = sample(potionKey(r.id), pool);
        if (items) return { mode: "brew", key: potionKey(r.id), items, result: potionId(r.makes, r.variant) };
      }
    }
    return null;
  }
  if (!DISHES[what]) return null;
  const all = Object.keys(ITEMS).filter((id) => isIngredient(id) && !isPrime(id) && isEdible(id)).sort();
  const items = sample(dishKey(what), all.filter(common)) ?? sample(dishKey(what), all);
  return items ? { mode: "cook", key: dishKey(what), items, result: what } : null;
}

/** Things from a pool that make a recipe key, tried in a fixed order (the same every time);
 *  a thing a dish names is taken from anywhere if the pool lacks it. */
function sample(key: string, pool: string[]): string[] | null {
  const k = keySlots(key);
  if (!k) return null;
  const mode: Mode = key.startsWith("dish:") ? "cook" : "brew";
  const everything = brewable();
  const cands = k.slots.map((s) => {
    const c = pool.filter((id) => k.ok(id, s) && k.allowed(id));
    return c.length || mode === "brew" ? c : everything.filter((id) => k.ok(id, s) && k.allowed(id));
  });
  // Any more a dish wants: whatever it allows, or more of what it needs.
  const extras = pool.filter((id) => k.allowed(id) && (k.only || k.slots.some((s) => k.ok(id, s))));
  if (cands.some((c) => !c.length) || (k.extra && !extras.length)) return null;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
  for (let i = 0; i < 3000; i++) {
    const items = [...cands.map((c) => c[Math.floor(rnd() * c.length)]), ...Array.from({ length: k.extra }, () => extras[Math.floor(rnd() * extras.length)])];
    const o = mix(mode, items);
    if (o.ok && o.key === key) return items.sort();
  }
  return null;
}

// ------------------------------------------------------------------ checks

/** For the map compiler: the potion recipes and hints are sound, every potion and dish can be
 *  taught, and the dishes' needs are real. */
export function checkRecipes(): string[] {
  const errs: string[] = [];
  errs.push(...checkPotions(), ...checkDishes());
  for (const what of [...Object.keys(POTION_BASES).map((b) => `potion_${b}`), ...Object.keys(WRITTEN_RECIPES), ...Object.keys(DISHES)]) {
    if (!teachRecipe(what)) errs.push(`recipes: nothing makes ${what}, so it cannot be taught`);
  }
  return errs;
}

const DAY_PARTS = ["dawn", "day", "dusk", "night"];

function checkPotions(): string[] {
  const errs: string[] = [];
  const pool = brewable();
  const seen = new Map<string, string>();
  for (const r of POTION_RECIPES) {
    const where = `potion recipe ${r.makes} (${r.needs.join(", ")})`;
    const base = POTION_BASES[r.makes];
    if (!base) { errs.push(`${where}: no potion ${r.makes}`); continue; }
    if (seen.has(r.id)) errs.push(`${where}: the same slots as a ${seen.get(r.id)} recipe`);
    seen.set(r.id, r.makes);
    if (r.needs.length < POT_MIN || r.needs.length > POT_MAX) errs.push(`${where}: ${r.needs.length} slots`);
    for (const s of r.needs) {
      const colon = s.indexOf(":");
      const [k, v] = colon < 0 ? ["item", s] : [s.slice(0, colon), s.slice(colon + 1)];
      const ok = k === "item" ? isIngredient(v)
        : k === "sort" ? (PLANT_KINDS as string[]).includes(v)
        : k === "hue" ? (COLOURS as string[]).includes(v)
        : k === "home" ? (HABITATS as string[]).includes(v)
        : k === "time" ? DAY_PARTS.includes(v)
        : k === "scarce" ? ["2", "3", "4"].includes(v) : false;
      if (!ok) errs.push(`${where}: bad slot ${s} (meat, fish and parts only by name; sorts of plants only)`);
      else if (!pool.some((id) => fills(id, s))) errs.push(`${where}: nothing fills ${s}`);
    }
    // Two things make a weak potion of one effect; three a regular, strong or long one, or a
    // weak blend of two; four a strong one, a strong blend of two, or a weak blend of three.
    const effects = effectCount(base);
    const plain = plainVariant(r.needs.length, effects);
    const allowed: Variant[] = !plain ? [] : effects > 1 || r.needs.length === 2 ? [plain] : r.needs.length === 3 ? ["regular", "strong", "long"] : ["strong", "long"];
    if (!allowed.includes(r.variant)) errs.push(`${where}: ${r.needs.length} things can't make a ${r.variant} potion of ${effects} effect${effects > 1 ? "s" : ""}`);
    if (!variantsOf(r.makes).includes(r.variant)) errs.push(`${where}: ${r.makes} comes in no ${r.variant} variant`);
    if (!sample(potionKey(r.id), pool)) errs.push(`${where}: narrower recipes take every pot that would fill it`);
  }
  for (const [id, b] of Object.entries(POTION_BASES)) {
    const mine = POTION_RECIPES.filter((r) => r.makes === id);
    if (!mine.length) errs.push(`potions: no recipe makes ${id}`);
    if (effectCount(b) === 1 && !mine.some((r) => r.needs.length === 2)) errs.push(`potions: no two-thing recipe makes ${id}`);
    if (!b.charm && !b.heal && !b.me && !b.cures) errs.push(`potions: ${id} does nothing`);
  }
  for (const [id, h] of Object.entries(HINTS)) for (const b of h.about) if (!POTION_BASES[b]) errs.push(`potions: hint ${id} is about unknown potion ${b}`);
  return errs;
}

/** Every dish's needs are real, its good is food's, and every meat, fish and edible plant has
 *  a dish of its own. */
function checkDishes(): string[] {
  const errs: string[] = [];
  for (const [g, def] of Object.entries(DISH_GROUPS)) {
    if (ITEMS[g] || (NEEDS as string[]).includes(g)) errs.push(`recipes: dish group ${g} is also an item or a need`);
    for (const id of def.items) if (!ITEMS[id] || !isEdible(id)) errs.push(`recipes: dish group ${g} has ${id}, no food`);
  }
  for (const id of Object.keys(KITCHEN)) if (!ITEMS[id] || !isEdible(id)) errs.push(`recipes: kitchen class for ${id}, no food`);
  const named = new Set<string>();
  for (const [id, d] of Object.entries(DISHES)) {
    for (const need of Object.keys(d.needs)) {
      // Small fry are a narrow tag: a dish asking for them names each one.
      if (need === "small_fry") Object.keys(ITEMS).filter((i) => meets(i, need)).forEach((i) => named.add(i));
      if ((NEEDS as string[]).includes(need)) continue;
      if (DISH_GROUPS[need]) DISH_GROUPS[need].items.forEach((i) => named.add(i));
      else if (!ITEMS[need] || !isIngredient(need) || !isEdible(need)) errs.push(`recipes: dish ${id} needs ${need}, which is no food`);
      else named.add(need);
    }
    for (const n of d.only ?? []) if (!(NEEDS as string[]).includes(n)) errs.push(`recipes: dish ${id} allows only ${n}, no need`);
    if (d.only) for (const need of Object.keys(d.needs)) {
      const sample = (NEEDS as string[]).includes(need) ? need : null;
      const ok = sample ? d.only.includes(sample as NeedClass) || Object.keys(ITEMS).some((i) => meets(i, need) && d.only!.some((o) => meets(i, o)))
        : [...(DISH_GROUPS[need]?.items ?? [need])].every((i) => d.only!.some((o) => meets(i, o)));
      if (!ok) errs.push(`recipes: dish ${id} needs ${need}, which its own \`only\` keeps out`);
    }
    for (const k of Object.keys(d.fed ?? {})) if (!FED_KEYS.includes(k as keyof typeof d.fed)) errs.push(`recipes: dish ${id} does ${k}, which is no food's good`);
    if (d.mends < 20 || d.mends > 60) errs.push(`recipes: dish ${id} mends over ${d.mends}s (20 to 60)`);
  }
  for (const id of Object.keys(ITEMS)) {
    if (!isIngredient(id) || isPrime(id) || !isEdible(id) || STAPLES.has(id)) continue;
    const kind = attributesOf(id)?.kind;
    if (kind && kind !== "parts" && !named.has(id)) errs.push(`recipes: no dish names ${id}`);
  }
  return errs;
}

// ------------------------------------------------------------------ what a dish is worth

/** The middle of what the things that pass are worth (plain grades only). */
function middleWorth(ok: (id: string) => boolean): number {
  const vals = Object.keys(ITEMS).filter((id) => isIngredient(id) && !isPrime(id) && isEdible(id) && ok(id))
    .map((id) => ITEMS[id].value).sort((a, b) => a - b);
  return vals.length ? vals[Math.floor(vals.length / 2)] : 0;
}

/** What a meal's good is worth before its time (DISH_WORTH.fed). */
function fedWorth(fed: DishDef["fed"]): number {
  let n = 0;
  for (const [k, v] of Object.entries(fed ?? {})) {
    const w = (DISH_WORTH.fed as Record<string, number>)[k] ?? 0;
    n += w * (typeof v === "number" ? v : typeof v === "boolean" ? (v ? 1 : 0)
      : Object.values(v as Record<string, number>).reduce((a, b) => a + b, 0));
  }
  return n;
}

/** What one of a dish is worth, in copper (DISH_WORTH): its ingredients marked up and shared
 *  among what the pot makes, its healing and ME, and its good by how long it lasts. */
export function dishWorth(dish: string): number {
  const d = DISHES[dish];
  let cost = 0;
  for (const [need, n] of Object.entries(d.needs)) cost += n * middleWorth((id) => meets(id, need));
  const more = Math.max(0, (d.least ?? 0) - Object.values(d.needs).reduce((a, b) => a + b, 0));
  if (more) cost += more * middleWorth((id) => !d.only || d.only.some((need) => meets(id, need)));
  const W = DISH_WORTH;
  const worth = (W.markup * cost) / d.makes + W.heal * d.heal + W.me * (d.me ?? 0) + fedWorth(d.fed) * (d.secs / W.fedSecs);
  return Math.max(W.min, Math.round(worth));
}

/** Price every dish, its prime grade and its written recipe, now that ITEMS holds what the
 *  ingredients are worth (dishes.ts makes the items at nothing). */
function priceDishes(): void {
  for (const id of Object.keys(DISHES)) {
    const v = DISHES[id].good ? ITEMS[id].value : dishWorth(id);
    if (!DISHES[id].good) ITEMS[id].value = v;
    if (ITEMS[`prime_${id}`]) ITEMS[`prime_${id}`].value = Math.round(v * DISH_WORTH.prime);
    if (ITEMS[`recipe_${id}`]) ITEMS[`recipe_${id}`].value = dishRecipeWorth(v);
  }
}
priceDishes();
