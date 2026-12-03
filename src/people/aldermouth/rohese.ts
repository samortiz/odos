// Rohese, Master Aelred's assistant (int_ald_apothecary): does all the work, and will have the
// shop when he dies, which he refuses to.

import type { PersonDef } from "../../talk";

export const rohese: PersonDef = {
  name: "Rohese",
  title: "the apothecary's assistant",
  ties: [{ who: "aelred", is: "master" }, { who: "juetta", is: "friend" }],
  looks: { kind: "village_maid", variant: "dark" },
  day: [
    { from: 6, at: "int_ald_apothecary/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "aldermouth/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ald_apothecary/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 22, at: "int_ald_apothecary_upper/rohese_bed", sleep: true },
  ],
  asleep: ["...two drams, Master, not three..."],
  gifts: { love: ["@herbs"], like: ["@flowers"], dislike: ["@drink"], hint: "herbs." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Rohese; I do the work. Master Aelred does the talking." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
