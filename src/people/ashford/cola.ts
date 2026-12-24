// Cola, shepherd (int_ash_shepherd): keeps the town's flock on the downs east of Ashford, and
// has lost three ewes to wolves out of the Wend valley this month (quest "fold_wolves").

import type { PersonDef } from "../../talk";

export const cola: PersonDef = {
  name: "Cola",
  title: "shepherd",
  ties: [{ who: "hilda", is: "spins his wool" }, { who: "wilfred", is: "brother shepherd (in Gullhaven)" }, { who: "hamo", is: "sells him mutton" }],
  looks: { kind: "labourer", variant: "sable_fair" },
  day: [
    { from: 5, at: "ashford/pasture", doing: "flock", wander: 6, acts: ["work"] },
    { from: 18, at: "int_ash_inn/bar_c", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ash_shepherd/cola_bed", sleep: true },
  ],
  asleep: ["...come by... come by, lass..."],
  gifts: { love: ["wolf_pelt", "prime_wolf_pelt"], like: ["@drink", "@food"], dislike: ["@meat"], hint: "wolf pelts, from the brutes that take his sheep." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Keep away from my flock." },
      first: {
        say: [{ if: { at: "flock" }, text: "Mind the ewes. Cola. I keep Ashford's sheep up here on the downs, and the wolves keep stealing them." }, "Cola, shepherd."],
        options: [{ text: "Wolves?", goto: "wolves" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "flock" }, text: "Counted them twice. Still one short." }, "What is it?"],
        options: [
          { text: "Wolves?", if: { noQuest: "fold_wolves" }, goto: "wolves" },
          { text: "I've killed three wolves.", if: { quest: ["fold_wolves", "kill"], questReady: "fold_wolves" }, goto: "wolves_done" },
          { text: "About the wolves...", if: { quest: ["fold_wolves", "kill"] }, goto: "wolves_remind" },
          { text: "Farewell." },
        ],
      },
      wolves: {
        say: "Down off Rushmere Fen into the Wend valley, north-west of here, and over onto my downs at dusk. Three ewes this month. Kill three of the brutes and the rest'll keep north.",
        options: [{ text: "I'll hunt them.", do: { quest: ["fold_wolves", "kill"] }, goto: "wolves_accept" }, { text: "Not now.", goto: "hub" }],
      },
      wolves_accept: { say: "North, up the Wend valley. They run in threes. Bring me a pelt or two if you've the knife for it; I'd sleep on one gladly.", do: { tastes: { love: ["wolf_pelt"] } }, options: [{ text: "Something else.", goto: "hub" }] },
      wolves_remind: { say: "North, the Wend valley. Three of them.", options: [{ text: "Something else.", goto: "hub" }] },
      wolves_done: {
        say: "Three! Here: a fleece off my best ewe, and forty copper. The flock'll sleep tonight, and so will I.",
        do: { quest: ["fold_wolves", "done"], world: "fold_wolves_killed", coins: 40, give: "sheepskin", opinion: 20, xp: 35 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
    },
  },
};
