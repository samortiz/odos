// Inns and taverns: what every innkeeper offers, so each one only writes what is their own.
// An innkeeper's file spreads innOptions(terms) into their hub's options and innNodes(terms)
// into their nodes, sets `lets` to the bed they rent out (once paid for, the player's for good) ("<interior>/<bed id>"), and keeps a
// shop of food and drink with `kinds: ["inn"]`. The terms give the prices and the lines in
// their own voice; the rest (paying, the bed, the trade window) is the same
// everywhere. Maud at the Millbrook Arms is written out by hand, and is the model for these.
//
// An inn never shuts: while the innkeeper sleeps somebody else there is up and lets the same bed
// (the same `lets`), by nightOptions and nightNodes (checkInns holds every inn to it).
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
  /** Owed the death-fee of someone who hired out from here, and paid it, in their own words
   *  ({fallen}, {wergild}); a plain line otherwise. */
  wergild?: { owed: Line; paid: Line };
  /** Asked who is staying that wants work: before the list of them ({lodgers}), and when there
   *  is nobody. */
  lodgers: { some: string; none: string };
}

/** Who is staying and looking for work (visitors.ts), for any innkeeper: the question, and its
 *  node. */
export const lodgersOption: Option = { text: "Is anyone staying who wants work?", goto: "inn_lodgers" };
export function lodgersNode(l: InnTerms["lodgers"]): TalkNode {
  return {
    say: [{ if: { lodgers: true }, text: `${l.some} {lodgers}` }, l.none],
    options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
  };
}

/** The innkeeper's hub options: an ale, supper, food and drink to take away, a bed. */
export function innOptions(t: InnTerms): Option[] {
  return [
    { text: "About the wergild.", if: { wergild: true }, goto: "inn_wergild" },
    { text: `An ale.`, if: { coins: t.ale, at: t.at }, do: { coins: -t.ale, heal: 6, opinion: 2 }, goto: "inn_ale" },
    { text: `A hot supper.`, if: { coins: t.supper, at: t.at, hour: t.supperHours ?? [15, 3] }, do: { coins: -t.supper, heal: 60, opinion: 2 }, goto: "inn_supper" },
    { text: "Food and drink to take with me. (Trade)", shop: true },
    { text: "Is there a bed to be had?", if: { lodged: false }, goto: "inn_bed" },
    { text: "Which bed is mine?", if: { lodged: true }, goto: "inn_abed" },
    lodgersOption,
  ];
}

/** Renting the spare bed: offered, taken, and where it is again. */
function bedNodes(t: NightTerms, back: Option[]): Record<string, TalkNode> {
  const free = t.freeBed ?? 40;
  return {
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

/** The innkeeper's nodes for those options (ids start "inn_"). */
export function innNodes(t: InnTerms): Record<string, TalkNode> {
  const back: Option[] = [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }];
  return {
    inn_wergild: {
      say: t.wergild?.owed ?? "{fallen} lodged here, and had no one else to name. So it's me the wergild comes to: {wergild}, with any wages owing, for the burying and what was on the slate. Nobody signs on with you under this roof until it's paid.",
      options: [{ text: "Here, for {fallen}.", do: { wergild: true, opinion: 5 }, goto: "inn_wergild_paid" }, ...back],
    },
    inn_wergild_paid: { say: t.wergild?.paid ?? "That's fairly done. I'll see to the rest, and somebody will say a few words.", options: back },
    inn_lodgers: lodgersNode(t.lodgers),
    inn_ale: { say: t.say.ale, options: back },
    inn_supper: { say: t.say.supper, options: back },
    ...bedNodes(t, back),
  };
}

/** Whoever minds an inn while its keeper sleeps: an ale, and the keeper's spare bed, at the
 *  keeper's prices. */
export interface NightTerms extends Pick<InnTerms, "at" | "ale" | "bed" | "freeBed"> {
  say: Pick<InnTerms["say"], "ale" | "bed" | "let" | "abed">;
}

/** Their hub options, offered only while they serve (`at`). */
export function nightOptions(t: NightTerms): Option[] {
  return [
    { text: "An ale.", if: { coins: t.ale, at: t.at }, do: { coins: -t.ale, heal: 6, opinion: 2 }, goto: "inn_ale" },
    { text: "Is there a bed to be had?", if: { lodged: false, at: t.at }, goto: "inn_bed" },
    { text: "Which bed is mine?", if: { lodged: true, at: t.at }, goto: "inn_abed" },
  ];
}

/** The nodes for those options. */
export function nightNodes(t: NightTerms): Record<string, TalkNode> {
  const back: Option[] = [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }];
  return { inn_ale: { say: t.say.ale, options: back }, ...bedNodes(t, back) };
}
