// Rohese, Master Aelred's assistant (int_ald_apothecary): does all the work, and will have the
// shop when he dies, which he refuses to.

import type { PersonDef } from "../../talk";

export const rohese: PersonDef = {
  name: "Rohese",
  title: "the apothecary's assistant",
  fights: { arm: "magic" },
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
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Rohese; I do the work. Master Aelred does the talking." }, "Yes?"],
        options: [
          { text: "You look harried.", if: { noQuest: "orchid_tubers" }, goto: "salep" },
          { text: "I've brought orchid tubers.", if: { quest: ["orchid_tubers", "bring"], has: ["orchid_tuber", 3] }, goto: "salep_done" },
          { text: "Farewell." },
        ],
      },
      salep: {
        say: "The master will drink nothing but salep when it's cold, and complains of everything else, and I've no orchid tubers left to make it. The marsh orchid grows in Rushmere Fen, on the Hill Road side, and in Hollin Wood, and in few places besides. Digging the tuber without killing the plant is a forager's job, and a good forager's. Three would see him to spring.",
        options: [
          { text: "I'll dig you three.", if: { skill: ["foraging", 7] }, do: { quest: ["orchid_tubers", "bring"] }, goto: "hub" },
          { text: "I'll dig you three.", if: { skillUnder: ["foraging", 7] }, goto: "salep_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      salep_later: { say: "Thank you, but an orchid's no plant for a beginner. When you know your plants better.", options: [{ text: "Something else.", goto: "hub" }] },
      salep_done: {
        say: "Good fat ones. That's the winter quiet, then. I can't pay what they're worth, the master keeps the box, but take this: one of his recipes. I copied it out for myself. He'll never know; he never reads his own book.",
        do: { take: ["orchid_tuber", 3], quest: ["orchid_tubers", "done"], give: "recipe_potion_bear_regular", coins: 20, opinion: 20, xp: 30 },
        options: [{ text: "Thank you.", goto: "hub" }],
      },
    },
  },
};
