// Cecilia, Ansel the miller's wife (int_ald_miller).

import type { PersonDef } from "../../talk";

export const cecilia: PersonDef = {
  name: "Cecilia",
  title: "the miller's wife",
  ties: [{ who: "ansel", is: "husband" }, { who: "jordan", is: "son" }, { who: "alice", is: "friend" }],
  looks: { kind: "market_woman", variant: "green_russet" },
  day: [
    { from: 6, at: "int_ald_miller/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/mill_lane", doing: "neighbours", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_miller/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 16, at: "int_ald_miller/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_miller/cecilia_bed", sleep: true },
  ],
  asleep: ["...Jordan, come in..."],
  gifts: { love: ["blackberries"], like: ["@berries", "@flowers"], dislike: ["@fish"], hint: "berries." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false, hired: "jordan" }, text: "Cecilia; the miller's wife. And you're who my Jordan works for. Then I know where he is. It's the first time in nine years." }, { if: { met: false }, text: "Cecilia; the miller's wife. Have you seen my Jordan? He's always somewhere he shouldn't be." }, "Yes, dear?"], options: [{ text: "You look tired.", if: { noQuest: "elm_bark" }, goto: "elm" }, { text: "I've brought elm bark.", if: { quest: ["elm_bark", "bring"], has: ["slippery_elm_bark", 3] }, goto: "elm_done" }, { text: "Farewell." }] },
    elm: { say: "Mother's had a fever four days. Godgifu says elm gruel, the bark of the slippery elm, the soft inside of it. There's one or two elms in the city and a few out in the fields, but I can't tell an elm from an ash and I've the mill and Jordan's father and Mother. Three strips, if you would.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 4] }, do: { quest: ["elm_bark", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 4] }, goto: "elm_later" }, { text: "Not now.", goto: "hub" }] },
    elm_later: { say: "Kind of you, but would you know an elm? I wouldn't. Learn your trees and come back, if she's still poorly.", options: [{ text: "Something else.", goto: "hub" }] },
    elm_done: { say: "Slippery as soap. That's it. Bless you. Here, twenty copper and three of our loaves; flour's the one thing a mill has plenty of.", do: { take: ["slippery_elm_bark", 3], quest: ["elm_bark", "done"], coins: 20, give: ["loaf_of_bread", 3], opinion: 20, xp: 22 }, options: [{ text: "Something else.", goto: "hub" }] },
  } },
};
