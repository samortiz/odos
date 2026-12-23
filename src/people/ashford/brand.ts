// Brand, the mason (int_ash_mason): mends the moot hall, the bridge, and anything stone in
// Ashford. Married to Sabine, with a girl, Elinor. Worked on the walls of Aldermouth as a young man.
// Sells the masons' lodge on Ford Lane, where his crew slept while they rebuilt the bridge.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const brand: PersonDef = {
  name: "Brand",
  title: "mason",
  ties: [{ who: "sabine", is: "wife" }, { who: "elinor", is: "daughter" }, { who: "ealdred", is: "works for the town" }],
  looks: { kind: "blacksmith", variant: "russet_fair" },
  day: [
    { from: 6, at: "int_ash_mason/home", doing: "home", wander: 1 },
    { from: 7, at: "ashford/works", doing: "work", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ash_mason/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/works", doing: "work", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ash_inn/long_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ash_mason/brand_bed", sleep: true },
  ],
  asleep: ["...true... it's not true... chisel..."],
  gifts: { love: ["granite_block", "rune_stone"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "good stone: granite, an old rune-stone." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I've nothing for you." },
      first: {
        say: "Brand, mason. If it's stone in Ashford, I've mended it: the moot hall, the bridge, the well. I built walls in Aldermouth when I was young. Big walls.",
        options: [{ text: "Tell me about Aldermouth.", goto: "aldermouth" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "work" }, text: "The moot hall's north wall's leaning. Again. What is it?" }, "Yes?"],
        options: [
          { text: "Tell me about Aldermouth.", goto: "aldermouth" },
          { text: "Where do you get your stone?", goto: "stone" },
          { text: "Whose is the empty house on Ford Lane?", if: { owns: ["ash_lodge", false] }, goto: "lodge" },
          { text: "About the masons' lodge...", if: { owns: ["ash_lodge", true] }, goto: "lodge_kept" },
          { text: "Farewell." },
        ],
      },
      stone: {
        say: "Out of the Greyfells, and I break it myself. There's more than building stone in those boulders, if you know how to hit one. Copper. Iron. I found a garnet once; it was glass. Folk walk past it all their lives.",
        options: [{ text: "Could you teach me?", goto: "lessons" }, { text: "Something else.", goto: "hub" }],
      },
      ...lessons("lessons", [{ if: { knows: ["mining", true] }, text: "You've the way of it. I can straighten your swing, up to a point. Past that, you want a miner, and there's none left." }, "I can. It's a pick, a boulder and patience. I've a spare pick, and I've spare patience some days."], [
        { skill: "mining", ask: "Teach me to mine", price: 30, tool: { tool: "pick", item: "pickaxe", with: 140, buy: "Buy a pickaxe and learn to mine" }, done: "Look at the stone before you hit it. Green streaks are copper, rust is iron, and anything that shines, go gently. Hit where it's cracked already. When it's done, leave it: the hills slide, every couple of weeks, and there's fresh stone lying where the old was." },
        { skill: "mining", to: 6, from: 2, ask: "Show me how to do it better", price: 60, if: { opinion: 5 }, done: "Let the pick fall. You're not driving it, you're aiming it. There. Hear that? That's a rock that's going to open." },
      ]),
      lodge: {
        say: "Mine. The masons' lodge, at the end of the lane. I built it for my crew when we did the bridge: beds above for {sleeps:ash_lodge} and the master, a desk for the drawings, and walls that'll see out your grandchildren. Bridge is done, crew's gone home. {price:ash_lodge}, and it's worth more.",
        options: [
          { text: "I'll buy it.", do: { building: "ash_lodge", opinion: 8 }, goto: "lodge_sold" },
          { text: "Not today.", goto: "hub" },
        ],
      },
      lodge_sold: {
        say: "Good. Here's the key. Don't hang anything on the north wall; I know where every stone in it is, and I'd know.",
        options: [{ text: "I'll leave it be.", goto: "hub" }, { text: "Farewell." }],
      },
      lodge_kept: {
        say: "Standing, isn't it? They do, mine. Keep the fire in through the winter and the walls will stay dry.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      aldermouth: {
        say: "The city, on the Alder mouth, past the mountains. Walls three men high, a harbour full of ships, a tower where a mage lives, and more shops than Ashford has houses. I'd go back, but nobody's crossed the Pass this year, and I'm not paying a Gullhaven boatman for the long way round.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
