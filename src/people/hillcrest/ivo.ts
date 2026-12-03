// Ivo, Leofwine and Gunhild's boy (int_hill_shepherd): plays dead watchmen on the square.

import type { PersonDef } from "../../talk";

export const ivo: PersonDef = {
  name: "Ivo",
  title: "the shepherd's boy",
  ties: [{ who: "leofwine", is: "father" }, { who: "gunhild", is: "mother" }, { who: "hal", is: "friend" }],
  looks: { kind: "village_child", variant: "weld_flaxen" },
  day: [
    { from: 7, at: "int_hill_shepherd/home", doing: "home", wander: 1.5 },
    { from: 9, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_hill_shepherd/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_hill_shepherd/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_hill_shepherd/ivo_bed", sleep: true },
  ],
  asleep: ["...I'm dead... I'm still dead..."],
  gifts: { love: ["hedgerow_pudding", "@berries"], like: ["loaf_of_bread"], dislike: ["@herbs"], hint: "berries, and hedgerow pudding." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "I'm Ivo. I'm dead. I'm the watchmen the bandits shot. I have to lie here till Hal says.", options: [{ text: "Rest easy.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Shh, I'm dead.", options: [{ text: "Farewell." }] },
    },
  },
};
