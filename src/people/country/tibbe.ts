// Tibbe, Wigmund and Aediva's boy, potboy at the Holly Bush (int_holly_bush): wants to be a forester
// like Wybert, and dares not ask him (quest "foresters_boy").

import type { PersonDef } from "../../talk";

export const tibbe: PersonDef = {
  name: "Tibbe",
  title: "potboy at the Holly Bush",
  ties: [{ who: "wigmund", is: "father" }, { who: "aediva", is: "mother" }, { who: "wybert", is: "his hero (the forester, in Hillcrest)" }],
  looks: { kind: "village_child", variant: "murrey_dark" },
  day: [
    { from: 7, at: "int_holly_bush/serving", wander: 2, acts: ["work", "talk"] },
    { from: 13, at: "hollin_wood/inn_yard", doing: "yard", wander: 3, acts: ["work"] },
    { from: 16, at: "int_holly_bush/serving", wander: 2, acts: ["work", "talk"] },
    { from: 21, at: "int_holly_bush_chambers/tibbe_bed", sleep: true },
  ],
  asleep: ["...a stag... a twelve-pointer..."],
  gifts: { love: ["hedgerow_pudding", "hunting_bow"], like: ["@trophies", "@berries"], dislike: ["@flowers"], hint: "a bow, to be a forester. Hedgerow pudding." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Tibbe. I'm going to be a forester, like Wybert. He let me hold his bow once." }, "More ale?"],
        options: [
          { text: "Have you asked Wybert to take you on?", if: { noQuest: "foresters_boy" }, goto: "ask" },
          { text: "I've spoken to Wybert.", if: { quest: ["foresters_boy", "tibbe"] }, goto: "ask_done" },
          { text: "About Wybert...", if: { quest: ["foresters_boy", "wybert"] }, goto: "ask_remind" },
          { text: "Farewell." },
        ],
      },
      ask: {
        say: "No! What if he says no? Then I'm a potboy. If nobody's asked, I'm a forester who hasn't started. ...You could ask him. He rides the wood by day, and he's at the Shepherd's Rest in Hillcrest of an evening. Don't say I was frightened.",
        options: [{ text: "I'll ask him.", do: { quest: ["foresters_boy", "wybert"] }, goto: "ask_remind" }, { text: "Not now.", goto: "hub" }],
      },
      ask_remind: { say: "Wybert. In Hollin Wood by day, or the Shepherd's Rest in Hillcrest of an evening. Say I'm strong. I can carry six jugs.", options: [{ text: "Something else.", goto: "hub" }] },
      ask_done: {
        say: "Fourteen? That's only three years! And he said the trees, all of them, by the bark? I know oak. I know holly, it's on the sign. I'll start today. Here: it's what folk leave me on the tables, and Mother's stew, and I'm not even sorry about the money.",
        do: { quest: ["foresters_boy", "done"], coins: 35, give: "hunters_stew", opinion: 20, xp: 40 },
        options: [{ text: "Good luck, forester.", goto: "hub" }],
      },
    },
  },
};
