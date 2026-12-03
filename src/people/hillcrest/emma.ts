// Emma, Ranulf the mayor's wife (int_hill_mayor): keeps the town's rolls straight, which her
// husband never could.

import type { PersonDef } from "../../talk";

export const emma: PersonDef = {
  name: "Emma",
  title: "the mayor's wife",
  ties: [{ who: "ranulf", is: "husband" }, { who: "elgiva", is: "friend" }],
  looks: { kind: "goodwife", variant: "russet_fair" },
  day: [
    { from: 6, at: "int_hill_mayor/hearth", doing: "home", sit: true, acts: ["work"] },
    { from: 9, at: "hillcrest/market_b", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_hill_mayor/hearth", doing: "home", sit: true, acts: ["work"] },
    { from: 15, at: "hillcrest/hives", doing: "visiting", wander: 2, acts: ["talk"] },
    { from: 17, at: "int_hill_mayor/hearth", doing: "home", sit: true },
    { from: 21, at: "int_hill_mayor/emma_bed", sleep: true },
  ],
  asleep: ["...Ranulf, the rolls..."],
  gifts: { love: ["@flowers"], like: ["@clothes", "wedge_of_cheese"], dislike: ["@weapons"], hint: "flowers." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Emma; the mayor's wife. He keeps the peace and I keep the rolls, and between us Hillcrest more or less knows who owns what.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "visiting" }, text: "Elgiva's showing me the hives. Mind the bees." }, "Yes?"], options: [{ text: "Farewell." }] },
    },
  },
};
