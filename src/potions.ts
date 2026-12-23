// What brewing makes (recipes.ts has the rules): the potions, each a base (what it does) at a
// strength (a variant), the fixed recipes that make them, and the hints people give that point
// toward the recipes. The same in every game.
//
// - A base does one thing (Embers: blows and arrows burn) or, for a blend, two or three (the
//   Salamander's Draught: fire harms you less, and your blows burn). Its `charm` (gear.ts) is in
//   force while it lasts; `heal`, `me` and `cures` happen at once.
// - Variants: weak, regular, strong, and for some bases long (regular strength, twice as long).
//   Items `potion_<base>_<variant>`.
// - A recipe fills a slot per ingredient (POTION_RECIPES): a thing by name, or a plant by its
//   attributes (attributes.ts): its sort, colour, habitat, hours, or scarcity. Meat, fish and
//   animal parts only by name. Two slots make a weak potion of one effect; three a regular one
//   (or strong, or long), or a weak blend of two; four a strong one, a strong blend of two, or a
//   weak blend of three.
// - Hints (HINTS, data/potion_recipes.ts) are what folk say of it ("red things lean to fire"): true in every game, told
//   with the `lore` effect, kept in the almanac.
//
// The bases are in data/potions.ts, the recipes and hints in data/potion_recipes.ts; this has the
// rules that make items and recipes of them.

import type { Ailment } from "./defs";
import type { Charm } from "./gear";
import type { ItemDef } from "./rpg";
import { POTION_BASES, VARIANT_POWER, VARIANT_SECS, VARIANT_VALUE } from "./data/potions";
import { MORE, PAIRS, PARTS, type Row } from "./data/potion_recipes";

// ------------------------------------------------------------------ bases

/** A potion's strength. Long: regular strength, twice the time. */
export type Variant = "weak" | "regular" | "strong" | "long";
export const VARIANTS: Variant[] = ["weak", "regular", "strong", "long"];
const VARIANT_WORD: Record<Variant, string> = { weak: "Weak ", regular: "", strong: "Strong ", long: "Long " };
/** For setting one potion of a base against another (Hero.drink). */
const VARIANT_RANK: Record<Variant, number> = { weak: 1, regular: 2, long: 2, strong: 3 };
/** One step stronger, for a pot of scarce things (recipes.ts). */
export const STRONGER: Record<Variant, Variant> = { weak: "regular", regular: "strong", strong: "strong", long: "strong" };

/** Where a potion is listed in the almanac. */
export type Family = "Blows" | "Defence" | "Wards" | "Life" | "Magic" | "Cures" | "Blends";
export const FAMILIES: Family[] = ["Blows", "Defence", "Wards", "Life", "Magic", "Cures", "Blends"];

export interface PotionBase {
  /** "Potion of Embers"; a variant's item puts "Weak", "Strong" or "Long" before it. */
  name: string;
  /** A short word for the HUD ("Embers"). */
  short: string;
  family: Family;
  tint: string;
  /** Its look and taste. */
  text: string;
  /** What it does while it lasts, at regular strength. */
  charm?: Charm;
  /** HP and ME restored at once, at regular strength. */
  heal?: number;
  me?: number;
  /** Ailments it ends when drunk. */
  cures?: Ailment[];
  /** It comes long as well (regular strength, twice the time). */
  long?: true;
  /** Worth of a regular one, copper. */
  value: number;
}

/** What drinking a potion does: a charm (gear.ts) for its seconds, and at once its ME (and
 *  the item's `heal`; a `cures` ends ailments). One potion of a `base` is in force at a time:
 *  another of the same base takes its place, unless it is weaker (`strength`) and the first
 *  still running. Potions of other bases add up. */
export interface Draught {
  /** What it is a potion of ("embers"): one of each at a time. */
  base: string;
  /** A short word for the HUD ("Embers"). */
  short: string;
  /** How strong, to set against another of the same base. */
  strength: number;
  charm: Charm;
  secs: number;
  /** ME restored at once. */
  me?: number;
  /** Ailments it ends when drunk. */
  cures?: Ailment[];
}

/** How many things a base does: each harm, resistance, ward and so on is one; healing, ME and
 *  cures are one each (a cure's ward against what it cures is part of the cure). */
export function effectCount(b: PotionBase): number {
  let n = (b.heal ? 1 : 0) + (b.me ? 1 : 0) + (b.cures?.length ? 1 : 0);
  // A cure's ward against what it cures is part of the cure; being held fast and being seized
  // (a grab) are one harm, so a cure of root may ward off grabs too.
  const cured = (kk: string) => b.cures?.includes(kk as Ailment) || (kk === "grab" && b.cures?.includes("root"));
  for (const [k, v] of Object.entries(b.charm ?? {})) {
    if (v && typeof v === "object") n += Object.keys(v).filter((kk) => !(k === "ward" && cured(kk))).length;
    else n++;
  }
  return n;
}

/** A potion's item id. */
export const potionId = (base: string, v: Variant) => `potion_${base}_${v}`;

/** The variants a base comes in: weak, regular and strong, and long if it lasts. */
export function variantsOf(base: string): Variant[] {
  const b = POTION_BASES[base];
  return b.long && b.charm ? VARIANTS : ["weak", "regular", "strong"];
}

/** A potion item's base and variant ("potion_embers_long" → embers, long); null if it is none. */
export function potionOf(item: string): { base: string; variant: Variant } | null {
  const m = /^potion_(.+)_(weak|regular|strong|long)$/.exec(item);
  return m && POTION_BASES[m[1]] ? { base: m[1], variant: m[2] as Variant } : null;
}

/** A charm made stronger or weaker: points stay whole, shares keep two places. In a table
 *  (resist, ward, kinWard) a share is at most whole: a proof stays a proof at any strength, and a
 *  share scaled up to whole or more becomes one. */
export function scaleCharm(c: Charm, k: number): Charm {
  const num = (n: number) => (Number.isInteger(n) ? Math.max(1, Math.round(n * k)) : Math.round(n * k * 100) / 100);
  const share = (n: number) => (n >= 1 ? 1 : Math.min(1, Math.round(n * k * 100) / 100));
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(c)) {
    if (typeof v === "number") out[key] = key === "freeze" ? Math.round(v * k * 10) / 10 : num(v);
    else if (v && typeof v === "object") {
      const shares = key === "resist" || key === "ward" || key === "kinWard";
      out[key] = Object.fromEntries(Object.entries(v as Record<string, number>).map(([kk, n]) => [kk, shares ? share(n) : num(n)]));
    } else out[key] = v;
  }
  return out as Charm;
}

function draughtOf(base: string, v: Variant): Draught {
  const b = POTION_BASES[base];
  const k = VARIANT_POWER[v];
  return {
    base, short: b.short, strength: VARIANT_RANK[v],
    charm: b.charm ? scaleCharm(b.charm, k) : {}, secs: b.charm ? VARIANT_SECS[v] : 0,
    ...(b.me ? { me: Math.round(b.me * k) } : {}), ...(b.cures ? { cures: [...b.cures] } : {}),
  };
}

function potionItems(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const [id, b] of Object.entries(POTION_BASES)) {
    for (const v of variantsOf(id)) {
      out[potionId(id, v)] = {
        name: `${VARIANT_WORD[v]}${b.name}`, stacks: true, icon: "potion", tint: b.tint,
        value: Math.round(b.value * VARIANT_VALUE[v]), draught: draughtOf(id, v),
        ...(b.heal ? { heal: Math.round(b.heal * VARIANT_POWER[v]), instant: true } : {}),
        text: b.text,
      };
    }
  }
  return out;
}

export const POTION_ITEMS: Record<string, ItemDef> = potionItems();

// ------------------------------------------------------------------ recipes

/**
 * A recipe's slot: one ingredient each.
 * - `<item id>`: that very thing (a prime cut or a big fish counts as the plain one);
 * - `sort:<kind>`: a plant of that kind (attributes.ts Kind: leaves, herb, blossoms, petals,
 *   fruit, berry, root, fungus, sap, nut, bark);
 * - `hue:<colour>`, `home:<habitat>`, `time:<day part>` (found then), `scarce:<n>` (scarcity n
 *   or scarcer: 2 uncommon, 3 scarce, 4 rare): a plant with it.
 * Only plants answer a slot by their attributes; meat, fish and parts only by name.
 */
export type Slot = string;

export interface PotionRecipe {
  /** Its slots, sorted and joined by "+": the journal knows a recipe by it. */
  id: string;
  makes: string;
  variant: Variant;
  needs: Slot[];
}

/** The variant a recipe makes unless it says: by its size and how many things its base does. */
export function plainVariant(slots: number, effects: number): Variant | null {
  if (effects === 1) return slots === 2 ? "weak" : slots === 3 ? "regular" : slots === 4 ? "strong" : null;
  if (effects === 2) return slots === 3 ? "weak" : slots === 4 ? "strong" : null;
  if (effects === 3) return slots === 4 ? "weak" : null;
  return null;
}

function parse(row: Row): PotionRecipe {
  const [makes, ...rest] = row;
  const last = rest[rest.length - 1];
  const named = (VARIANTS as string[]).includes(last) ? (last as Variant) : null;
  const needs = named ? rest.slice(0, -1) : rest;
  const base = POTION_BASES[makes];
  const variant = named ?? (base && plainVariant(needs.length, effectCount(base))) ?? "weak";
  return { id: [...needs].sort().join("+"), makes, variant, needs };
}

/** Every potion recipe, in the order written (recipes.ts orders them by how narrow they are). */
export const POTION_RECIPES: PotionRecipe[] = [...PAIRS, ...PARTS, ...MORE].map(parse);

/** The variants whose recipes are written out one by one (WRITTEN_RECIPES). */
const WRITTEN_VARIANTS: Variant[] = ["regular", "strong"];

/**
 * Every regular and strong recipe, by what teaches it: `potion_<base>_<variant>` for the first
 * of its base and variant as written, `potion_<base>_<variant>_2` and on for any more. The
 * `recipe` effect and the `recipe_<id>` items take these as well as a bare base
 * (`potion_embers`: its simplest recipe); docs/cooking.md has where each is found.
 */
function writtenRecipes(): Record<string, PotionRecipe> {
  const out: Record<string, PotionRecipe> = {};
  for (const r of POTION_RECIPES) {
    if (!WRITTEN_VARIANTS.includes(r.variant)) continue;
    const id = `potion_${r.makes}_${r.variant}`;
    let n = 1;
    while (out[n === 1 ? id : `${id}_${n}`]) n++;
    out[n === 1 ? id : `${id}_${n}`] = r;
  }
  return out;
}

export const WRITTEN_RECIPES: Record<string, PotionRecipe> = writtenRecipes();

/** A written recipe's name, as its item shows it: "Strong Embers", "Embers (regular)", with
 *  "another way" for a second of the same. */
export function writtenName(id: string): string {
  const r = WRITTEN_RECIPES[id];
  const b = POTION_BASES[r.makes];
  const more = /_\d+$/.test(id);
  return `${b.name} (${r.variant}${more ? ", another way" : ""})`;
}

// ------------------------------------------------------------------ hints

/** What folk say of brewing, true in every game. `about`: the potions it points toward. Told
 *  with the `lore` effect; the almanac keeps them. */
export interface Hint {
  /** As someone would say it. */
  text: string;
  about: string[];
}

