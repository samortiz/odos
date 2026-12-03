// Gunhild, Leofwine the shepherd's wife (int_hill_shepherd): cards the fleece for Wulfrun.

import type { PersonDef } from "../../talk";

export const gunhild: PersonDef = {
  name: "Gunhild",
  title: "the shepherd's wife",
  ties: [{ who: "leofwine", is: "husband" }, { who: "ivo", is: "son" }, { who: "wulfrun", is: "cards wool for her" }],
  looks: { kind: "goodwife", variant: "grey_black" },
  day: [
    { from: 6, at: "int_hill_shepherd/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "hillcrest/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 12, at: "int_hill_shepherd/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_shepherd/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_hill_shepherd/gunhild_bed", sleep: true },
  ],
  asleep: ["...card it... card it..."],
  gifts: { love: ["prime_sheepskin"], like: ["@clothes", "@flowers"], dislike: ["@meat"], hint: "a fine fleece to card." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Gunhild; Leofwine's wife. I card the wool for Wulfrun. Mind, there's fluff on everything in our house.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Farewell." }] },
    },
  },
};
