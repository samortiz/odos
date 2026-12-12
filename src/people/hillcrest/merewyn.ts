// Merewyn, dairywoman on the south road (int_hill_dairy): milks the town's cows on the pasture
// and makes the cheese the Shepherd's Rest serves. Widow, with a daughter, Lucy.

import type { PersonDef } from "../../talk";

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
  gifts: { love: ["@flowers"], like: ["@herbs", "@food"], dislike: ["@weapons"], hint: "flowers." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Merewyn. I keep the cows and make the cheese. If you've had cheese in Hillcrest, it was mine; if it was bad, it was from Ashford.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Farewell." }] },
    },
  },
};
