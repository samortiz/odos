// What the gear lists (weapons.ts, armour.ts, jewellery.ts) are made with: the colours gear is
// recoloured in, and the makers that price armour and jewellery and give them their icons.

import type { Charm } from "../gear";
import type { Icon, ItemDef, Look, Slot } from "../rpg";

// ------------------------------------------------------------------ colours
// Four toon bands each, dark to light, for recolouring a material of the explorer's sheets.

export const C = {
  steel: ["#3a4048", "#68707a", "#9aa3ab", "#d6dde2"],
  bright: ["#4a5058", "#8a929a", "#c4ccd2", "#f0f4f6"],
  dark: ["#141519", "#24262c", "#3a3d44", "#5d6068"],
  rust: ["#2e1f1a", "#5e3423", "#88522f", "#a87a52"],
  bronze: ["#3a2410", "#6e4a20", "#a8782e", "#d8aa5a"],
  copper: ["#4a2012", "#8a4426", "#c87848", "#f0b088"],
  mithril: ["#3a5866", "#76a4b6", "#b2dcea", "#f0fcff"],
  gold: ["#5a4a20", "#9a7a2e", "#cda546", "#f2dc8a"],
  blue: ["#1a2a44", "#2e4a70", "#4a6e9a", "#7ea0c8"],
  red: ["#2a0c10", "#4a161c", "#6e2228", "#94403e"],
  crimson: ["#3a0a0a", "#6a1414", "#a02020", "#d04a3a"],
  green: ["#1d2b1c", "#2f4a2c", "#4a6b3e", "#6f8f55"],
  wyvern: ["#2a3018", "#4a5a2a", "#7a8a4a", "#a8b870"],
  bone: ["#5a4e3a", "#8a7c60", "#c4b898", "#eae0c8"],
  glass: ["#2a4a58", "#5a8aa0", "#9fd0e0", "#e4f8ff"],
  obsidian: ["#0e0c14", "#1e1a28", "#342e44", "#56506a"],
  ice: ["#2a3a48", "#4a6a80", "#7aa4c0", "#c4e6f2"],
  ember: ["#3a1408", "#7a2a10", "#c4501c", "#ff9a3c"],
  storm: ["#3a3820", "#6a6630", "#b8b050", "#fff2a0"],
  leather: ["#38222a", "#5b3429", "#80502f", "#a8743f"],
  darkLeather: ["#1a1410", "#2e221a", "#4a3628", "#6a5038"],
  tan: ["#4f4535", "#7a6c52", "#a39475", "#c7b998"],
  ash: ["#4a3a28", "#7a6040", "#a88a60", "#d4b88a"],
  yew: ["#3a1a10", "#6a3420", "#9a5232", "#c47a4a"],
  blackwood: ["#2a2030", "#4a3a56", "#6d5a80", "#9886ab"],
  hazel: ["#3a2418", "#6a4428", "#946238", "#c08a52"],
  troll: ["#2a3226", "#3e4a36", "#5e6e52", "#84947a"],
  ettin: ["#3a2420", "#6a4234", "#a0684c", "#c89474"],
  grey: ["#3a3a3a", "#5e5e5a", "#8a8a84", "#b8b8b0"],
  white: ["#8a8478", "#b8b2a4", "#dcd6c8", "#f4f0e6"],
  purple: ["#2a1a3a", "#4a2e64", "#6e4a90", "#9a78c0"],
  black: ["#121214", "#1e1e22", "#2e2e34", "#46464e"],
  brown: ["#3a2a1e", "#5a4430", "#7a5e44", "#9a7a5a"],
  violet: ["#3a2a5a", "#6a4a9a", "#9a7ad0", "#d8c8ff"],
  jade: ["#0e3a2a", "#1e6a4a", "#3aa070", "#8ae0b0"],
  fen: ["#18261e", "#2a4232", "#44604a", "#64806a"],
  madder: ["#3e1a1c", "#6e2a26", "#9a4030", "#c06444"],
};

/** What every maker takes besides its own arguments. `mag` scales the worth for magic. */
export type Extra = Partial<ItemDef> & { mag?: number };

/** An armour's worth from its defence: about 16 × defence² copper. */
function armourWorth(defense: number): number {
  return Math.max(15, 16 * defense * defense);
}

const ARMOUR_ICON: Partial<Record<Slot, Icon>> = { head: "helm", body: "tunic", hands: "glove", legs: "legs", feet: "boot", off: "shield" };

export function armour(slot: Slot, name: string, defense: number, tint: string, layer: string | undefined, look: Look | undefined, text: string, x: Extra = {}): ItemDef {
  const { mag = 1, ...rest } = x;
  const icon = slot === "body" && layer === "hauberk" ? "mail" : slot === "body" && layer === "breastplate" ? "cuirass" : ARMOUR_ICON[slot]!;
  return {
    name, slot, defense: defense || undefined, icon, tint, layer, look, text,
    value: Math.round(armourWorth(defense) * mag / 5) * 5, ...rest,
  };
}

/** A ring or a neck-piece: not drawn on the explorer (a ring's gem shows at the cape's clasp). */
export function jewel(slot: "ring" | "neck", name: string, value: number, tint: string, charm: Charm | undefined, text: string, x: Partial<ItemDef> = {}): ItemDef {
  return {
    name, slot, value, icon: slot === "ring" ? "ring" : "amulet", tint, charm, text,
    look: slot === "ring" ? { rune: gem(tint) } : undefined, ...x,
  };
}

/** Four bands from a single gem colour, for a ring's clasp. */
export function gem(hex: string): string[] {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const at = (k: number) => `#${rgb.map((v) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, "0")).join("")}`;
  return [at(0.35), at(0.6), at(0.85), at(1.15)];
}

export const blade = (iron: string[], brass?: string[]): Look => (brass ? { iron, brass } : { iron });
export const haft = (iron: string[], wood: string[]): Look => ({ iron, wood });
export const wandLook = (wood: string[], brass: string[]): Look => ({ iron: wood, brass });
