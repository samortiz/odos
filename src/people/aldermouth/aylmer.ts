// Aylmer, farmer between the Aldermouth fields (int_ald_farm_b): a widower, with his daughter Edda
// and son Cerdic. A bear in the pines above has taken his pigs (quest "fields_bear").

import type { PersonDef } from "../../talk";

export const aylmer: PersonDef = {
  name: "Aylmer",
  title: "farmer",
  ties: [{ who: "edda", is: "daughter" }, { who: "cerdic", is: "son" }, { who: "osgod", is: "neighbour" }, { who: "ansel", is: "grinds his corn" }],
  looks: { kind: "farmer", variant: "green_chestnut" },
  day: [
    { from: 5, at: "aldermouth_fields_east/aylmer_field", doing: "field", wander: 5, acts: ["work"] },
    { from: 12, at: "int_ald_farm_b/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth_fields_east/barn", doing: "yard", wander: 3, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_farm_b/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_farm_b/aylmer_bed", sleep: true },
  ],
  asleep: ["...the pigs... the bear..."],
  gifts: { love: ["hunters_stew", "bear_pelt"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "a bear's pelt, for choice, and a hunter's stew." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Off my land." },
      first: { say: "Aylmer. My land, my two children, and what the bear's left of my pigs.", options: [{ text: "A bear?", goto: "bear" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: "What is it?",
        options: [
          { text: "Tell me about the bear.", if: { noQuest: "fields_bear" }, goto: "bear" },
          { text: "The bear in the pines is dead.", if: { quest: ["fields_bear", "kill"], questReady: "fields_bear" }, goto: "bear_done" },
          { text: "About the bear...", if: { quest: ["fields_bear", "kill"] }, goto: "bear_remind" },
          { text: "What else comes down off the Crowns?", goto: "crowns" },
          { text: "Farewell." },
        ],
      },
      crowns: { say: "Wolves, by night, three of them, and a big cat Edda's seen sitting on the rocks, watching the hens. Hobgoblins in the pines. It gets worse every year. Keep to the road, and off the stony ground under the mountains after dark.", options: [{ text: "Something else.", goto: "hub" }] },
      bear: {
        say: "A brown bear, in the pines at the foot of the mountains, up behind the farm to the east. It's had two pigs, and it was at the door last week with Edda inside. Kill it, and I'll pay what I can.",
        options: [{ text: "I'll kill it.", do: { quest: ["fields_bear", "kill"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      bear_remind: { say: "The pines at the foot of the mountains, east of the farm. It's big, and it's quicker than it looks.", options: [{ text: "Something else.", goto: "hub" }] },
      bear_done: {
        say: [{ if: { hired: "cerdic" }, text: "Dead? Edda, come out: it's dead! Cerdic'll want to hear how, and he'll say he'd have done it quicker. Here: a silver, all I've put by, and a ham. Thank you." }, "Dead? Edda, Cerdic, come out: it's dead! Here: a silver, all I've put by, and a ham. Thank you."],
        do: { quest: ["fields_bear", "done"], coins: 100, give: "pork", opinion: 25, xp: 100 },
        options: [{ text: "Keep them safe.", goto: "hub" }],
      },
    },
  },
};
