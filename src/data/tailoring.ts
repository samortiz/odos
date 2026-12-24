// What a tailor makes up for the player out of cloth they bring (src/people/tailor.ts), and for what fee.

export interface Tailored {
  /** What is made (an ITEMS id). */
  item: string;
  /** What it is made of, brought by the player: an item and how many. */
  cloth: [item: string, qty: number];
  /** The cloth as the tailor says it. */
  words: string;
  /** Copper for the making. Making clothes to sell should pay: the best-paying shop on the island gives about
   *  two fifths more for the garment than the fee and what the cloth would have sold for (npm run productstats). */
  fee: number;
}

/** What Rainald in Aldermouth makes. */
export const TAILORED: Tailored[] = [
  { item: "travellers_coat", cloth: ["sheepskin", 3], words: "three sheepskins", fee: 45 },
  { item: "foresters_tunic", cloth: ["nettle_fibre", 12], words: "twelve hanks of nettle fibre", fee: 50 },
  { item: "shadow_hose", cloth: ["spider_silk", 3], words: "three skeins of spider silk", fee: 40 },
  { item: "mages_robe", cloth: ["spider_silk", 6], words: "six skeins of spider silk", fee: 100 },
];
