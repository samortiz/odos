// How making a thing goes, at the anvil and at the bowyer's bench alike (the rules are in src/making.ts). Shares are of 1.

import type { Quality } from "../made";

/** How well a thing is made: its attack and defence, what the work in it is worth, and the least by which
 *  the roll must beat what was needed (a share of 1) for it. */
export const QUALITIES: Record<Quality, { name: string; times: number; work: number; by: number }> = {
  rough: { name: "Rough", times: 0.9, work: 0.6, by: 0 },
  good: { name: "Good", times: 1, work: 1, by: 0.1 },
  fine: { name: "Fine", times: 1.08, work: 1.5, by: 0.45 },
  masterly: { name: "Masterly", times: 1.15, work: 2.2, by: 0.75 },
};

export const MAKING = {
  /** Each gem set makes it harder: by `base`, and up to `rare` more for a diamond. */
  gem: { base: 3, rare: 3 },
  /** The chance: `base` where the skill's level is the thing's difficulty, `per` more or less for each level above or below. */
  chance: { base: 0.55, per: 0.02, least: 0.05, most: 0.97 },
  /** Seconds at level 1: so many, and more for each point of difficulty (less with practice: PACE). */
  secs: { base: 10, per: 0.8 },
  /** Worth: a share of what the metal and wood in it are, the gems as they are, and so much for each point of difficulty by quality. */
  worth: { stuff: 1.25, work: 4 },
  /** A failure: the share of the metal and of the wood lost, between two ends (of wood, one piece at the least); the chance for each gem
   *  to break; and the share of a batch that comes out all the same. */
  loss: { metal: [0.15, 0.4], wood: [0.25, 0.5], gem: 0.15, batch: 0.25 },
  /** Practice: so much, and more for each point of difficulty; a share of it for a failure. Past `easy` levels above the difficulty
   *  it falls by `fades` a level, to `least` of it. */
  practice: { base: 6, per: 1.6, failed: 0.4, easy: 10, fades: 0.06, least: 0.15 },
  /** Taken apart at the bench: the share of its metal that comes back, and the pieces of wood. */
  apart: { metal: 0.9, wood: 1 },
};
