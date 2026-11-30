// Elinor, Brand and Sabine's girl (int_ash_mason): plays on the square, and wants to see her
// grandmother's bees in Hillcrest.

import type { PersonDef } from "../../talk";

export const elinor: PersonDef = {
  name: "Elinor",
  title: "the mason's girl",
  ties: [{ who: "brand", is: "father" }, { who: "sabine", is: "mother" }, { who: "tobin", is: "friend" }, { who: "elgiva", is: "grandmother (in Hillcrest)" }],
  looks: { kind: "village_child", variant: "murrey_dark" },
  day: [
    { from: 7, at: "int_ash_mason/home", doing: "home", wander: 1.5 },
    { from: 9, at: "ashford/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ash_mason/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_ash_mason/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_ash_mason/elinor_bed", sleep: true },
  ],
  asleep: ["...buzz... buzz..."],
  gifts: { love: ["@flowers"], like: ["@berries"], dislike: ["@hides"], hint: "flowers, any flowers." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "I'm Elinor. Do you know any songs? Tobin only knows one and it's rude.", options: [{ text: "Not many.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "What do you want to be?", goto: "be" }, { text: "Farewell." }] },
      be: { say: "A beekeeper, like Grandmother in Hillcrest. Bees don't argue. Father argues with the moot hall wall every day.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
