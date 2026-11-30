// Jordan, the miller's boy (int_ald_miller): always somewhere he shouldn't be.

import type { PersonDef } from "../../talk";

export const jordan: PersonDef = {
  name: "Jordan",
  title: "the miller's boy",
  ties: [{ who: "ansel", is: "father" }, { who: "cecilia", is: "mother" }, { who: "robin", is: "follows him about" }],
  looks: { kind: "village_child", variant: "weld_flaxen" },
  day: [
    { from: 7, at: "int_ald_miller/home", doing: "home", wander: 1 },
    { from: 9, at: "aldermouth/harbour", doing: "harbour", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ald_miller/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/wash", doing: "playing", wander: 4 },
    { from: 17, at: "int_ald_miller/home", doing: "home", wander: 1 },
    { from: 20, at: "int_ald_miller/jordan_bed", sleep: true },
  ],
  asleep: ["...a dragon... a real one..."],
  gifts: { love: ["dragon_scale"], like: ["@trinkets", "@berries"], dislike: ["@herbs"], hint: "anything from a monster." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { world: "dragon_slain" }, text: "You killed the DRAGON! Is it true? Was it big? Was it bigger than the mill?" }, { if: { met: false }, text: "Jordan. Have you killed anything big? How big?" }, "Tell me about a monster!"], options: [{ text: "Farewell." }] } } },
};
