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
      hub: { say: "Yes?", options: [{ text: "How's Ordric?", goto: "ordric" }, { text: "Is Ordric sleeping any better?", if: { noQuest: "elderberries" }, goto: "berries" }, { text: "I've brought elderberries.", if: { quest: ["elderberries", "bring"], has: ["elderberries", 6] }, goto: "berries_done" }, { text: "Farewell." }] },
      ordric: { say: "Hands like a ploughed field from the reed, and too proud to buy gloves. If you ever see a good pair going, he'd never say so, but he'd treasure them.", options: [{ text: "Something else.", goto: "hub" }] },
      berries: { say: [{ if: { quest: ["sallows_valerian", "done"] }, text: "He is, thanks to you. Now it's the winter I'm thinking of. I make elderberry rob for our colds, and the only elder in the town's been stripped by Cuthbert and his gang. There's more up the Wend, above the town. Six bunches, black ones." }, "Some nights. And it's the winter I'm thinking of. I make elderberry rob for our colds, and the only elder in the town's been stripped by Cuthbert and his gang. There's more up the Wend, above the town. Six bunches, black ones."], options: [{ text: "I'll find them.", if: { skill: ["foraging", 2] }, do: { quest: ["elderberries", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 2] }, goto: "berries_later" }, { text: "Not now.", goto: "hub" }] },
      berries_later: { say: "You'd bring me dwale and kill us both. Learn your berries first; anyone in the market will tell you.", options: [{ text: "Something else.", goto: "hub" }] },
      berries_done: { say: "Black and ripe. Here's how: berries, honey, boil it thick, and a spoon at the first sneeze. Elderberry rob. And ten copper.", do: { take: ["elderberries", 6], quest: ["elderberries", "done"], recipe: "elderberry_rob", coins: 10, opinion: 20, xp: 16 }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
