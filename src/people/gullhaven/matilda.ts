// Matilda, Bryce the harbourmaster's wife (int_gull_bryce): sews sails, knows every ship that
// has put in for thirty years, and keeps Bryce's temper.

import type { PersonDef } from "../../talk";

export const matilda: PersonDef = {
  name: "Matilda",
  title: "the harbourmaster's wife",
  ties: [{ who: "bryce", is: "husband" }, { who: "lettice", is: "friend" }],
  looks: { kind: "goodwife", variant: "tawny_chestnut" },
  day: [
    { from: 7, at: "int_gull_bryce/hearth", doing: "home", sit: true, acts: ["work"] },
    { from: 10, at: "gullhaven/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 12, at: "int_gull_bryce/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_gull_bryce/hearth", doing: "home", sit: true, acts: ["work"] },
    { from: 21, at: "int_gull_bryce/matilda_bed", sleep: true },
  ],
  asleep: ["...a reef in the main... a reef..."],
  gifts: { love: ["linen_bandage"], like: ["@clothes", "@flowers"], dislike: ["@hides"], hint: "good linen, for her sails and her mending." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Bryce has told me about you." },
      first: { say: "Matilda; Bryce's wife. I sew the sails for half the boats here. Bryce takes the dues, I take the mending.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes, dear?", options: [{ text: "What's the news?", goto: "news" }, { text: "Farewell." }] },
      news: {
        say: [
          { if: { world: "saltwood_webs_cleared" }, text: "Ketil's sleeping again! Thora says it was you, in the Saltwood. Bless you." },
          "Ulf's going out to the deep water, and Thora's fretting. Haldor wants to go to sea and Ragna won't hear of it. And Wilfred's lost two ewes on the downs: wolves.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
