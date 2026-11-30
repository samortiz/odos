// Juetta, Ermengarde the barber-surgeon's daughter (int_ald_healer): learning the knife and the needle.

import type { PersonDef } from "../../talk";

export const juetta: PersonDef = {
  name: "Juetta",
  title: "the surgeon's daughter",
  ties: [{ who: "ermengarde", is: "mother" }, { who: "rohese", is: "friend" }],
  looks: { kind: "village_maid", variant: "sanguine_fair" },
  day: [
    { from: 7, at: "int_ald_healer/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_healer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_healer/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 22, at: "int_ald_healer/juetta_bed", sleep: true },
  ],
  asleep: ["...over, under, pull..."],
  gifts: { love: ["@flowers"], like: ["@herbs"], dislike: ["@trophies"], hint: "flowers." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Juetta. I'm learning surgery. I practise stitches on pig skin. Want to see? No? Fair." }, "Hullo."], options: [{ text: "Farewell." }] } } },
};
