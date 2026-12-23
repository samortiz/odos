// Leofrun, Cynric the charcoal burner's wife (int_charcoal_hut): watches the clamps by day while
// he sleeps, and carries the charcoal to Millbrook.

import type { PersonDef } from "../../talk";

export const leofrun: PersonDef = {
  name: "Leofrun",
  title: "the charcoal burner's wife",
  ties: [{ who: "cynric", is: "husband" }, { who: "osric", is: "carries his charcoal to him (in Millbrook)" }],
  looks: { kind: "goodwife", variant: "grey_black" },
  day: [
    { from: 6, at: "vale_02/clamps", doing: "clamps", wander: 2, acts: ["work", "talk"] },
    { from: 11, at: "int_charcoal_hut/supper", doing: "home", wander: 0.5 },
    { from: 12, at: "vale_03/forge_yard", doing: "millbrook", wander: 2, acts: ["talk"] },
    { from: 15, at: "vale_02/clamps", doing: "clamps", wander: 2, acts: ["work"] },
    { from: 20, at: "int_charcoal_hut/home", doing: "home", wander: 1 },
    { from: 22, at: "int_charcoal_hut/leofrun_bed", sleep: true },
  ],
  asleep: ["...three days and three nights..."],
  gifts: { love: ["green_pottage", "@flowers"], like: ["@food", "@clothes"], dislike: ["charcoal"], hint: "flowers; anything clean. A green pottage, too." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { at: "millbrook" }, text: "Charcoal for Osric. He never says thank you. He pays, though." }, { if: { met: false }, text: "Leofrun; Cynric's wife. I watch the clamps by day, he watches them by night. We meet at supper." }, "Yes?"],
        options: [
          { text: "You look worried.", if: { noQuest: "cloudberries" }, goto: "berries" },
          { text: "I've brought cloudberries.", if: { quest: ["cloudberries", "bring"], has: ["cloudberries", 6] }, goto: "berries_done" },
          { text: "Farewell." },
        ],
      },
      berries: {
        say: "Cynric's name-day's coming, and he's had nothing but smoke and burnt bread for twenty years of them. His mother made him a cloudberry tart, once. They grow in Pine Marsh, south-west of here past the pines, on the hummocks, and hardly anywhere else. But I can't leave the clamps, and you need to know what you're looking at, or you come home with a bag of bog-myrtle. Six would do.",
        options: [
          { text: "I'll pick you six.", if: { skill: ["foraging", 3] }, do: { quest: ["cloudberries", "bring"] }, goto: "hub" },
          { text: "I'll pick you six.", if: { skillUnder: ["foraging", 3] }, goto: "berries_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      berries_later: { say: "Bless you, but you'd not know a ripe one from a stone. Go about with someone who forages first; Ailith in Millbrook, or that pedlar. Then come back.", options: [{ text: "Something else.", goto: "hub" }] },
      berries_done: {
        say: "Oh, look at them: like little lanterns. He'll have his tart. Here: it's all we've got, but it's honest, and fifteen copper besides.",
        do: { take: ["cloudberries", 6], quest: ["cloudberries", "done"], give: ["charcoal", 2], coins: 15, opinion: 20, xp: 15 },
        options: [{ text: "Happy name-day to him.", goto: "hub" }],
      },
    },
  },
};
