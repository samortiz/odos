// Benedict, Aldwin the scrivener's son (int_ald_scrivener): learning to write, and would rather
// be at the harbour.

import type { PersonDef } from "../../talk";

export const benedict: PersonDef = {
  name: "Benedict",
  title: "the scrivener's son",
  ties: [{ who: "aldwin", is: "father" }, { who: "robin", is: "friend" }],
  looks: { kind: "farmer", variant: "sky_red" },
  day: [
    { from: 7, at: "int_ald_scrivener/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 13, at: "aldermouth/harbour", doing: "harbour", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_ald_scrivener/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_scrivener/benedict_bed", sleep: true },
  ],
  asleep: ["...a ship! ...no, a blot..."],
  gifts: { love: ["fishermans_stew", "fishing_rod"], like: ["@fish"], dislike: ["@trinkets"], hint: "a fishing rod, or a fisherman's stew; anything but ink." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Benedict. Father wants me a scrivener. I want to fish. Guess who wins." }, "Hullo."], options: [{ text: "Farewell." }] } } },
};
