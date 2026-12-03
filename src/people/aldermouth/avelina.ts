// Avelina, Fulk and Petronel's daughter, serving at the Anchor (int_ald_inn). Wants to sail.

import type { PersonDef } from "../../talk";

export const avelina: PersonDef = {
  name: "Avelina",
  title: "serving at the Anchor",
  ties: [{ who: "fulk", is: "father" }, { who: "petronel", is: "mother" }, { who: "jocelyn", is: "walks out with him" }],
  looks: { kind: "village_maid", variant: "woad_fair" },
  day: [
    { from: 8, at: "int_ald_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 13, at: "aldermouth/harbour", doing: "harbour", wander: 3, acts: ["talk"] },
    { from: 15, at: "int_ald_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 23, at: "int_ald_inn_chambers/avelina_bed", sleep: true },
  ],
  asleep: ["...sails... south..."],
  gifts: { love: ["bramble_jelly", "knotwork_ring"], like: ["@trinkets", "@flowers"], dislike: ["@fish"], hint: "a trinket, or bramble jelly." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Avelina. I serve, but I watch the ships. One day I'll be on one.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "harbour" }, text: "That's the Kittiwake, in from Gullhaven. Isn't she lovely?" }, "What'll it be?"], options: [{ text: "Farewell." }] },
    },
  },
};
