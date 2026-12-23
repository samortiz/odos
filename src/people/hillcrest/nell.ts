// Nell, Cuthred and Alys's girl (int_hill_drover): wins every game on the square, by biting.

import type { PersonDef } from "../../talk";

export const nell: PersonDef = {
  name: "Nell",
  title: "the drover's girl",
  ties: [{ who: "cuthred", is: "father" }, { who: "alys", is: "mother" }, { who: "hal", is: "friend" }],
  looks: { kind: "village_child", variant: "murrey_dark" },
  day: [
    { from: 7, at: "int_hill_drover/home", doing: "home", wander: 1.5 },
    { from: 9, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_hill_drover/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_hill_drover/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_hill_drover/nell_bed", sleep: true },
  ],
  asleep: ["...I win... I win..."],
  gifts: { love: ["@berries"], like: ["loaf_of_bread"], dislike: ["@clothes"], hint: "berries." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "I'm Nell. I'm the Crown bandits. I'm winning.", options: [{ text: "So I hear.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "Who's winning?", if: { noQuest: "four_leaf" }, goto: "luck" }, { text: "I've found a four-leaf clover.", if: { quest: ["four_leaf", "bring"], has: ["four_leaf_clover", 1] }, goto: "luck_done" }, { text: "Farewell." }] },
      luck: { say: "Me. But Hal says he's got a four-leaf clover and that's why he won yesterday, and he hasn't, he's a liar. I want a real one. Then I'll win always. There's clover all over the downs. You find one. You're grown up.", options: [{ text: "I'll find one.", if: { skill: ["foraging", 10] }, do: { quest: ["four_leaf", "bring"] }, goto: "hub" }, { text: "I'll find one.", if: { skillUnder: ["foraging", 10] }, goto: "luck_later" }, { text: "Not now.", goto: "hub" }] },
      luck_later: { say: "That's not one. That's three and a bit of grass. You're no good at it.", options: [{ text: "Something else.", goto: "hub" }] },
      luck_done: { say: "Four! Count them! Hal's going to cry. Here, you can have this, I found it in the trough. It's not mine. Well, it is now, and now it's yours.", do: { take: ["four_leaf_clover", 1], quest: ["four_leaf", "done"], give: "knotwork_ring", opinion: 20, xp: 40 }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
