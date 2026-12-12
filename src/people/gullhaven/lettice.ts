// Lettice, Godfrey the chandler's wife (int_gull_chandler): keeps the chandlery's books and the
// village's secrets, and watches the sea for the merchant ships to Aldermouth.

import type { PersonDef } from "../../talk";

export const lettice: PersonDef = {
  name: "Lettice",
  title: "the chandler's wife",
  ties: [{ who: "godfrey", is: "husband" }, { who: "matilda", is: "friend" }],
  looks: { kind: "market_woman", variant: "murrey_cream" },
  day: [
    { from: 7, at: "int_gull_chandler/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "gullhaven/market", doing: "square", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_gull_chandler/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "gullhaven/harbour", doing: "harbour", wander: 3, acts: ["talk"] },
    { from: 17, at: "int_gull_chandler/home", doing: "home", wander: 1 },
    { from: 21, at: "int_gull_chandler/lettice_bed", sleep: true },
  ],
  asleep: ["...a sail... it's a sail..."],
  gifts: { love: ["bramble_jelly", "knotwork_ring"], like: ["@trinkets", "@flowers"], dislike: ["@fish"], hint: "trinkets; a ring. Bramble jelly, if she's honest." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I'll thank you to keep away." },
      first: { say: "Lettice; Godfrey's wife. I keep the books, and the books say we're doing better than Godfrey thinks.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "harbour" }, text: "Looking for sails. None today." }, "Yes?"], options: [{ text: "Sails?", goto: "sails" }, { text: "Farewell." }] },
      sails: { say: "The merchant ships, going round to Aldermouth by sea since the Pass closed. They put in here for water and biscuit, and buy half our stock. Good for trade. Bad for Aldermouth, I expect.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
