// Aldwin, scrivener on Quay Street (int_ald_scrivener): writes letters, deeds and the city's
// rolls; taught half the city its letters. Wants word of the Old Works, deep in the sewers (the quest
// "old_works"). His son Benedict is learning the trade.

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
          { text: "What do the rolls say of the sewers?", if: { noQuest: "old_works" }, goto: "works" },
          { text: "I took a rubbing of your inscription.", if: { quest: ["old_works", "inscription"], has: ["old_works_rubbing", 1] }, goto: "works_read" },
          { text: "About the inscription...", if: { quest: ["old_works", "inscription"], lacks: "old_works_rubbing" }, goto: "works_remind" },
          { text: "This was in the Warden's keeping.", if: { quest: ["old_works", "seal"], has: ["wardens_seal", 1] }, goto: "works_done" },
          { text: "About the Warden...", if: { quest: ["old_works", "seal"], lacks: "wardens_seal" }, goto: "warden_remind" },
          { text: "Why do the sewers change?", if: { quest: ["old_works", "done"] }, goto: "works_why" },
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
      works: {
        say: [
          { if: { any: [{ level: 9 }, { sewer: 15 }] }, text: "That we did not dig them. The city's first roll grants the earl \"the river, the hill, and the drains thereunder\", and it is older than the city. Old Works, it calls them. Somebody was here before us, who built in great dressed stone, and went down a very long way. There is said to be a writing, on a stone about the thirtieth level. Nobody who can read has ever gone to look. I can read. I am sixty-one, and I have a bad hip." },
          "That they are old, and that people who go to look at them do not always come back and tell the scrivener. When you have been down a good way, fifteen levels, say, and come up again, ask me properly.",
        ],
        options: [{ text: "I'll take you a rubbing.", if: { any: [{ level: 9 }, { sewer: 15 }] }, do: { quest: ["old_works", "inscription"] }, goto: "works_remind" }, { text: "Something else.", goto: "hub" }],
      },
      works_remind: { say: "The thirtieth level. A standing stone, with writing cut in it: lay paper on it, and rub it with charcoal, and bring me the paper. It is a level with something large living in the water, by the one account I have, which stops in the middle of a line.", options: [{ text: "Something else.", goto: "hub" }] },
      works_read: {
        say: "Give me the lamp. ...It is dwarf-hand, but older than any dwarf I've read. \"We dug to the water that was before the hill, and it rose, and it looked for the way we had come. So we bade the stones walk, that it should not learn the way. While the Warden keeps the seal, no road below shall lie as it lay.\" Well. That is not a curse, then. That is a lock. I should very much like to see that seal: it will be fifty levels down, if they counted as we do. And I should like you to think about whether to fetch it.",
        do: { take: "old_works_rubbing", quest: ["old_works", "seal"], give: "ring_of_mending", coins: 250, opinion: 20, xp: 400 },
        options: [{ text: "I'll fetch it.", goto: "warden_remind" }, { text: "I'll think about it.", goto: "hub" }],
      },
      warden_remind: { say: "The fiftieth level. The Warden is a thing of stone, by the writing, and there's no reasoning with a lock. Wace's father used to say a hammer, for stone men. The seal will be in whatever it stands guard over.", do: { foe: { warden_golem: ["cut", "pierce"] } }, options: [{ text: "Something else.", goto: "hub" }] },
      works_done: {
        say: "It's warm. Is it warm? ...There is more, round the rim. \"Break the Warden, and the stones will make another. Take the seal, and it will strike another. We are not such fools as to build one lock.\" Oh, that's very good. So the city may sleep, and I may have this for my desk. I shall write it all down, and nobody will believe me, and it will be true. Take this. It was in the earl's chest, with the first roll, and it was never made for an earl.",
        do: { take: "wardens_seal", quest: ["old_works", "done"], world: "old_works_read", give: "helm_of_the_mountain_king", coins: 900, opinion: 40, xp: 1200 },
        options: [{ text: "So why do the sewers change?", goto: "works_why" }, { text: "Something else.", goto: "hub" }],
      },
      works_why: { say: "Because they were told to, by people who had met something at the bottom and didn't want it following them home. Every night the stones walk, and every road that led up leads somewhere else. It has nothing to do with rats, whatever Dodda says. Nor with sin. I have written to Wido about the magic, and he has written back, with a drawing.", options: [{ text: "Something else.", goto: "hub" }] },
      rolls: { say: [{ if: { world: "dragon_slain" }, text: "The dwarves of the Greyfells traded here, three hundred years ago: iron and gold for wine and cloth. Then the dragon came out of the north, burned their hall under the Greyspine, and took their king's crown into its hoard. And there the rolls stopped, until you. I've written the last line in myself, in my best hand." }, "The dwarves of the Greyfells traded here, three hundred years ago: iron and gold for wine and cloth. Then the dragon came out of the north, burned their hall under the Greyspine, and took their king's crown into its hoard. The rolls say it sleeps there still. Aelfgifu at the tower says it doesn't."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
