// Sabine, Brand the mason's wife (int_ash_mason): came from Hillcrest, misses the downs, and
// keeps bees in a skep behind the house.

import type { PersonDef } from "../../talk";

export const sabine: PersonDef = {
  name: "Sabine",
  title: "the mason's wife",
  ties: [{ who: "brand", is: "husband" }, { who: "elinor", is: "daughter" }, { who: "elgiva", is: "mother (the beekeeper, in Hillcrest)" }],
  looks: { kind: "goodwife", variant: "green_black" },
  day: [
    { from: 6, at: "int_ash_mason/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "ashford/market_d", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ash_mason/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 12, at: "int_ash_mason/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "ashford/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 16, at: "int_ash_mason/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ash_mason/sabine_bed", sleep: true },
  ],
  asleep: ["...the bees... mind the bees..."],
  gifts: { love: ["@flowers"], like: ["@berries", "cheese"], dislike: ["@weapons"], hint: "flowers, for her bees." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Keep away from my girl." },
      first: {
        say: "Sabine; Brand's wife. I'm from Hillcrest, up on the downs. Ashford's all mud and fish to me still, after ten years.",
        options: [{ text: "Tell me about Hillcrest.", goto: "hillcrest" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: { say: "Yes?", options: [{ text: "Tell me about Hillcrest.", goto: "hillcrest" }, { text: "Farewell." }] },
      hillcrest: {
        say: "A hill town at the end of the Hill Road, north-east past the fen and the Hollin Wood. Sheep on the downs as far as you can see, the sea beyond, and wind that cleans you out. My mother still keeps bees there. I brought a skep with me.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
