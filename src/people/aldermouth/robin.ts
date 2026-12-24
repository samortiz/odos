// Robin, Hamon the bowyer's son (int_ald_bowyer): a fine shot, and knows it.

import type { PersonDef } from "../../talk";

export const robin: PersonDef = {
  name: "Robin",
  title: "the bowyer's son",
  ties: [{ who: "hamon", is: "father" }, { who: "benedict", is: "friend" }],
  looks: { kind: "village_child", variant: "green_red" },
  day: [
    { from: 7, at: "int_ald_bowyer/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 13, at: "aldermouth/wash", doing: "shooting", wander: 3 },
    { from: 17, at: "int_ald_bowyer/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_bowyer_upper/robin_bed", sleep: true },
  ],
  asleep: ["...a gull at a hundred paces..."],
  gifts: { love: ["hunting_bow"], like: ["@trinkets"], dislike: ["@flowers"], hint: "a bow of his own." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Robin. Best shot in Aldermouth. Ask anyone. Well, ask me." }, "Want to see me hit that post?"], options: [{ text: "Planning to shoot forever?", if: { noQuest: "yew_seed" }, goto: "yew" }, { text: "I've brought yew berries.", if: { quest: ["yew_seed", "bring"], has: ["yew_berries", 3] }, goto: "yew_done" }, { text: "Farewell." }] },
    yew: { say: "Forever. Father used to buy his staves from Uncle Ailward in Hillcrest, and Uncle Ailward charged him like a stranger. So I'll plant my own. Yews: they stand alone, along the Wend River above Ashford, by Grey Lake, in Hollin Wood, out in the fen. I need the berries, red ones, three. Poison, mind, the seed. You'd have to know a yew from a fir, which I can't, I only shoot them.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 6] }, do: { quest: ["yew_seed", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 6] }, goto: "yew_later" }, { text: "Not now.", goto: "hub" }] },
    yew_later: { say: "You'd bring me juniper. Learn your trees first.", options: [{ text: "Something else.", goto: "hub" }] },
    yew_done: { say: "Three! In forty years I'll cut a stave off these and think of you. Here: twenty of Father's broadheads. He won't count them. He will, but take them.", do: { take: ["yew_berries", 3], quest: ["yew_seed", "done"], give: ["broadhead_arrows", 20], coins: 15, opinion: 20, xp: 28 }, options: [{ text: "Something else.", goto: "hub" }] },
  } },
};
