// Leofgar, eel-man (int_ald_leofgar): sets eel traps where the Alder River meets the sea.

import type { PersonDef } from "../../talk";

export const leofgar: PersonDef = {
  name: "Leofgar",
  title: "eel-man",
  ties: [{ who: "leof", is: "a fellow eel-catcher (in Ashford); they argue by message about bait" }],
  looks: { kind: "blacksmith", variant: "base" },
  day: [
    { from: 5, at: "aldermouth/wash", doing: "traps", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ald_leofgar/home", doing: "home", wander: 0.5 },
    { from: 14, at: "aldermouth/wash", doing: "traps", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ald_leofgar/home", doing: "home", wander: 0.5 },
    { from: 21, at: "int_ald_leofgar/leofgar_bed", sleep: true },
  ],
  asleep: ["...worms. Not bread. Worms..."],
  gifts: { love: ["fishermans_stew", "eel"], like: ["@fish"], dislike: ["@clothes"], hint: "an eel, or a fisherman's stew." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Leofgar. Eels. There's an eel-man in Ashford who uses bread for bait. Bread! Tell him worms." }, "Hm?"], options: [{ text: "Farewell." }] } } },
};
