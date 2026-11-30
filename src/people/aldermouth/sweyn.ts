// Sweyn, fisherman (int_ald_fishmonger): fished the north coast until an ogre began smashing the
// boats drawn up there (quest "north_ogre"). Bertrade's husband.

import type { PersonDef } from "../../talk";

export const sweyn: PersonDef = {
  name: "Sweyn",
  title: "fisherman",
  ties: [{ who: "bertrade", is: "wife" }, { who: "ulf", is: "fishes the same sea (in Gullhaven)" }],
  looks: { kind: "farmer", variant: "woad_white" },
  day: [
    { from: 5, at: "aldermouth/dock_a", doing: "boats", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ald_fishmonger/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/dock_b", doing: "boats", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ald_inn/door_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_fishmonger/sweyn_bed", sleep: true },
  ],
  asleep: ["...the ogre... my boat..."],
  gifts: { love: ["mead"], like: ["@drink", "@fish"], dislike: ["@flowers"], hint: "mead." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Clear off." },
      first: { say: "Sweyn. I fished the north coast, best grounds on the island. Then the ogre came.", options: [{ text: "Ogre?", goto: "ogre" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: "What is it?",
        options: [
          { text: "Tell me about the ogre.", if: { noQuest: "north_ogre" }, goto: "ogre" },
          { text: "The ogre on the north coast is dead.", if: { quest: ["north_ogre", "kill"], questReady: "north_ogre" }, goto: "ogre_done" },
          { text: "About the ogre...", if: { quest: ["north_ogre", "kill"] }, goto: "ogre_remind" },
          { text: "Farewell." },
        ],
      },
      ogre: {
        say: [
          { if: { level: 6 }, text: "On the north coast, north-east past the fields. Smashed three boats drawn up on the shingle, and the men in one. There's a great wolf pack there too. Kill it, and the north grounds are ours again." },
          "Big as a hut and it eats men. It's no job for you, not yet. Get some scars first.",
        ],
        options: [{ text: "I'll kill it.", if: { level: 6 }, do: { quest: ["north_ogre", "kill"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      ogre_remind: { say: "The north coast, north-east past the fields. Mind the wolves.", options: [{ text: "Something else.", goto: "hub" }] },
      ogre_done: {
        say: "Dead? We'll fish the north grounds by the week's end. Here: three silver, from every boat in the harbour, and a salmon from the first catch.",
        do: { quest: ["north_ogre", "done"], world: "north_ogre_slain", coins: 300, give: "salmon", opinion: 30, xp: 180 },
        options: [{ text: "Good fishing.", goto: "hub" }],
      },
    },
  },
};
