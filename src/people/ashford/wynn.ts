// Wynn, Ordric the thatcher's wife (int_ash_thatcher): makes rush lights and baskets from the
// lake's rushes, and sells them in the market.

import type { PersonDef } from "../../talk";

export const wynn: PersonDef = {
  name: "Wynn",
  title: "the thatcher's wife",
  ties: [{ who: "ordric", is: "husband" }, { who: "sabine", is: "friend" }],
  looks: { kind: "goodwife", variant: "sanguine_dark" },
  day: [
    { from: 6, at: "int_ash_thatcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "ashford/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ash_thatcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_thatcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ash_thatcher/wynn_bed", sleep: true },
  ],
  asleep: ["...over, under, over..."],
  gifts: { love: ["flask_of_mead"], like: ["@flowers", "@food"], dislike: ["@meat"], hint: "a little mead, of an evening." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Go away." },
      first: { say: "Wynn. I make the baskets and rush lights. Ordric cuts the reed, I weave what's left.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "How's Ordric?", goto: "ordric" }, { text: "Farewell." }] },
      ordric: { say: "Hands like a ploughed field from the reed, and too proud to buy gloves. If you ever see a good pair going, he'd never say so, but he'd treasure them.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
