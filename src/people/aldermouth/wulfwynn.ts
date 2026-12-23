// Wulfwynn, Osgod the farmer's wife (int_ald_farm_a): keeps the dairy.

import type { PersonDef } from "../../talk";

export const wulfwynn: PersonDef = {
  name: "Wulfwynn",
  title: "the farmer's wife",
  ties: [{ who: "osgod", is: "husband" }, { who: "edda", is: "neighbour" }],
  looks: { kind: "goodwife", variant: "murrey_grey" },
  day: [
    { from: 5, at: "int_ald_farm_a/home", doing: "dairy", wander: 1, acts: ["work"] },
    { from: 9, at: "aldermouth_fields_east/osgod_yard", doing: "yard", wander: 3, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_farm_a/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_farm_a/home", doing: "dairy", wander: 1, acts: ["work"] },
    { from: 20, at: "int_ald_farm_a/wulfwynn_bed", sleep: true },
  ],
  asleep: ["...churn... churn..."],
  gifts: { love: ["@flowers"], like: ["@food"], dislike: ["@trophies"], hint: "flowers." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Wulfwynn; Osgod's wife. Have a cup of milk. It's what we've got." }, "Yes, love?"], options: [{ text: "Anything I can do on the farm?", if: { noQuest: "goosefoot_seed" }, goto: "seed" }, { text: "I've brought fat-hen seed.", if: { quest: ["goosefoot_seed", "bring"], has: ["fat_hen_seed", 6] }, goto: "seed_done" }, { text: "Farewell." }] },
    seed: { say: "Osgod's weeded out every fat-hen in the farm, the great fool, and now I can't make my porridge. It grows in the furrows, all over these fields, anybody's but ours. The seed, mind, the little black seed off the top, not the leaves. Six handfuls.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 3] }, do: { quest: ["goosefoot_seed", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 3] }, goto: "seed_later" }, { text: "Not now.", goto: "hub" }] },
    seed_later: { say: "You'd strip me goosegrass. Go out with someone who forages first, love.", options: [{ text: "Something else.", goto: "hub" }] },
    seed_done: { say: "That's it. Now I'll show you: the leaves and the seed together, boiled down. Goosefoot porridge. Osgod'll eat three bowls and say he doesn't like it. And take some cheese.", do: { take: ["fat_hen_seed", 6], quest: ["goosefoot_seed", "done"], recipe: "goosefoot_porridge", give: ["wedge_of_cheese", 2], opinion: 20, xp: 19 }, options: [{ text: "Something else.", goto: "hub" }] },
  } },
};
