// Hal, Roger and Avice's boy (int_hill_butcher): plays on the square with Nell and Ivo.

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
      hub: { say: "What?", options: [{ text: "Who's winning?", goto: "win" }, { text: "Farewell." }] },
      win: { say: "Nell. She always wins. She bites.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
