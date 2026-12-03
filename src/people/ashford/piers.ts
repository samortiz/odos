// Piers, Hamo and Cecily's boy (int_ash_butcher): plays on the square with Cuthbert and Tobin,
// and listens to Dunstan's war stories on his bench by the lake.

import type { PersonDef } from "../../talk";

export const piers: PersonDef = {
  name: "Piers",
  title: "the butcher's boy",
  ties: [{ who: "hamo", is: "father" }, { who: "cecily", is: "mother" }, { who: "cuthbert", is: "friend" }, { who: "dunstan", is: "hero" }],
  looks: { kind: "village_child", variant: "sky_flaxen" },
  day: [
    { from: 7, at: "int_ash_butcher/home", doing: "home", wander: 1.5 },
    { from: 9, at: "ashford/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ash_butcher/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "ashford/dunstan_bench", doing: "stories", wander: 1.5, acts: ["talk"] },
    { from: 17, at: "int_ash_butcher/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_ash_butcher_upper/piers_bed", sleep: true },
  ],
  asleep: ["...hold the line! ...hold..."],
  gifts: { love: ["boar_tusk"], like: ["@trophies", "@weapons", "@berries"], dislike: ["@clothes"], hint: "trophies: a boar's tusk would make his year." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Go away." },
      first: {
        say: "Have you killed anything? Dunstan killed a hundred men in the wars. Maybe twenty. I'm Piers. I'm going to be a soldier.",
        options: [{ text: "A few wolves.", do: { opinion: 4 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "stories" }, text: "Shh, Dunstan's getting to the good bit." }, "What?"],
        options: [{ text: "What does your father think of soldiering?", goto: "soldier" }, { text: "Farewell." }],
      },
      soldier: {
        say: "He says I'll be a butcher. Mother says so too. But Dunstan says a lad with an arm like mine is wasted on pork. I can lift the big cleaver with one hand. Nearly.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
