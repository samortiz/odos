// What a level of Cooking, Brewing and Trading gives, and how practice raises them (the rules are
// `craft` and `craftXp` in recipes.ts, and `buyPrice` and `sellPrice` in talk.ts). Shares are of 1;
// `per` is for each level, `most` the top.

export interface Gain {
  per: number;
  most: number;
}

/** A pot that makes something, by the Cooking or Brewing of whoever stands over it. */
export const CRAFT = {
  /** The chance of one more of what it makes. */
  extra: { per: 0.01, most: 0.25 } as Gain,
  /** The chance that one of its ingredients is left over. */
  saved: { per: 0.008, most: 0.2 } as Gain,
  /** The chance of the better grade, where there is one: the prime dish from plain things, or the
   *  next stronger potion. */
  better: { per: 0.005, most: 0.15 } as Gain,
  /** Practice: so much for a pot, and a share of the worth of what it made, up to `most` in all.
   *  A pot that fails teaches `failed`. */
  practice: { base: 4, worth: 0.25, most: 30, failed: 2 },
};

export const TRADE = {
  /** Off what you pay, and on top of what you are paid, beside what their opinion of you does. */
  share: { per: 0.0015, most: 0.06 } as Gain,
  /** The same from their opinion of you, at its best (OPINION_MAX in talk.ts), and against you at its
   *  worst; in between, in step with it. With the Trading share, small beside the gap between what a
   *  shop asks and pays (ASKS, PAYS in market.ts), so that only a warm friend who trades well makes a
   *  profit buying in one shop and selling in the next. */
  opinion: 0.12,
  /** Practice for each copper of the worth of what you sell. */
  practice: 0.2,
};

/** How much sooner a trade's work is done with practice: `per` off its time for each level past the
 *  first, down to `least` of it (workScale in rpg.ts; the times at level 1 are there too, and for
 *  foraging in forage.ts). */
export const PACE = {
  fishing: { per: 0.02, least: 0.35 },
  woodcutting: { per: 0.02, least: 0.35 },
  mining: { per: 0.02, least: 0.35 },
  smelting: { per: 0.015, least: 0.3 },
  gemcutting: { per: 0.015, least: 0.35 },
  smithing: { per: 0.015, least: 0.35 },
  bowyery: { per: 0.015, least: 0.35 },
  enchanting: { per: 0, least: 1 },
  butchery: { per: 0.025, least: 0.3 },
  skinning: { per: 0.025, least: 0.3 },
  foraging: { per: 0.02, least: 0.4 },
  // Only the company's: a pot of the player's is done at once.
  cooking: { per: 0.02, least: 0.4 },
  brewing: { per: 0.02, least: 0.4 },
};
