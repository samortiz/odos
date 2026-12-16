// Ranulf, mayor of Hillcrest (int_hill_mayor): walks the town, hears its quarrels on the square,
// and argues with Ealdred of Ashford about who should keep the Hill Road. Married to Emma.
// Sells the town's empty wool house on Back Lane.

import type { PersonDef } from "../../talk";

export const ranulf: PersonDef = {
  name: "Ranulf",
  title: "mayor of Hillcrest",
  ties: [{ who: "emma", is: "wife" }, { who: "ealdred", is: "the mayor of Ashford (they argue over the Hill Road)" }, { who: "edric", is: "the watch answers to him" }],
  looks: { kind: "village_elder", variant: "sable_white" },
  day: [
    { from: 6, at: "int_hill_mayor/home", doing: "home", wander: 1 },
    { from: 8, at: "hillcrest/square", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_hill_mayor/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/square", wander: 4, acts: ["talk"] },
    { from: 19, at: "int_hill_inn/long_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_hill_mayor/ranulf_bed", sleep: true },
  ],
  asleep: ["...the Hill Road is Ashford's to keep..."],
  gifts: { love: ["flask_of_mead"], like: ["@drink", "@food"], dislike: ["@trophies"], hint: "mead." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "You'll leave Hillcrest by tonight." },
      first: { say: "Ranulf, mayor of Hillcrest. Welcome to the hill. Keep the peace, pay your way, and don't believe a word Ealdred of Ashford says about the Hill Road.", options: [{ text: "The Hill Road?", goto: "road" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "inn" }, text: "Sit, sit! Swithun, another." }, "What can Hillcrest do for you?"], options: [{ text: "The Hill Road?", goto: "road" }, { text: "Is there work?", goto: "work" }, { text: "Is the wool house for sale?", if: { owns: ["hill_woolhouse", false] }, goto: "woolhouse" }, { text: "Farewell." }] },
      woolhouse: {
        say: "The brick house at the top of Back Lane? It is. The town built it to hold the clip until the Ashford buyers came, and now they come to the fold and buy it off the sheep. There are {sleeps:hill_woolhouse} bunks for the packers, a good bed for the factor, and a desk where he robbed us. {price:hill_woolhouse}, to the town's chest.",
        options: [{ text: "I'll buy it.", do: { building: "hill_woolhouse", opinion: 8 }, goto: "woolhouse_sold" }, { text: "Not today.", goto: "hub" }],
      },
      woolhouse_sold: {
        say: "Sold, and shaken on! There's the key. Hire Hillcrest folk if you're hiring, and if Ealdred asks what you paid, say double.",
        options: [{ text: "Double it is.", goto: "hub" }, { text: "Farewell." }],
      },
      road: { say: "Ashford says it's ours to keep, because it leads here. We say it's theirs, because they built it. Meanwhile brigands sit by the fen and rob everyone. Rowena could tell you.", options: [{ text: "Something else.", goto: "hub" }] },
      work: { say: "Rowena at the store, for the Hill Road brigands. Wybert for the wolves in Hollin Wood. Leofwine's had hobgoblins at his sheep on the north downs. And if you're very brave or very foolish, Captain Edric at the tower.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
