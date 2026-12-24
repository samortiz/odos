// Emmeline, Walter the baker's daughter (int_ald_bakery). Shows a friend how to make flower cakes.

import type { PersonDef } from "../../talk";

export const emmeline: PersonDef = {
  name: "Emmeline",
  title: "the baker's daughter",
  ties: [{ who: "walter", is: "father" }, { who: "avelina", is: "friend" }],
  looks: { kind: "village_maid", variant: "russet_red" },
  day: [
    { from: 5, at: "int_ald_bakery/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market_b", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_bakery/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_bakery/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_bakery/emmeline_bed", sleep: true },
  ],
  asleep: ["...flour in my hair..."],
  gifts: { love: ["@flowers"], like: ["@trinkets"], dislike: ["@fish"], hint: "flowers." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Emmeline; the baker's girl. There's flour in my hair, isn't there. There's always flour in my hair." }, "Yes?"],
        options: [
          { text: "What do you bake?", goto: "bake" },
          { text: "Farewell." },
        ],
      },
      bake: {
        say: [{ if: { opinion: 10 }, text: "Father does the bread. I do flower cakes: a handful of blossoms, whatever's out, and flour. Avelina and I take them down to the harbour and pretend we're ladies. I'll show you, if you like." }, "Father does the bread. I do flower cakes, but they're for my friends. Father says there's no money in them."],
        options: [
          { text: "Show me.", if: { opinion: 10, recipe: ["flower_cakes", false] }, do: { recipe: "flower_cakes" }, goto: "taught" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      taught: { say: "Put the blossoms in last, or they go brown. And now there's flour in your hair, too. It suits you.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
