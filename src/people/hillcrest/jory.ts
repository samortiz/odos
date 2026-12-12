// Jory, Tancred the armourer's apprentice (int_hill_armourer): rivets mail all day, and is more
// cheerful than his master by a mile.

import type { PersonDef } from "../../talk";

export const jory: PersonDef = {
  name: "Jory",
  title: "armourer's apprentice",
  ties: [{ who: "tancred", is: "master" }, { who: "alric", is: "friend" }],
  looks: { kind: "lad", variant: "russet_dark" },
  day: [
    { from: 6, at: "int_hill_armourer/home", doing: "work", wander: 1.5, acts: ["work"] },
    { from: 12, at: "int_hill_armourer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_armourer/home", doing: "work", wander: 1.5, acts: ["work"] },
    { from: 18, at: "hillcrest/crest", doing: "crest", wander: 2, acts: ["talk"] },
    { from: 21, at: "int_hill_armourer_upper/jory_bed", sleep: true },
  ],
  asleep: ["...four rings through one... four..."],
  gifts: { love: ["leather_gloves"], like: ["@food", "@drink"], dislike: ["@trophies"], hint: "gloves; riveting is murder on the hands." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Jory. I'm learning from Tancred. Four rings through one, ten thousand times a day. He says I'll be good in twenty years. That's nearly praise, from him.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "Is Tancred always this cheerful?", goto: "tancred" }, { text: "Farewell." }] },
      tancred: { say: "He smiled once. Hawise says it was the spring of the long frost, when Godwin's mail split on a Hillcrest man and his own didn't. He's a good master, though. Fair. Just not merry.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
