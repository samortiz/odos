// Wace, lamplighter (int_ald_wace): lights the city's lamps at dusk and puts them out at dawn,
// and sees everything that happens in between.

import type { PersonDef } from "../../talk";

export const wace: PersonDef = {
  name: "Wace",
  title: "lamplighter",
  ties: [{ who: "peter", is: "keeps the night with him" }],
  looks: { kind: "village_elder", variant: "russet_grey" },
  day: [
    { from: 6, at: "aldermouth/quay", doing: "lamps", wander: 5, acts: ["work"] },
    { from: 7, at: "int_ald_wace/wace_bed", sleep: true },
    { from: 14, at: "int_ald_wace/home", doing: "home", wander: 1 },
    { from: 18, at: "aldermouth/high_street", doing: "lamps", wander: 6, acts: ["work", "talk"] },
    { from: 20, at: "aldermouth/market", doing: "lamps", wander: 5, acts: ["talk"] },
    { from: 23, at: "aldermouth/back_lane", doing: "lamps", wander: 6 },
  ],
  asleep: ["...trim the wick..."],
  gifts: { love: ["dish_mushroom_fry", "wisp_light"], like: ["@drink"], dislike: ["@flowers"], hint: "a light that never goes out, and a mushroom fry." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Wace. I light the lamps. And I see who's out after dark, and where they go, and I say nothing. Mostly.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Evening.", options: [{ text: "Seen anything?", goto: "seen" }, { text: "Farewell." }] },
      seen: { say: "Jocelyn under the Anchor's window. Gervase counting at midnight. And the mage on her tower steps, looking south-east at the Greyspine, every night, as if she's waiting for it to move.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
