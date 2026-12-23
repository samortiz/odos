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
      hub: {
        say: "Yes?",
        options: [
          { text: "What's in the old rolls?", goto: "rolls" },
          { text: "What are you copying?", if: { noQuest: "fern_seed" }, goto: "herbal" },
          { text: "I've brought fern seed.", if: { quest: ["fern_seed", "bring"], has: ["fern_seed", 2] }, goto: "herbal_done" },
          { text: "Farewell." },
        ],
      },
      herbal: {
        say: "An old herbal, for Dame Isabel. It says fern seed, gathered at midnight, makes the bearer unseen. I have copied that sentence four times in my life and never once known if it was true. It falls from the ferns under the trees only in the dark hours, eleven to three, and few have ever found it. Two seeds. I should like to know, before I copy it a fifth time.",
        options: [
          { text: "I'll find you two.", if: { skill: ["foraging", 10] }, do: { quest: ["fern_seed", "bring"] }, goto: "hub" },
          { text: "I'll find you two.", if: { skillUnder: ["foraging", 10] }, goto: "herbal_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      herbal_later: { say: "The herbal says only the wise find it. I take that to mean those who know plants very well indeed. Come back when you do.", options: [{ text: "Something else.", goto: "hub" }] },
      herbal_done: {
        say: "Fern seed. I'm holding it. Can you see me? ...You can. Well. That's one sentence I may strike out. Take this, from the same book: a draught that uses it, which I think less foolish. I made a fair copy.",
        do: { take: ["fern_seed", 2], quest: ["fern_seed", "done"], give: "recipe_potion_calling_strong", opinion: 20, xp: 40 },
        options: [{ text: "Thank you.", goto: "hub" }],
      },
      rolls: { say: "The dwarves of the Greyfells traded here, three hundred years ago: iron and gold for wine and cloth. Then the dragon came out of the north, burned their hall under the Greyspine, and took their king's crown into its hoard. The rolls say it sleeps there still. Aelfgifu at the tower says it doesn't.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
