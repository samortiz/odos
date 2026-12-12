// Joan, Bennet the baker's wife (int_hill_bakery): sells at the window, and sings, badly, all day.

import type { PersonDef } from "../../talk";

export const joan: PersonDef = {
  name: "Joan",
  title: "the baker's wife",
  ties: [{ who: "bennet", is: "husband" }, { who: "avice", is: "friend" }],
  looks: { kind: "market_woman", variant: "base" },
  day: [
    { from: 6, at: "int_hill_bakery/home", doing: "home", wander: 1, acts: ["work", "talk"] },
    { from: 11, at: "hillcrest/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_hill_bakery/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_bakery/home", doing: "home", wander: 1, acts: ["work", "talk"] },
    { from: 21, at: "int_hill_bakery/joan_bed", sleep: true },
  ],
  asleep: ["...hey ho, the wind and the rain..."],
  gifts: { love: ["@flowers"], like: ["@berries", "@trinkets"], dislike: ["@meat"], hint: "flowers." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Joan! Bennet's wife. I sell, he bakes, I sing, he complains. Twenty years.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes, love?", options: [{ text: "Do you like Hillcrest?", goto: "hill" }, { text: "Farewell." }] },
      hill: { say: "Wind in your hair and sheep in your garden. I was born here and I'll die here, and I'll complain about the wind every day between.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
