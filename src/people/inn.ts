// Inns and taverns: what every innkeeper offers, so each one only writes what is their own.
// An innkeeper's file spreads innOptions(terms) into their hub's options and innNodes(terms)
// into their nodes, sets `lets` to the bed they rent out (once paid for, the player's for good) ("<interior>/<bed id>"), and keeps a
// shop of food and drink with `kinds: ["inn"]`. The terms give the prices and the lines in
// their own voice; the rest (paying, the bed, the trade window) is the same
// everywhere. Maud at the Millbrook Arms is written out by hand, and is the model for these.
//
//   options: [ ...innOptions(TERMS), { text: "Any news?", goto: "gossip" }, ... ],
//   nodes: { ...innNodes(TERMS), hub: { ... }, ... },

import type { Line, Option, TalkNode } from "../talk";

export interface InnTerms {
  /** What their day has them doing where they serve (a stop's `doing`, or its spot's name):
   *  drink, supper and the trade window are only offered there. */
  at: string;
  /** Copper for an ale (heals a little), a hot supper (heals a lot), and the bed (paid once,
   *  then the player's to sleep in any night). */
  ale: number;
  supper: number;
  bed: number;
  /** Hours supper is served (default from three in the afternoon to three in the morning). */
  supperHours?: [number, number];
  /** Opinion at which the bed is free (default 40). */
  freeBed?: number;
  /** Their lines: an ale poured, supper served, the bed offered (where it is), the bed taken,
   *  and where it is again for one who has rented it. */
  say: { ale: Line[]; supper: Line[]; bed: Line[]; let: Line[]; abed: Line[] };
}

/** The innkeeper's hub options: an ale, supper, food and drink to take away, a bed. */
export function innOptions(t: InnTerms): Option[] {
  return [
    { text: `An ale.`, if: { coins: t.ale, at: t.at }, do: { coins: -t.ale, heal: 6, opinion: 2 }, goto: "inn_ale" },
    { text: `A hot supper.`, if: { coins: t.supper, at: t.at, hour: t.supperHours ?? [15, 3] }, do: { coins: -t.supper, heal: 60, opinion: 2 }, goto: "inn_supper" },
    { text: "Food and drink to take with me. (Trade)", shop: true },
    { text: "Is there a bed to be had?", if: { lodged: false }, goto: "inn_bed" },
    { text: "Which bed is mine?", if: { lodged: true }, goto: "inn_abed" },
  ];
}

/** The innkeeper's nodes for those options (ids start "inn_"). */
export function innNodes(t: InnTerms): Record<string, TalkNode> {
  const free = t.freeBed ?? 40;
  const back: Option[] = [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }];
  return {
    inn_ale: { say: t.say.ale, options: back },
    inn_supper: { say: t.say.supper, options: back },
    inn_bed: {
      say: t.say.bed,
      options: [
        { text: "I'll take it, thank you.", if: { opinion: free }, do: { lodge: true, opinion: 1 }, goto: "inn_let" },
        { text: `I'll take it.`, if: { below: free, coins: t.bed }, do: { coins: -t.bed, lodge: true, opinion: 1 }, goto: "inn_let" },
        ...back,
      ],
    },
    inn_let: { say: t.say.let, options: back },
    inn_abed: { say: t.say.abed, options: back },
  };
}
