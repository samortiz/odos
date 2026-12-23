// Matilda, Bryce the harbourmaster's wife (int_gull_bryce): sews sails, knows every ship that
// has put in for thirty years, and keeps Bryce's temper.
// Stitches wards into the sails, and teaches Enchanting.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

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
      hub: { say: "Yes, dear?", options: [{ text: "What's the news?", goto: "news" }, { text: "What's that stitched in the sail?", goto: "wards" }, { text: "Farewell." }] },
      wards: {
        say: "You've good eyes. That's a ward, dear. A bit of beryl sewn in the corner, and the right words, and the wind goes round the mast instead of through it. Bryce says it's nonsense. Bryce has never lost a sail.",
        options: [{ text: "Could you teach me that?", goto: "lessons" }, { text: "Something else.", goto: "hub" }],
      },
      ...lessons("lessons", "I don't see why not. It's only mending, done before the hole.", [
        { skill: "enchanting", ask: "Teach me to work a ward", price: 85, done: "You made it, so it knows your hands. That matters. Now, lay it down, say the thing plainly, and don't fidget. If it doesn't take, it doesn't, and you'll have a good plain one. No use picking at it.",
          fixture: { item: "enchanting_table", ask: "I want a table of my own for it", done: "It came off a wreck, the year of the big storm. Nobody would have it in the house. I've cut out sails on it for eleven years and it's never so much as creaked." } },
        { skill: "enchanting", to: 10, from: 5, ask: "Teach me your best work", price: 200, if: { opinion: 10 }, done: "Silver takes it better than iron, and gold better than silver, and there was a pin of mithril once that took it before I'd finished the words. The stuff matters as much as you do. That's all I know, dear. The rest is up at that tower." },
      ]),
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
