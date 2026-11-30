// Aldwin, scrivener on Quay Street (int_ald_scrivener): writes letters, deeds and the city's
// rolls; taught half the city its letters. His son Benedict is learning the trade.

import type { PersonDef } from "../../talk";

export const aldwin: PersonDef = {
  name: "Aldwin",
  title: "scrivener",
  ties: [{ who: "benedict", is: "son" }, { who: "aethelstan", is: "keeps the city's rolls" }, { who: "simon", is: "taught him his letters" }],
  looks: { kind: "village_elder", variant: "sky_white" },
  day: [
    { from: 7, at: "int_ald_scrivener/desk", doing: "writing", sit: true, acts: ["work"] },
    { from: 12, at: "int_ald_scrivener/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_scrivener/desk", doing: "writing", sit: true, acts: ["work"] },
    { from: 18, at: "int_ald_scrivener/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_scrivener/aldwin_bed", sleep: true },
  ],
  asleep: ["...whereas... the party of the first part..."],
  gifts: { love: ["scroll_mend"], like: ["@trinkets"], dislike: ["@meat"], hint: "anything written; scrolls." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Aldwin, scrivener. Letters, deeds, wills, the city's rolls. If you've ever had a letter from Aldermouth, I very likely wrote it.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "What's in the old rolls?", goto: "rolls" }, { text: "Farewell." }] },
      rolls: { say: "The dwarves of the Greyfells traded here, three hundred years ago: iron and gold for wine and cloth. Then the dragon came out of the north, burned their hall under the Greyspine, and took their king's crown into its hoard. The rolls say it sleeps there still. Aelfgifu at the tower says it doesn't.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
