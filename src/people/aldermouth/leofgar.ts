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
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Leofgar. Eels. There's an eel-man in Ashford who uses bread for bait. Bread! Tell him worms." }, "Hm?"], options: [{ text: "What's under the grate by the river?", goto: "sewers" }, { text: "Farewell." }] },
    sewers: { say: "Eels. Some of them this long, white as candles, and no eyes. I had one up out of the grate on a line and I put it back. And claws in the deep cisterns, crayfish as big as a dog. As for it changing: it's the tide. Everything down there floats. Nobody listens.", options: [{ text: "Something else.", goto: "hub" }] }, } },
};
