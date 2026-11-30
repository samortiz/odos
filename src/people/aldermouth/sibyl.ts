// Sibyl, Roland the swordsmith's wife (int_ald_weaponsmith).

import type { PersonDef } from "../../talk";

export const sibyl: PersonDef = {
  name: "Sibyl",
  title: "the swordsmith's wife",
  ties: [{ who: "roland", is: "husband" }, { who: "amice", is: "friend" }],
  looks: { kind: "goodwife", variant: "russet_fair" },
  day: [
    { from: 7, at: "int_ald_weaponsmith/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_weaponsmith/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_weaponsmith/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_weaponsmith/sibyl_bed", sleep: true },
  ],
  asleep: ["...Roland, the forge... it's late..."],
  gifts: { love: ["@flowers"], like: ["@clothes"], dislike: ["@weapons"], hint: "flowers; anything not sharp." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Sibyl; Roland's wife. He'll talk to you about steel until you weep. Come to me for anything else." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
