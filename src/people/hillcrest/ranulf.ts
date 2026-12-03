// Ranulf, mayor of Hillcrest (int_hill_mayor): walks the town, hears its quarrels on the square,
// and argues with Ealdred of Ashford about who should keep the Hill Road. Married to Emma.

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
      hub: { say: [{ if: { at: "inn" }, text: "Sit, sit! Swithun, another." }, "What can Hillcrest do for you?"], options: [{ text: "The Hill Road?", goto: "road" }, { text: "Is there work?", goto: "work" }, { text: "Farewell." }] },
      road: { say: "Ashford says it's ours to keep, because it leads here. We say it's theirs, because they built it. Meanwhile brigands sit by the fen and rob everyone. Rowena could tell you.", options: [{ text: "Something else.", goto: "hub" }] },
      work: { say: "Rowena at the store, for the Hill Road brigands. Wybert for the wolves in Hollin Wood. Leofwine's had hobgoblins at his sheep on the north downs. And if you're very brave or very foolish, Captain Edric at the tower.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
