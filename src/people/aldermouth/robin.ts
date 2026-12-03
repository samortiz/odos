// Robin, Hamon the bowyer's son (int_ald_bowyer): a fine shot, and knows it.

import type { PersonDef } from "../../talk";

export const robin: PersonDef = {
  name: "Robin",
  title: "the bowyer's son",
  ties: [{ who: "hamon", is: "father" }, { who: "benedict", is: "friend" }],
  looks: { kind: "village_child", variant: "green_red" },
  day: [
    { from: 7, at: "int_ald_bowyer/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 13, at: "aldermouth/wash", doing: "shooting", wander: 3 },
    { from: 17, at: "int_ald_bowyer/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_bowyer_upper/robin_bed", sleep: true },
  ],
  asleep: ["...a gull at a hundred paces..."],
  gifts: { love: ["hunting_bow"], like: ["@trinkets"], dislike: ["@flowers"], hint: "a bow of his own." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Robin. Best shot in Aldermouth. Ask anyone. Well, ask me." }, "Want to see me hit that post?"], options: [{ text: "Farewell." }] } } },
};
