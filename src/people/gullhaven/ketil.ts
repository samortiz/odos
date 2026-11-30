// Ketil, Ulf and Thora's boy (int_gull_ulf): met giant spiders in the Saltwood and won't stop
// talking about it, by day. By night he doesn't sleep.

import type { PersonDef } from "../../talk";

export const ketil: PersonDef = {
  name: "Ketil",
  title: "the fisherman's boy",
  ties: [{ who: "ulf", is: "father" }, { who: "thora", is: "mother" }],
  looks: { kind: "village_child", variant: "sanguine_brown" },
  day: [
    { from: 7, at: "int_gull_ulf/home", doing: "home", wander: 1.5 },
    { from: 9, at: "gullhaven/green", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_gull_ulf/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "gullhaven/harbour", doing: "harbour", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_gull_ulf/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_gull_ulf/ketil_bed", sleep: true },
  ],
  asleep: ["...no... no, the webs..."],
  gifts: { love: ["spider_silk"], like: ["@trophies", "@berries"], dislike: ["@herbs"], hint: "a trophy of the spiders, to know they can die." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "I'm Ketil. I saw spiders in the Saltwood as big as a calf. Bigger. Father doesn't believe me. He does a bit.", options: [{ text: "I believe you.", do: { opinion: 5 }, goto: "hub" }] },
      hub: {
        say: [{ if: { world: "saltwood_webs_cleared" }, text: "You killed the spiders! Father said. I sleep fine now. Mostly." }, "What?"],
        options: [{ text: "What were they like?", goto: "spiders" }, { text: "Farewell." }],
      },
      spiders: { say: "Black and hairy and they went sideways. There were webs between the trees like washing. The dog ran away. I ran away faster.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
