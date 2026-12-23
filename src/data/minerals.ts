// What comes out of the rocks: the metals (as ore, and smelted into ingots) and the gems (rough,
// and cut), and the items made from them (MINERAL_ITEMS, merged into ITEMS in rpg.ts). Which rock
// gives what is in rocks.ts. Worth is in copper.

import type { ItemDef } from "../rpg";

export type Metal = "copper" | "iron" | "silver" | "gold" | "mithril";
export type Gem = "onyx" | "jasper" | "amethyst" | "opal" | "beryl" | "sapphire" | "emerald" | "ruby" | "diamond";
export type Mineral = Metal | Gem;

export interface MetalDef {
  name: string;
  /** What its ore is counted in, one to an item. */
  unit: string;
  /** Units of ore to an ingot. */
  perIngot: number;
  /** Worth of an ingot, and of one unit of ore. */
  ingot: number;
  ore: number;
  tint: string;
  /** Its ore's words, in the bag. */
  text: string;
}

/** Commonest to rarest. */
export const METALS: Record<Metal, MetalDef> = {
  copper: { name: "Copper", unit: "Pound", perIngot: 1, ingot: 10, ore: 6, tint: "#6fae8e", text: "Green-crusted stone, heavy for its size. Smelted, it runs red." },
  iron: { name: "Iron", unit: "Pound", perIngot: 1, ingot: 14, ore: 8, tint: "#a04e28", text: "Rust-red ore that stains the hands. Every forge wants it." },
  silver: { name: "Silver", unit: "Ounce", perIngot: 1, ingot: 60, ore: 36, tint: "#ccd2d8", text: "Grey ore with a white gleam where it is freshly broken." },
  gold: { name: "Gold", unit: "Grain", perIngot: 120, ingot: 600, ore: 3, tint: "#deb032", text: "A yellow fleck, weighed by the grain. It takes a great many to make anything." },
  mithril: { name: "Mithril", unit: "Grain", perIngot: 240, ingot: 2400, ore: 6, tint: "#aadcee", text: "A blue-white thread no heavier than a hair. The dwarfs dug whole mountains hollow for it." },
};

export interface GemDef {
  name: string;
  /** Worth of a well-cut stone of one carat; a bigger one is worth more by CARAT_POWER. */
  base: number;
  tint: string;
  text: string;
}

/** Commonest to rarest. */
export const GEMS: Record<Gem, GemDef> = {
  onyx: { name: "Onyx", base: 7, tint: "#3a3a46", text: "Black, banded with white." },
  jasper: { name: "Jasper", base: 9, tint: "#b04a26", text: "Brick red, and it takes a polish like glass." },
  amethyst: { name: "Amethyst", base: 13, tint: "#8e56c4", text: "Violet, paler toward the root." },
  opal: { name: "Opal", base: 18, tint: "#d4e0d8", text: "Milky, with every colour moving in it." },
  beryl: { name: "Beryl", base: 24, tint: "#a8dcc4", text: "The green of shallow sea over sand." },
  sapphire: { name: "Sapphire", base: 32, tint: "#3460d0", text: "Deep blue, and cold to the tongue." },
  emerald: { name: "Emerald", base: 40, tint: "#22904e", text: "Green as a leaf with the sun behind it." },
  ruby: { name: "Ruby", base: 50, tint: "#c82a34", text: "Red as a coal, with a light down in it." },
  diamond: { name: "Diamond", base: 85, tint: "#dcf0f8", text: "Clear as water. Nothing else will scratch it." },
};

/** The sizes gems come in, and how often a rough one is of each: the bigger, the rarer. */
export const CARATS = [1, 2, 3, 5, 8, 12] as const;
export const CARAT_ODDS = [100, 50, 25, 10, 3, 1];
/** Worth goes up by this power of the carats. */
export const CARAT_POWER = 1.6;

/** How well a gem is cut, and what that does to its worth. A rough one is worth ROUGH of a good one. */
export const CUTS = { poor: 0.5, good: 1, fine: 1.6 };
export type Cut = keyof typeof CUTS;
export const ROUGH = 0.3;

/** The item id of a cut gem. A good stone of two carats has the plain id ("ruby"), which quests,
 *  shops and chests have always named. */
export function gemId(gem: Gem, carats: number, cut: Cut): string {
  return cut === "good" && carats === 2 ? gem : `${gem}_${carats}_${cut}`;
}
export function roughId(gem: Gem, carats: number): string {
  return `rough_${gem}_${carats}`;
}
export function oreId(metal: Metal): string {
  return `${metal}_ore`;
}
export function ingotId(metal: Metal): string {
  return `${metal}_ingot`;
}

/** Worth to the nearest five, or the nearest one for small things. */
const tidy = (v: number) => Math.max(1, v < 20 ? Math.round(v) : Math.round(v / 5) * 5);
const carat = (n: number) => `${n} Carat${n > 1 ? "s" : ""}`;

function mineralItems(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const [id, m] of Object.entries(METALS) as [Metal, MetalDef][]) {
    out[oreId(id)] = { name: `${m.unit} of ${m.name} Ore`, stacks: true, value: m.ore, icon: "ore", sort: "pouch", tint: m.tint, text: m.text };
  }
  for (const [id, m] of Object.entries(METALS) as [Metal, MetalDef][]) {
    out[ingotId(id)] = { name: `${m.name} Ingot`, stacks: true, value: m.ingot, icon: "ingot", sort: "pouch", tint: id === "copper" ? "#c87848" : id === "iron" ? "#7c8288" : m.tint,
      text: `${m.name}, smelted and cast in a bar.` };
  }
  for (const [id, g] of Object.entries(GEMS) as [Gem, GemDef][]) {
    for (const c of CARATS) {
      const worth = g.base * c ** CARAT_POWER;
      out[roughId(id, c)] = { name: `Rough ${g.name}, ${carat(c)}`, stacks: true, value: tidy(worth * ROUGH), icon: "rough", sort: "pouch", tint: g.tint, text: `${g.text} As it came from the rock: a cutter would find the stone in it.` };
      for (const [cut, k] of Object.entries(CUTS) as [Cut, number][]) {
        const how = cut === "good" ? "" : cut === "fine" ? "Fine " : "Poor ";
        out[gemId(id, c, cut)] = { name: `${how}${g.name}, ${carat(c)}`, stacks: true, value: tidy(worth * k), icon: "gem", sort: "pouch", tint: g.tint,
          text: `${g.text} ${cut === "good" ? "Cleanly cut." : cut === "fine" ? "Cut by a master, every face true." : "Cut a little crooked."}` };
      }
    }
  }
  return out;
}

export const MINERAL_ITEMS: Record<string, ItemDef> = mineralItems();
