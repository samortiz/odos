// Work on the player's buildings, in the conversations of those who do it (BUILDERS in data/company.ts): one answer
// in their hub, then which building, then what is to be done to it. What it costs, how long it takes and whether it can be
// done is company/works.ts. What they say is theirs. Docs: docs/people.md.

import { BUILDERS, BUILDINGS } from "../data/company";
import { ITEMS } from "../rpg";
import type { Line, Option, TalkNode } from "../talk";

export interface WorkLines {
  /** What they do, to someone with no building of their own; and to someone with one: which is it to be? */
  none: Line | Line[];
  which: Line | Line[];
  /** What is to be done to it. */
  what: Line | Line[];
  /** They have been paid: to make it larger, for a bed, for a thing to work at. {days:larger}, {days:bed} and
   *  {days:fixture} are how long it will be. One for each they do. */
  larger?: string;
  bed?: string;
  fixture?: string;
}

/** The answers that lead to it, for their hub. */
export const WORK_OPTIONS: Option[] = [
  { text: "I want work done on a building of mine.", if: { owner: true }, goto: "works" },
  { text: "Do you take on work?", if: { owner: false }, goto: "works" },
];

const lines = (l: Line | Line[]): Line[] => (Array.isArray(l) ? l : [l]);

/** The conversation's nodes: spread into the person's `nodes`. */
export function works(id: string, say: WorkLines): Record<string, TalkNode> {
  const does = BUILDERS[id];
  const back: Option[] = [{ text: "There is more to do.", goto: "works" }, { text: "Something else.", goto: "hub" }, { text: "Farewell." }];
  const nodes: Record<string, TalkNode> = {
    works: {
      say: [...lines(say.none).map((l) => (typeof l === "string" ? { if: { owner: false }, text: l } : { ...l, if: { ...l.if, owner: false } })), ...lines(say.which)],
      options: [
        ...Object.entries(BUILDINGS).map(([b, { name }]): Option => ({ text: `${name[0].toUpperCase()}${name.slice(1)}.`, if: { owns: [b, true] }, goto: `works_${b}` })),
        { text: "Not now.", goto: "hub" },
      ],
    },
  };
  for (const b of Object.keys(BUILDINGS)) {
    nodes[`works_${b}`] = {
      say: say.what,
      options: [
        ...does.map((what): Option => what === "larger" ? { text: "Make it larger.", if: { larger: [b, false] }, do: { improve: [b, what], opinion: 3 }, goto: "works_larger" }
          : what === "bed" ? { text: "Put in another bed.", do: { improve: [b, what], opinion: 1 }, goto: "works_bed" }
          : { text: `Set up ${/^[aeiou]/i.test(ITEMS[what].name) ? "an" : "a"} ${ITEMS[what].name.toLowerCase()}.`, do: { improve: [b, what], opinion: 1 }, goto: "works_fixture" }),
        { text: "Not now.", goto: "works" },
      ],
    };
  }
  const kinds = { larger: does.includes("larger"), bed: does.includes("bed"), fixture: does.some((w) => ITEMS[w]) };
  for (const kind of ["larger", "bed", "fixture"] as const) {
    if (!kinds[kind]) continue;
    if (!say[kind]) throw new Error(`${id}: no line for work of the kind ${kind}`);
    nodes[`works_${kind}`] = { say: say[kind], options: back };
  }
  return nodes;
}
