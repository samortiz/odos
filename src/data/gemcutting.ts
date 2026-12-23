// Cutting gems at the table (the rules are in src/gemcut.ts): the chance of it, what comes off, how well it is
// cut, and what practice each stone gives. Shares are of 1.

import type { Gain } from "./skills";

export const GEMCUTTING = {
  /** Seconds to a stone at level 1 (less with practice: PACE). */
  secs: 8,
  /** The chance that a stone is cut and not spoiled: at level 1, more for each level past it, less for each size past the
   *  smallest, less again for the rarer gems (up to `rare`, for a diamond), and kept between `least` and `most`. */
  chance: { base: 0.5, perLevel: 0.01, size: 0.03, rare: 0.1, least: 0.1, most: 0.95 },
  /** A cut stone is a size smaller than the rough. The chance that nothing is lost. */
  whole: { base: 0.38, perLevel: 0.008, most: 0.7 },
  /** How well it is cut: the chance of a fine one, and of a poor one, which falls with practice. */
  fine: { per: 0.01, most: 0.5 } as Gain,
  poor: { base: 0.25, perLevel: 0.01 },
  /** A spoiled stone: the chance that a poor one two sizes smaller is saved from it, if there is a size so small. */
  saved: 1 / 3,
  /** Practice: so much, and a share of the worth of the stone cut (or of the rough one spoiled), up to `most`. */
  practice: { cut: { base: 4, worth: 0.25, most: 40 }, spoiled: { base: 2, worth: 0.15, most: 12 } },
};
