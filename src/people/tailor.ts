// A tailor's work in conversation: what they make out of the player's own cloth (data/tailoring.ts), an answer for
// each garment, what it takes, and the making of it. Docs: docs/people.md.

import type { Tailored } from "../data/tailoring";
import { ITEMS } from "../rpg";
import type { TalkNode } from "../talk";

/** The conversation's nodes, from `tailor` on: spread into the person's `nodes`, with an answer leading there. */
export function tailoring(made: Tailored[], say: { which: string; done: string }): Record<string, TalkNode> {
  const nodes: Record<string, TalkNode> = {
    tailor: {
      say: say.which,
      options: [...made.map(({ item }) => ({ text: `${ITEMS[item].name}.`, goto: `tailor_${item}` })), { text: "Not now.", goto: "hub" }],
    },
    tailor_done: { say: say.done, options: [{ text: "Make me something else.", goto: "tailor" }, { text: "Something else.", goto: "hub" }, { text: "Farewell." }] },
  };
  for (const { item, cloth, words, fee } of made) {
    nodes[`tailor_${item}`] = {
      say: [
        { if: { has: cloth, coins: fee }, text: `You've ${words}. Good. Stand there, arms out, and don't breathe.` },
        { if: { has: cloth }, text: `You've ${words}. But I've my fee, and you haven't.` },
        `For that I want ${words}. And my fee.`,
      ],
      options: [
        { text: "Make it up for me.", if: { has: cloth, coins: fee }, do: { take: cloth, coins: -fee, give: item, opinion: 2 }, goto: "tailor_done" },
        { text: "Something else, then.", goto: "tailor" },
        { text: "Not now.", goto: "hub" },
      ],
    };
  }
  return nodes;
}
