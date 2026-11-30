// Leofwine, shepherd of the downs east of Hillcrest (int_hill_shepherd): his sheep are taken by
// hobgoblins coming over the west downs from the Crowns (quest "downs_hobgoblins": hard country).

import type { PersonDef } from "../../talk";

export const leofwine: PersonDef = {
  name: "Leofwine",
  title: "shepherd",
  ties: [{ who: "gunhild", is: "wife" }, { who: "ivo", is: "son" }, { who: "wulfrun", is: "sells her his fleece" }],
  looks: { kind: "farmer", variant: "grey_black" },
  day: [
    { from: 5, at: "hillcrest/downs", doing: "flock", wander: 6, acts: ["work"] },
    { from: 18, at: "int_hill_inn/bar_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_hill_shepherd/leofwine_bed", sleep: true },
  ],
  asleep: ["...come by... come by..."],
  gifts: { love: ["@trophies"], like: ["@drink", "@food"], dislike: ["@meat"], hint: "proof of a dead hobgoblin, or goblin." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Keep off my downs." },
      first: { say: [{ if: { at: "flock" }, text: "Mind the ewes. Leofwine. These are the best sheep on the island, and there are fewer every week." }, "Leofwine, shepherd."], options: [{ text: "Fewer?", goto: "hobs" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "flock" }, text: "Nine short this month." }, "What is it?"],
        options: [
          { text: "What's taking them?", if: { noQuest: "downs_hobgoblins" }, goto: "hobs" },
          { text: "The hobgoblins are dead.", if: { quest: ["downs_hobgoblins", "kill"], questReady: "downs_hobgoblins" }, goto: "hobs_done" },
          { text: "About the hobgoblins...", if: { quest: ["downs_hobgoblins", "kill"] }, goto: "hobs_remind" },
          { text: "Farewell." },
        ],
      },
      hobs: {
        say: "Hobgoblins. Over the west downs from the Crowns, at night. They don't eat them, mostly; they kill them for sport. It's hard country out west, under the mountains, and they wear mail. Kill three and maybe they'll keep to their hills.",
        options: [{ text: "I'll go west.", do: { quest: ["downs_hobgoblins", "kill"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      hobs_remind: { say: "The west downs, under the Crowns. Three of them.", options: [{ text: "Something else.", goto: "hub" }] },
      hobs_done: {
        say: "Three! Every shepherd on the hill'll drink to you. Here: eighty copper, from all of us, and a fleece for your bed.",
        do: { quest: ["downs_hobgoblins", "done"], world: "downs_hobgoblins_killed", coins: 80, give: "prime_fleece", opinion: 25, xp: 80 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
    },
  },
};
