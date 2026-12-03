// Simon, Gervase the banker's clerk (int_ald_bank): keeps the ledgers, and would rather be a poet.

import type { PersonDef } from "../../talk";

export const simon: PersonDef = {
  name: "Simon",
  title: "the banker's clerk",
  ties: [{ who: "gervase", is: "master" }, { who: "aldwin", is: "learned his letters from him" }],
  looks: { kind: "farmer", variant: "base" },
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
      hub: { say: "Yes?", options: [{ text: "My account with the bank. (Bank)", if: { at: "ledgers" }, bank: true }, { text: "Farewell." }] },
    },
  },
};
