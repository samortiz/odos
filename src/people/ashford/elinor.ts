// Elinor, Brand and Sabine's girl (int_ash_mason): plays on the square, and wants to see her
// grandmother's bees in Hillcrest. Sends the player to ask Elgiva about them (quest "elinors_hive").

import type { PersonDef } from "../../talk";

export const elinor: PersonDef = {
  name: "Elinor",
  title: "the mason's girl",
  ties: [{ who: "brand", is: "father" }, { who: "sabine", is: "mother" }, { who: "tobin", is: "friend" }, { who: "elgiva", is: "grandmother (in Hillcrest)" }],
  looks: { kind: "village_child", variant: "murrey_dark" },
  day: [
    { from: 7, at: "int_ash_mason/home", doing: "home", wander: 1.5 },
    { from: 9, at: "ashford/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ash_mason/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_ash_mason/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_ash_mason/elinor_bed", sleep: true },
  ],
  asleep: ["...buzz... buzz..."],
  gifts: { love: ["@flowers"], like: ["@berries"], dislike: ["@hides"], hint: "flowers, any flowers." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "I'm Elinor. Do you know any songs? Tobin only knows one and it's rude.", options: [{ text: "Not many.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "What do you want to be?", goto: "be" }, { text: "Your grandmother says the hive is yours.", if: { quest: ["elinors_hive", "elinor"] }, goto: "hive_done" }, { text: "About your grandmother...", if: { quest: ["elinors_hive", "elgiva"] }, goto: "hive_remind" }, { text: "Farewell." }] },
      be: { say: "A beekeeper, like Grandmother in Hillcrest. Bees don't argue. Father argues with the moot hall wall every day.", options: [{ text: "Has she room for a beekeeper?", if: { noQuest: "elinors_hive" }, goto: "hive" }, { text: "Something else.", goto: "hub" }] },
      hive: { say: "I don't know! Nobody will ask her. Mother says when I'm older, and I've been older twice. Will you ask? Grandmother Elgiva, on Back Lane in Hillcrest, with the hives behind. Ask if I can have a hive. A small one.", options: [{ text: "I'll ask her.", do: { quest: ["elinors_hive", "elgiva"] }, goto: "hive_remind" }, { text: "Not now.", goto: "hub" }] },
      hive_remind: { say: "Say it's for Elinor. Say I'm not afraid of being stung. Say I've been stung four times.", options: [{ text: "Something else.", goto: "hub" }] },
      hive_done: {
        say: "It's got my NAME on it? I'm going to tell Tobin. I'm going to tell everyone. Here, it's my saved-up money, and Mother put some in, because you went all that way.",
        do: { quest: ["elinors_hive", "done"], coins: 30, opinion: 20, xp: 40 },
        options: [{ text: "Mind the stings, beekeeper.", goto: "hub" }],
      },
    },
  },
};
