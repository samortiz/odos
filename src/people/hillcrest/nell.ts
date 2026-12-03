// Nell, Cuthred and Alys's girl (int_hill_drover): wins every game on the square, by biting.

import type { PersonDef } from "../../talk";

export const nell: PersonDef = {
  name: "Nell",
  title: "the drover's girl",
  ties: [{ who: "cuthred", is: "father" }, { who: "alys", is: "mother" }, { who: "hal", is: "friend" }],
  looks: { kind: "village_child", variant: "murrey_dark" },
  day: [
    { from: 7, at: "int_hill_drover/home", doing: "home", wander: 1.5 },
    { from: 9, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_hill_drover/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_hill_drover/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_hill_drover/nell_bed", sleep: true },
  ],
  asleep: ["...I win... I win..."],
  gifts: { love: ["@berries"], like: ["loaf_of_bread"], dislike: ["@clothes"], hint: "berries." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "I'm Nell. I'm the Crown bandits. I'm winning.", options: [{ text: "So I hear.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "Farewell." }] },
    },
  },
};
