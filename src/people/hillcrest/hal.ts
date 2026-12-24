// Hal, Roger and Avice's boy (int_hill_butcher): plays on the square with Nell and Ivo. Wants a
// wolf pelt for a captain's cloak (quest "captains_cloak").

import type { PersonDef } from "../../talk";

export const hal: PersonDef = {
  name: "Hal",
  title: "the butcher's boy",
  ties: [{ who: "roger", is: "father" }, { who: "avice", is: "mother" }, { who: "nell", is: "friend" }, { who: "ivo", is: "friend" }],
  looks: { kind: "village_child", variant: "woad" },
  day: [
    { from: 7, at: "int_hill_butcher/home", doing: "home", wander: 1.5 },
    { from: 9, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_hill_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_hill_butcher/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_hill_butcher_upper/hal_bed", sleep: true },
  ],
  asleep: ["...I'm the captain... I'm the captain..."],
  gifts: { love: ["boar_tusk"], like: ["@trophies", "@berries"], dislike: ["@clothes"], hint: "trophies." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: [{ if: { hired: "ivo" }, text: "I'm Hal. We're playing watch-and-bandits. I'm Captain Edric. Nell's the bandits. Ivo was the dead watchmen, but he's got a job now. So nobody's dead. It's not as good." }, "I'm Hal. We're playing watch-and-bandits. I'm Captain Edric. Nell's the bandits. Ivo's the dead watchmen."], options: [{ text: "Good luck, Captain.", do: { opinion: 4 }, goto: "hub" }] },
      hub: { say: "What?", options: [
          { text: "Who's winning?", goto: "win" },
          { text: "What does a captain need?", if: { noQuest: "captains_cloak" }, goto: "captains_cloak" },
          { text: "I've brought you a wolf pelt, Captain.", if: { quest: ["captains_cloak", "bring"], questReady: "captains_cloak" }, goto: "captains_cloak_done" },
          { text: "About the cloak...", if: { quest: ["captains_cloak", "bring"] }, goto: "captains_cloak_remind" },
          { text: "Farewell." },
        ] },
      captains_cloak: {
        say: "A cloak! Captain Edric's got a cloak. Mine's a flour sack, and Nell says I look like a loaf. I want a wolf's. A real one, with the fur on. There's wolves in Hollin Wood, down the North Road. If I had a wolf on, she wouldn't dare bite.",
        options: [{ text: "One wolf pelt, Captain.", do: { quest: ["captains_cloak", "bring"] }, goto: "captains_cloak_remind" }, { text: "Not now.", goto: "hub" }],
      },
      captains_cloak_remind: { say: "A wolf pelt. From Hollin Wood, down the North Road, south-west. Watch and ward!", options: [{ text: "Something else.", goto: "hub" }] },
      captains_cloak_done: {
        say: "It smells AWFUL. It's the best thing I ever had. You're my sergeant now. This is your pay: it's my birthday money, and Mother says I can.",
        do: { take: ["wolf_pelt", 1], quest: ["captains_cloak", "done"], coins: 40, opinion: 20, xp: 40 },
        options: [{ text: "Watch and ward, Captain.", goto: "hub" }],
      },
      win: { say: "Nell. She always wins. She bites.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
