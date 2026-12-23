// Simon, Gervase the banker's clerk (int_ald_bank): keeps the ledgers, and would rather be a poet.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const simon: PersonDef = {
  name: "Simon",
  title: "the banker's clerk",
  ties: [{ who: "gervase", is: "master" }, { who: "aldwin", is: "learned his letters from him" }],
  looks: { kind: "townsman", variant: "grey_white" },
  day: [
    { from: 7, at: "int_ald_bank/ledgers", doing: "ledgers", sit: true, acts: ["work"] },
    { from: 12, at: "int_ald_bank/home", doing: "home", wander: 1 },
    { from: 13, at: "int_ald_bank/ledgers", doing: "ledgers", sit: true, acts: ["work"] },
    { from: 18, at: "aldermouth/quay", doing: "quay", wander: 3, acts: ["talk"] },
    { from: 22, at: "int_ald_bank_upper/simon_bed", sleep: true },
  ],
  asleep: ["...O tide, O moon... carry the four..."],
  gifts: { love: ["@flowers"], like: ["@drink"], dislike: ["@meat"], hint: "flowers; he writes poems about them." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Simon. I keep Master Gervase's ledgers. In the evenings I write verses. Nobody reads them. That's poetry.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Do you handle the bank's gems?", goto: "lessons" }, { text: "Farewell." }] },
      ...lessons("lessons", [{ if: { knows: ["gemcutting", true] }, text: "You cut, so you'll understand me. A sonnet has fourteen lines. A good ruby has more, and every one must be true." }, "Every one that comes in. I check them for flaws, with a glass, all morning. Master Gervase had me taught to cut, so that I'd know what I was looking at. It's the nearest thing to verse in the whole bank."], [
        { skill: "gemcutting", ask: "Teach me to cut gems", price: 85, fixture: { item: "gem_table", ask: "Sell me a table to cut stones at", done: "The bank keeps a spare. It's in the ledger as furniture, and now it will be in the ledger as sold. It wants a house of your own to stand in." }, done: "Look through it before you touch it. The flaws are where it will break, so cut toward them, never away. And take off as little as you dare. Every grain on the floor was somebody's money." },
        { skill: "gemcutting", to: 15, from: 8, ask: "Teach me to cut one without a flaw", price: 370, if: { opinion: 10 }, done: "Leave it larger than you think. There's always one more face than you need, and a poor cutter can't resist it. Stop early. I wish somebody had told me that about poems." },
      ]),
    },
  },
};
