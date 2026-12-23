// Benedict, Aldwin the scrivener's son (int_ald_scrivener): learning to write, and would rather
// be at the harbour.

import type { PersonDef } from "../../talk";

export const benedict: PersonDef = {
  name: "Benedict",
  title: "the scrivener's son",
  ties: [{ who: "aldwin", is: "father" }, { who: "robin", is: "friend" }],
  looks: { kind: "lad", variant: "base" },
  day: [
    { from: 7, at: "int_ald_scrivener/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 13, at: "aldermouth/harbour", doing: "harbour", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_ald_scrivener/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_scrivener/benedict_bed", sleep: true },
  ],
  asleep: ["...a ship! ...no, a blot..."],
  gifts: { love: ["fishermans_stew", "fishing_rod"], like: ["@fish"], dislike: ["@trinkets"], hint: "a fishing rod, or a fisherman's stew; anything but ink." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Benedict. Father wants me a scrivener. I want to fish. Guess who wins." }, "Hullo."], options: [{ text: "You look like you've done something.", if: { noQuest: "cherry_gum" }, goto: "gum" }, { text: "I've brought cherry gum.", if: { quest: ["cherry_gum", "bring"], has: ["cherry_gum", 2] }, goto: "gum_done" }, { text: "Farewell." }] },
    gum: { say: "I knocked over Father's good ink. All of it. The new pot needs cherry gum, the amber stuff off a wild cherry, and I don't know where any cherries are, and he'll be back from the guildhall on Friday. There's one in the city somewhere, and some out in the fields. Two lumps. Please.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 6] }, do: { quest: ["cherry_gum", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 6] }, goto: "gum_later" }, { text: "Not now.", goto: "hub" }] },
    gum_later: { say: "You don't know either, do you? Nobody knows anything useful.", options: [{ text: "Something else.", goto: "hub" }] },
    gum_done: { say: "Amber! That's it! Twenty copper, it's all I've got. If Father asks, you never saw me.", do: { take: ["cherry_gum", 2], quest: ["cherry_gum", "done"], coins: 20, opinion: 20, xp: 28 }, options: [{ text: "Something else.", goto: "hub" }] },
  } },
};
