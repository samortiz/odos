// Gifts: what giving people things is worth (the rules are in gifts.ts; each person's taste is
// in their own file under people/).

import type { Reaction } from "../gifts";

/** Opinion a gift is worth by how it is taken, before its worth and repeats are counted. */
export const GIFT_OPINION: Record<Reaction, number> = { love: 10, like: 5, neutral: 1, dislike: -4, refuse: -1 };

/** How much a good gift's worth counts: ×`from` for something next to worthless, `perTenfold`
 *  more for each tenfold of its value in copper, up to ×`most`. */
export const GIFT_WORTH = { from: 0.6, perTenfold: 0.3, most: 1.5 };

/** Gifts a person takes from the player in a day (refused ones don't count); the count, and
 *  what repeats are worth, start afresh at midnight. */
export const GIFTS_A_DAY = 3;

/** Opinion at which a person tells the player what they like (their `hint`). */
export const HINT_AT = 15;

/** A gift that raises opinion this much or more has them delighted, not just pleased. */
export const DELIGHTED_AT = 8;
