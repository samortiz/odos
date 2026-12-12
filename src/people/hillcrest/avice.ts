// Avice, Roger the butcher's wife (int_hill_butcher): makes the pies and sausages, and keeps an
// eye on every coming and going on the square.

import type { PersonDef } from "../../talk";

export const avice: PersonDef = {
  name: "Avice",
  title: "the butcher's wife",
  ties: [{ who: "roger", is: "husband" }, { who: "hal", is: "son" }, { who: "joan", is: "friend" }],
  looks: { kind: "market_woman", variant: "weld_sable" },
  day: [
    { from: 6, at: "int_hill_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "hillcrest/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 12, at: "int_hill_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_hill_butcher_upper/avice_bed", sleep: true },
  ],
  asleep: ["...sage and onion..."],
  gifts: { love: ["wedge_of_cheese"], like: ["@herbs", "@food"], dislike: ["@trophies"], hint: "a good cheese; herbs for her sausages." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Go away." },
      first: { say: "Avice; Roger's wife. I make the sausages, so if you've had one at the Rest, you've had mine.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "What's the news?", goto: "news" }, { text: "Farewell." }] },
      news: { say: [{ if: { world: "crown_bandits_broken" }, text: "They say you broke the Crown bandits under the Crowns! Edric's been buying drinks. Edric never buys drinks." }, "The Crown bandits killed two of the watch on the North Road. Edric's only got Lambert now, and a boy at the inn who wants to join."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
