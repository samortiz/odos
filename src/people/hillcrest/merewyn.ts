// Merewyn, dairywoman on the south road (int_hill_dairy): milks the town's cows on the pasture
// and makes the cheese the Shepherd's Rest serves. Widow, with a daughter, Lucy.
// Sells her cheese, buys what she flavours it with, and shows friends what she does with it.

import type { PersonDef } from "../../talk";
import { ASKS } from "../../data/market";
import { buys } from "../trade";

export const merewyn: PersonDef = {
  name: "Merewyn",
  title: "dairywoman",
  ties: [{ who: "lucy", is: "daughter" }, { who: "elfleda", is: "sells her cheese" }, { who: "alys", is: "friend" }],
  looks: { kind: "market_woman", variant: "woad_grey" },
  day: [
    { from: 5, at: "hillcrest/pasture", doing: "dairy", wander: 3, acts: ["work"] },
    { from: 9, at: "hillcrest/market_c", doing: "market", wander: 2, acts: ["talk"] },
    { from: 12, at: "int_hill_dairy/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_dairy/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 17, at: "hillcrest/pasture", doing: "dairy", wander: 3, acts: ["work"] },
    { from: 20, at: "int_hill_dairy/merewyn_bed", sleep: true },
  ],
  asleep: ["...turn the cheeses... Thursday..."],
  shop: {
    name: "Merewyn's Dairy",
    kinds: ["dairy"],
    say: ["This week's, and last month's. Last month's is better."],
    sells: [{ item: "wedge_of_cheese" }],
    markup: ASKS.door,
    buys: buys(["nettle_tops", "ramsons", "wild_thyme", "may_blossom"]),
  },
  gifts: { love: ["@flowers"], like: ["@herbs", "@food"], dislike: ["@weapons"], hint: "flowers." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I'd sooner give it to the pig." },
      first: { say: "Merewyn. I keep the cows and make the cheese. If you've had cheese in Hillcrest, it was mine; if it was bad, it was from Ashford.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "dairy" }, text: "Talk while I milk. She doesn't mind." }, "Yes?"],
        options: [
          { text: "I'd like some cheese. (Trade)", if: { at: ["market", "home"] }, shop: true },
          { text: "I'd like some cheese.", if: { at: "dairy" }, goto: "later" },
          { text: "What do you put in it?", goto: "herbs" },
          { text: "Farewell." },
        ],
      },
      later: { say: "It's still in the cow. Come to the market of a morning, or to the dairy after.", options: [{ text: "Something else.", goto: "hub" }] },
      herbs: {
        say: [
          { if: { below: 10 }, text: "Nettle tops, to wrap it. Ramsons or thyme, to go through it. May blossom, once a year. I'll buy any of them, if you pick them clean. What I do with them is my business." },
          "Nettle tops, to wrap it. Ramsons or thyme, to go through it. May blossom, once a year. I'll buy any of them, if you pick them clean. And I don't mind showing you a thing or two.",
        ],
        options: [
          { text: "How do you eat it with greens?", if: { opinion: 10, recipe: ["cheese_and_greens", false] }, do: { recipe: "cheese_and_greens" }, goto: "taught" },
          { text: "And the may blossom?", if: { opinion: 25, recipe: ["may_cheese", false] }, do: { recipe: "may_cheese" }, goto: "taught" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      taught: { say: "There. It's no secret, only work. Don't tell Ashford.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
