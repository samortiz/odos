// Agnes, Herlewin's wife (int_ald_store).

import type { PersonDef } from "../../talk";

export const agnes: PersonDef = {
  name: "Agnes",
  title: "the grocer's wife",
  ties: [{ who: "herlewin", is: "husband" }, { who: "ida", is: "friend" }],
  looks: { kind: "market_woman", variant: "base" },
  day: [
    { from: 7, at: "int_ald_store/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_store/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_store/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_store_upper/agnes_bed", sleep: true },
  ],
  asleep: ["...the account book..."],
  gifts: { love: ["@flowers"], like: ["@trinkets"], dislike: ["@hides"], hint: "flowers." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Agnes; Herlewin's wife. Don't let him overcharge you. He will." }, "Yes, dear?"], options: [{ text: "How's the store?", if: { noQuest: "chequers" }, goto: "chequer" }, { text: "I've brought chequers.", if: { quest: ["chequers", "bring"], has: ["chequers", 4] }, goto: "chequer_done" }, { text: "Farewell." }] },
    chequer: { say: "Herlewin sells nails and rope. I'd sell chequers, if I had any: the brown fruit off the wild service tree, rotted soft. Sweet as dates, and the old folk pay anything for them. The trees stand on their own, one here, one there, out in the fields. Four, to start.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 4] }, do: { quest: ["chequers", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 4] }, goto: "chequer_later" }, { text: "Not now.", goto: "hub" }] },
    chequer_later: { say: "You'd bring me haws. Learn your trees, dear.", options: [{ text: "Something else.", goto: "hub" }] },
    chequer_done: { say: "Lovely. Leave them a week and they'll be soft. Here: in a pottage of meal, so. Chequer pottage. And fifteen copper, out of Herlewin's drawer.", do: { take: ["chequers", 4], quest: ["chequers", "done"], recipe: "chequer_pottage", coins: 15, opinion: 20, xp: 22 }, options: [{ text: "Something else.", goto: "hub" }] },
  } },
};
