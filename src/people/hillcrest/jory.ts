// Jory, Tancred the armourer's apprentice (int_hill_armourer): rivets mail all day, and is more
// cheerful than his master by a mile.

import type { PersonDef } from "../../talk";

export const jory: PersonDef = {
  name: "Jory",
  title: "armourer's apprentice",
  ties: [{ who: "tancred", is: "master" }, { who: "alric", is: "friend" }],
  looks: { kind: "lad", variant: "russet_dark" },
  day: [
    { from: 6, at: "int_hill_armourer/home", doing: "work", wander: 1.5, acts: ["work"] },
    { from: 12, at: "int_hill_armourer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_armourer/home", doing: "work", wander: 1.5, acts: ["work"] },
    { from: 18, at: "hillcrest/crest", doing: "crest", wander: 2, acts: ["talk"] },
    { from: 21, at: "int_hill_armourer_upper/jory_bed", sleep: true },
  ],
  asleep: ["...four rings through one... four..."],
  gifts: { love: ["leather_gloves"], like: ["@food", "@drink"], dislike: ["@trophies"], hint: "gloves; riveting is murder on the hands." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Jory. I'm learning from Tancred. Four rings through one, ten thousand times a day. He says I'll be good in twenty years. That's nearly praise, from him.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "Is Tancred always this cheerful?", goto: "tancred" }, { text: "Learned anything new?", if: { noQuest: "flame_sap" }, goto: "sap" }, { text: "I've brought flame-maple sap.", if: { quest: ["flame_sap", "bring"], has: ["flame_maple_sap", 1] }, goto: "sap_done" }, { text: "Farewell." }] },
      tancred: { say: "He smiled once. Hawise says it was the spring of the long frost, when Godwin's mail split on a Hillcrest man and his own didn't. He's a good master, though. Fair. Just not merry.", options: [{ text: "Something else.", goto: "hub" }] },
      sap: { say: "Something old! An old smith in Aldermouth told Tancred once, and Tancred told me it was nonsense: quench in flame-maple sap and the steel never dulls. The red sap, from a field maple, that comes up once in a hundred tappings. Only the best foragers have ever drawn it. I've saved a hundred copper. If I can show him, he'll have to smile.", options: [{ text: "I'll find one.", if: { skill: ["foraging", 15] }, do: { quest: ["flame_sap", "bring"] }, goto: "hub" }, { text: "I'll find one.", if: { skillUnder: ["foraging", 15] }, goto: "sap_later" }, { text: "Not now.", goto: "hub" }] },
      sap_later: { say: "That's what I thought, and then Hawise said even Gilbert's only ever had two. You'd need to be the best forager on the island.", options: [{ text: "Something else.", goto: "hub" }] },
      sap_done: { say: "It's red. It's really red! Here, a hundred and twenty: I had a bit more than I said. Don't tell Tancred. Do tell him if it works.", do: { take: ["flame_maple_sap", 1], quest: ["flame_sap", "done"], coins: 120, opinion: 20, xp: 55 }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
