// What every ingredient is, as anyone can see it: its colour, its kind (leaves, a berry, a fish),
// where it is found, the hours it is found at, how scarce it is, and whether it can be eaten.
// Fish and meat carry tags besides (a salt-water fish, a small fry, game, fowl). Brewing,
// cooking, the almanac and an item's description all read it from here (`attributesOf`).
//
// Most of it follows from data kept elsewhere: a foraged good's sort and habitat (data/forage.ts),
// the hours a plant gives it (data/plants.ts), a fish's waters and hours (data/fish.ts), how many
// of its plants the maps place (data/plant_counts.ts, written by `npm run maps`). The tables in
// data/ingredients.ts say only where that would be wrong or there is nothing to follow from.

import type { DayPart } from "./daytime";
import { type Habitat } from "./forage";
import { FORAGE_ITEMS, HABITAT } from "./data/forage";
import { PLANTS } from "./data/plants";
import { PLANT_COUNTS } from "./data/plant_counts";
import { ITEMS, type Waters, sortOf } from "./rpg";
import { FISH } from "./data/fish";
import { COLOUR, FRUIT, FISH_STEPS, INEDIBLE, KIND, LEAVES, MEAT_TAGS, PARTS, PART_STEPS, PETALS, PLANT_STEPS, POISON, SALT, SCARCITY, SMALL_FRY, SORT_KIND } from "./data/ingredients";

export type Colour = "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "white" | "brown" | "dark";
export const COLOURS: Colour[] = ["red", "orange", "yellow", "green", "blue", "purple", "white", "brown", "dark"];

export type Kind =
  | "leaves" | "herb" | "blossoms" | "petals" | "fruit" | "berry" | "root" | "fungus" | "sap" | "nut" | "bark" | "mineral"
  | "seafood" | "fish" | "meat" | "parts";
export const KINDS: Kind[] = ["leaves", "herb", "blossoms", "petals", "fruit", "berry", "root", "fungus", "sap", "nut", "bark", "mineral", "seafood", "fish", "meat", "parts"];
/** The kinds foraged from the ground: what grows, and minerals (the rest are caught, butchered or
 *  taken from a carcass). */
export const PLANT_KINDS: Kind[] = ["leaves", "herb", "blossoms", "petals", "fruit", "berry", "root", "fungus", "sap", "nut", "bark", "mineral"];

export type { Habitat };
export const HABITATS: Habitat[] = ["wayside", "field", "water", "hedge", "tree", "deadwood", "rock"];

/** 1 common, 2 uncommon, 3 scarce, 4 rare. */
export type Scarcity = 1 | 2 | 3 | 4;
export const SCARCITIES: Scarcity[] = [1, 2, 3, 4];

/** Food; no food (it does nobody harm, but nobody eats it); or poison. */
export type Edible = "edible" | "inedible" | "poison";

export type FishTag = "small_fry" | "salt" | "fresh" | "prime";
export type MeatTag = "game" | "fowl" | "farm" | "prime";

export interface Attributes {
  colour: Colour;
  kind: Kind | null;
  /** Where it is found; null for what is not gathered from a place (meat, parts, bread). */
  home: Habitat | null;
  /** The parts of the day it is found or bites in; empty: at any hour. */
  times: DayPart[];
  scarcity: Scarcity;
  edible: Edible;
  /** A fish's (or shellfish's) tags and the waters it is caught in. */
  fish?: { tags: FishTag[]; waters: Waters[] };
  /** A meat's tags. */
  meat?: MeatTag[];
}

// ------------------------------------------------------------------ words

export const KIND_NAMES: Record<Kind, { one: string; many: string }> = {
  leaves: { one: "leaves", many: "Leaves" }, herb: { one: "a herb", many: "Herbs" }, blossoms: { one: "blossoms", many: "Blossoms" },
  petals: { one: "petals", many: "Petals" }, fruit: { one: "a fruit", many: "Fruit" }, berry: { one: "a berry", many: "Berries" },
  root: { one: "a root", many: "Roots" }, fungus: { one: "a fungus", many: "Fungi" }, sap: { one: "a sap", many: "Saps and resins" },
  nut: { one: "a nut or seed", many: "Nuts and seeds" }, bark: { one: "a bark", many: "Bark and wood" },
  mineral: { one: "a mineral", many: "Minerals" },
  seafood: { one: "seafood", many: "Seafood" }, fish: { one: "a fish", many: "Fish" }, meat: { one: "meat", many: "Meat" },
  parts: { one: "a part", many: "Parts" },
};
export const HABITAT_NAMES: Record<Habitat, string> = {
  wayside: "by the wayside", field: "in the fields", water: "by water", hedge: "in the hedges", tree: "from the trees", deadwood: "on dead wood", rock: "on mountain rock",
};
export const SCARCITY_NAMES: Record<Scarcity, string> = { 1: "Common", 2: "Uncommon", 3: "Scarce", 4: "Rare" };
export const SCARCITY_TINTS: Record<Scarcity, string> = { 1: "#b8b0a0", 2: "#8ac878", 3: "#6aa8e8", 4: "#d890f0" };
export const TIME_NAMES: Record<DayPart, string> = { dawn: "at dawn", day: "by day", dusk: "at dusk", night: "by night" };
export const FISH_TAG_NAMES: Record<FishTag, string> = { small_fry: "small fry", salt: "salt-water", fresh: "fresh-water", prime: "prime" };
export const MEAT_TAG_NAMES: Record<MeatTag, string> = { game: "game", fowl: "fowl", farm: "farm", prime: "prime" };

// ------------------------------------------------------------------ colour

/** A colour's name, from an item's tint. */
export function hueOf(tint: string): Colour {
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

// ------------------------------------------------------------------ kind

const isPrime = (id: string) => id.startsWith("prime_") && !!ITEMS[id.slice(6)];
const baseOf = (id: string) => (isPrime(id) ? id.slice(6) : id.startsWith("smoked_") && ITEMS[id.slice(7)] ? id.slice(7) : id);

function kindOf(id: string): Kind | null {
  const d = ITEMS[id];
  if (!d) return null;
  if (PARTS.has(id)) return "parts";
  if (FORAGE_ITEMS[id]) {
    if (KIND[id]) return KIND[id];
    if (LEAVES.has(id)) return "leaves";
    if (PETALS.has(id)) return "petals";
    if (FRUIT.has(id)) return "fruit";
    return SORT_KIND[sortOf(d)] ?? null;
  }
  const s = sortOf(d);
  return s === "fish" ? "fish" : s === "meat" ? "meat" : null;
}

// ------------------------------------------------------------------ eating

function edibleOf(id: string, kind: Kind | null): Edible {
  if (POISON.has(id)) return "poison";
  if (INEDIBLE.has(id) || kind === "parts") return "inedible";
  return "edible";
}

// ------------------------------------------------------------------ hours

/** The parts of the day a span of hours [from, to) covers for two hours or more. */
function partsOfHours([from, to]: [number, number]): DayPart[] {
  const span: Record<DayPart, number> = { dawn: 0, day: 0, dusk: 0, night: 0 };
  for (let h = from; h !== to; h = (h + 1) % 24) span[h >= 5 && h < 8 ? "dawn" : h >= 8 && h < 18 ? "day" : h >= 18 && h < 21 ? "dusk" : "night"]++;
  return (Object.keys(span) as DayPart[]).filter((p) => span[p] >= 2);
}

const fishOf = (id: string) => FISH.find((f) => f.id === baseOf(id));

function timesOf(id: string): DayPart[] {
  const f = fishOf(id);
  if (f) return f.when && f.when.length < 4 ? [...f.when] : [];
  const out = new Set<DayPart>();
  let always = false;
  for (const p of Object.values(PLANTS)) {
    for (const q of p.parts) {
      if (q.item !== id) continue;
      if (!q.hours) always = true;
      else partsOfHours(q.hours).forEach((t) => out.add(t));
    }
  }
  return always ? [] : [...out];
}

// ------------------------------------------------------------------ scarcity

/** How plentiful a plant's good is over the island: the plants placed, its share of what each
 *  gives, and the share of the day it can be had. */
function plenty(id: string): number {
  let n = 0;
  for (const [name, p] of Object.entries(PLANTS)) {
    const total = p.parts.reduce((s, q) => s + q.w, 0);
    for (const q of p.parts) {
      if (q.item !== id) continue;
      const hours = q.hours ? (q.hours[1] - q.hours[0] + 24) % 24 || 24 : 24;
      n += (PLANT_COUNTS[name] ?? 0) * (q.w / total) * (hours / 24);
    }
  }
  return n;
}
/** The lowest Foraging level a good is found at. */
function forageLevel(id: string): number {
  let lo = Infinity;
  for (const p of Object.values(PLANTS)) for (const q of p.parts) if (q.item === id) lo = Math.min(lo, q.min ?? 1);
  return lo === Infinity ? 1 : lo;
}
/** A plant's good: scarcer the fewer there are and the more skill it takes. The score is about
 *  the log of how many can be had, less a little for each level it waits for. */
export function plantScore(id: string): number {
  return Math.log10(1 + plenty(id)) - 0.09 * (forageLevel(id) - 1);
}
/** A fish: scarcer the later it bites, the fewer the waters it takes, the fewer the hours. */
export function fishScore(id: string): number {
  const f = fishOf(id)!;
  const waters = Object.values(f.where).reduce((s, w) => s + (w ?? 0), 0);
  const hours = f.when?.length ? f.when.length / 4 : 1;
  return Math.log10(1 + waters * hours) - 0.05 * (f.min - 1);
}

const step = (score: number, steps: number[]): Scarcity => (score >= steps[0] ? 1 : score >= steps[1] ? 2 : score >= steps[2] ? 3 : 4);

function scarcityOf(id: string, kind: Kind | null): Scarcity {
  const up = (s: Scarcity): Scarcity => (isPrime(id) ? (Math.min(4, s + 1) as Scarcity) : s);
  if (SCARCITY[id]) return SCARCITY[id];
  if (SCARCITY[baseOf(id)]) return up(SCARCITY[baseOf(id)]);
  if (kind === "parts") {
    const v = ITEMS[id].value;
    return v <= PART_STEPS[0] ? 1 : v <= PART_STEPS[1] ? 2 : v <= PART_STEPS[2] ? 3 : 4;
  }
  if (fishOf(id)) return up(step(fishScore(id), FISH_STEPS));
  if (FORAGE_ITEMS[id]) return step(plantScore(id), PLANT_STEPS);
  return 1;
}

// ------------------------------------------------------------------ fish and meat

function fishAttrs(id: string, kind: Kind | null): Attributes["fish"] {
  if (kind === "seafood") return { tags: ["salt"], waters: ["sea"] };
  const f = fishOf(id);
  if (!f) return undefined;
  const salt = SALT.reduce((s, w) => s + (f.where[w] ?? 0), 0);
  const fresh = Object.entries(f.where).reduce((s, [w, n]) => s + (SALT.includes(w as Waters) ? 0 : n ?? 0), 0);
  const tags: FishTag[] = [salt >= fresh ? "salt" : "fresh"];
  if (SMALL_FRY.has(f.id)) tags.unshift("small_fry");
  if (isPrime(id)) tags.push("prime");
  return { tags, waters: Object.keys(f.where) as Waters[] };
}

// ------------------------------------------------------------------ all of it

/** Things that have attributes: what goes in a pot (or will), and animal parts. */
function hasAttributes(id: string): boolean {
  const d = ITEMS[id];
  if (!d || d.slot || d.dish || d.draught || d.bait) return false;
  return !!d.forage || PARTS.has(id) || ["fish", "meat"].includes(sortOf(d)) || id in SCARCITY;
}

const cache = new Map<string, Attributes | null>();

/** What anyone can see of an ingredient; null for what has none (gear, dishes, potions). */
export function attributesOf(id: string): Attributes | null {
  if (cache.has(id)) return cache.get(id)!;
  let a: Attributes | null = null;
  if (hasAttributes(id)) {
    const d = ITEMS[id];
    const kind = kindOf(id);
    const fish = kind === "fish" || kind === "seafood" ? fishAttrs(id, kind) : undefined;
    const meat = kind === "meat" ? [...(MEAT_TAGS[baseOf(id)] ?? []), ...(isPrime(id) ? (["prime"] as MeatTag[]) : [])] : undefined;
    a = {
      colour: COLOUR[baseOf(id)] ?? hueOf(d.tint),
      kind,
      home: HABITAT[id] ?? (fish ? "water" : null),
      times: timesOf(id),
      scarcity: scarcityOf(id, kind),
      edible: edibleOf(baseOf(id), kind),
      ...(fish ? { fish } : {}),
      ...(meat ? { meat } : {}),
    };
  }
  cache.set(id, a);
  return a;
}

export const isPoison = (id: string) => attributesOf(id)?.edible === "poison";
export const isEdible = (id: string) => attributesOf(id)?.edible === "edible";

/** For the map compiler: the tables name real things, every foraged good has a kind and a
 *  home, and every plant the counts know of is a plant. */
export function checkAttributes(): string[] {
  const errs: string[] = [];
  const tables: [string, Iterable<string>][] = [
    ["COLOUR", Object.keys(COLOUR)], ["LEAVES", LEAVES], ["PETALS", PETALS], ["FRUIT", FRUIT], ["KIND", Object.keys(KIND)],
    ["PARTS", PARTS], ["POISON", POISON], ["INEDIBLE", INEDIBLE], ["SCARCITY", Object.keys(SCARCITY)], ["MEAT_TAGS", Object.keys(MEAT_TAGS)],
  ];
  for (const [name, ids] of tables) for (const id of ids) if (!ITEMS[id]) errs.push(`attributes: ${name} names unknown item ${id}`);
  for (const id of SMALL_FRY) if (!FISH.some((f) => f.id === id)) errs.push(`attributes: SMALL_FRY names unknown fish ${id}`);
  for (const id of Object.keys(FORAGE_ITEMS)) {
    const a = attributesOf(id);
    if (!a?.kind) errs.push(`attributes: ${id} has no kind`);
    if (!a?.home) errs.push(`attributes: ${id} has no habitat`);
  }
  for (const id of Object.keys(MEAT_TAGS)) if (attributesOf(id)?.kind !== "meat") errs.push(`attributes: ${id} has meat tags but is no meat`);
  for (const name of Object.keys(PLANT_COUNTS)) if (!PLANTS[name]) errs.push(`attributes: plant_counts.ts counts ${name}, no plant (run npm run maps)`);
  return errs;
}
