// Ansel, the miller (int_ald_miller): grinds the fields' corn at the mill on the Alder River (int_ald_mill). Married to
// Cecilia, with a boy, Jordan.

import type { PersonDef } from "../../talk";

export const ansel: PersonDef = {
  name: "Ansel",
  title: "miller",
  ties: [{ who: "cecilia", is: "wife" }, { who: "jordan", is: "son" }, { who: "walter", is: "sells him flour" }, { who: "aylmer", is: "grinds his corn" }],
  looks: { kind: "townsman", variant: "base" },
  day: [
    { from: 5, at: "int_ald_mill/stones", doing: "milling", wander: 1.5, acts: ["work"] },
    { from: 12, at: "int_ald_miller/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_mill/stones", doing: "milling", wander: 1.5, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/long_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_miller/ansel_bed", sleep: true },
  ],
  asleep: ["...a sack and a half... the stones are dull..."],
  gifts: { love: ["sweet_porridge", "wild_oats"], like: ["@drink", "@food"], dislike: ["@hides"], hint: "grain; sweet porridge best." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Ansel. Miller. Every loaf in Aldermouth went through my stones. Dodda keeps the rats off; Herlewin keeps the profit." }, "Eh?"], options: [{ text: "How's the milling?", if: { noQuest: "corncockle" }, goto: "cockle" }, { text: "I've brought corncockle seed.", if: { quest: ["corncockle", "bring"], has: ["corncockle_seed", 5] }, goto: "cockle_done" }, { text: "Farewell." }] },
    cockle: { say: "Bad. Somebody's corn has cockle in it, the black seed of the corncockle, and it goes through my stones and into my flour and makes folk sick, and they blame me. I want a handful to put on the table at the Anchor and say: that. Weed that. It grows in the corn out in the fields. Five seeds will do. Don't eat them.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 5] }, do: { quest: ["corncockle", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 5] }, goto: "cockle_later" }, { text: "Not now.", goto: "hub" }] },
    cockle_later: { say: "You'd bring me rye. Learn your weeds first.", options: [{ text: "Something else.", goto: "hub" }] },
    cockle_done: { say: "That's the devil. Black as sin. They'll see it tonight, every farmer in the Anchor. Thirty copper, and a loaf made from clean flour.", do: { take: ["corncockle_seed", 5], quest: ["corncockle", "done"], coins: 30, give: ["loaf_of_bread", 2], opinion: 20, xp: 25 }, options: [{ text: "Something else.", goto: "hub" }] },
  } },
};
