// Beatrix, Warin the rope-maker's wife (int_ald_ropemaker): spins the yarn. Wants nettle fibre for a
// light line (quest "rope_yarn").

import type { PersonDef } from "../../talk";

export const beatrix: PersonDef = {
  name: "Beatrix",
  title: "the rope-maker's wife",
  ties: [{ who: "warin", is: "husband" }, { who: "muriel", is: "friend" }],
  looks: { kind: "goodwife", variant: "madder" },
  day: [
    { from: 6, at: "int_ald_ropemaker/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_ropemaker/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_ropemaker/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_ropemaker/beatrix_bed", sleep: true },
  ],
  asleep: ["...spin, spin..."],
  gifts: { love: ["@flowers"], like: ["@food"], dislike: ["@hides"], hint: "flowers." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Beatrix; Warin's wife. I spin, he walks backwards. We get by." }, "Yes?"],
        options: [
          { text: "What do you spin?", if: { noQuest: "rope_yarn" }, goto: "rope_yarn" },
          { text: "I've brought your nettle fibre.", if: { quest: ["rope_yarn", "bring"], questReady: "rope_yarn" }, goto: "rope_yarn_done" },
          { text: "About the nettle fibre...", if: { quest: ["rope_yarn", "bring"] }, goto: "rope_yarn_remind" },
          { text: "Farewell." },
        ],
      },
      rope_yarn: {
        say: "Hemp, for rope. But Eustace wants a light line that won't rot in salt, and that's nettle, and nobody will pick me nettles. I can't think why. Six good hanks of the fibre would do it. They grow all about the city, on any rough ground.",
        options: [{ text: "I'll bring you six.", if: { skill: ["foraging", 5] }, do: { quest: ["rope_yarn", "bring"] }, goto: "rope_yarn_remind" }, { text: "I'll bring you six.", if: { skillUnder: ["foraging", 5] }, goto: "rope_yarn_later" }, { text: "Not now.", goto: "hub" }],
      },
      rope_yarn_later: { say: "It's kind of you, but a nettle has to be stripped right or you get string, and short string. Learn a little foraging, and come back to me.", options: [{ text: "Something else.", goto: "hub" }] },
      rope_yarn_remind: { say: "Six of nettle fibre. The stalks, mind, stripped, not the tops: the tops are for soup.", options: [{ text: "Something else.", goto: "hub" }] },
      rope_yarn_done: {
        say: "Six, and well stripped! You've done this before. Look at your poor hands. Warin will be walking backwards till Tuesday. Here, and buy yourself some gloves.",
        do: { take: ["nettle_fibre", 6], quest: ["rope_yarn", "done"], coins: 50, opinion: 20, xp: 40 },
        options: [{ text: "They only sting a little.", goto: "hub" }],
      },
    },
  },
};
