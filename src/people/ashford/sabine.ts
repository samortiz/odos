// Sabine, Brand the mason's wife (int_ash_mason): came from Hillcrest, misses the downs, and
// keeps bees in a skep behind the house.

import type { PersonDef } from "../../talk";

export const sabine: PersonDef = {
  name: "Sabine",
  title: "the mason's wife",
  ties: [{ who: "brand", is: "husband" }, { who: "elinor", is: "daughter" }, { who: "elgiva", is: "mother (the beekeeper, in Hillcrest)" }],
  looks: { kind: "market_woman", variant: "green_russet" },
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
  gifts: { love: ["@flowers"], like: ["@berries", "wedge_of_cheese"], dislike: ["@weapons"], hint: "flowers, for her bees." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Keep away from my girl." },
      first: {
        say: "Sabine; Brand's wife. I'm from Hillcrest, up on the downs. Ashford's all mud and fish to me still, after ten years.",
        options: [{ text: "Tell me about Hillcrest.", goto: "hillcrest" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: "Yes?",
        options: [
          { text: "Tell me about Hillcrest.", goto: "hillcrest" },
          { text: "What do you miss most?", if: { noQuest: "woodbine" }, goto: "woodbine" },
          { text: "I've brought you woodbine.", if: { quest: ["woodbine", "bring"], has: ["woodbine_flowers", 5] }, goto: "woodbine_done" },
          { text: "Farewell." },
        ],
      },
      woodbine: {
        say: "Woodbine. It grew all round Mother's door, and of a summer evening the whole lane smelled of it. There's woodbine here, in the hedges, but the flowers only open at dusk and they're shut again by the small hours, and Brand won't have me out in the lanes after dark. Would you pick me five? Of an evening.",
        options: [{ text: "I'll pick you five.", do: { quest: ["woodbine", "bring"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      woodbine_done: {
        say: "Oh. Oh, that's it. That's home. Sit down; I'll show you what Mother did with them. A little honey, warm, not hot, and it glows in you like a lamp. There. Now you know.",
        do: { take: ["woodbine_flowers", 5], quest: ["woodbine", "done"], recipe: "woodbine_cordial", coins: 10, opinion: 20, xp: 10 },
        options: [{ text: "Thank you, Sabine.", goto: "hub" }],
      },
      hillcrest: {
        say: "A hill town at the end of the Hill Road, north, past Rushmere Fen. Sheep on the downs as far as you can see, the sea beyond, and wind that cleans you out. My mother still keeps bees there. I brought a skep with me.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
