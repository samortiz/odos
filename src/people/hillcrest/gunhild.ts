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
      hub: { say: "Yes?", options: [{ text: "Is the lambing coming?", if: { noQuest: "elder_bark" }, goto: "elder" }, { text: "I've brought elder-mother's bark.", if: { quest: ["elder_bark", "bring"], has: ["elder_mothers_bark", 1] }, goto: "elder_done" }, { text: "Farewell." }] },
      elder: { say: "Soon. And no elder-mother's bark in the fold. Mother always hung a strip, for luck, and lost no lambs. You can't just cut it, mind; you ask the Elder-Mother's leave, the right way, or she'll have your luck instead. There's a clump of elders on the downs, north-east, where the wolves are, and more down in Pine Marsh and along the Wend. I don't know the words. Do you?", options: [{ text: "I'll find one.", if: { skill: ["foraging", 10] }, do: { quest: ["elder_bark", "bring"] }, goto: "hub" }, { text: "I'll find one.", if: { skillUnder: ["foraging", 10] }, goto: "elder_later" }, { text: "Not now.", goto: "hub" }] },
      elder_later: { say: "You'd just cut it, and then where'd we be? Ask someone who knows the old plants, and learn them well.", options: [{ text: "Something else.", goto: "hub" }] },
      elder_done: { say: "You asked her leave? Good. I'll hang it tonight. Fifty copper; Leofwine'll say it's too much, but he didn't lose six lambs last spring.", do: { take: ["elder_mothers_bark", 1], quest: ["elder_bark", "done"], coins: 50, opinion: 20, xp: 40 }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
