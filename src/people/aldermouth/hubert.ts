// Hubert, carpenter on Mill Lane (int_ald_carpenter), with his wife Alice: roofs, doors, coffins,
// and timber for sale.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

export const hubert: PersonDef = {
  name: "Hubert",
  title: "carpenter",
  ties: [{ who: "alice", is: "wife" }, { who: "eustace", is: "trades timber with him" }],
  looks: { kind: "blacksmith", variant: "sky_flaxen" },
  day: [
    { from: 7, at: "aldermouth/mill_lane", doing: "work", wander: 3, acts: ["work"] },
    { from: 12, at: "int_ald_carpenter/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_carpenter/home", doing: "shop", wander: 1, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/bar_b", doing: "inn", wander: 0.5, acts: ["talk"] },
    { from: 21, at: "int_ald_carpenter/hubert_bed", sleep: true },
  ],
  asleep: ["...measure twice..."],
  shop: { name: "Hubert's", kinds: ["timber"], say: ["Planks, posts and firewood."], sells: [{ item: "sound_timber", price: 10 }, { item: "firewood", price: 2 }, { item: "small_coffer" }, { item: "sea_chest" }], buys: buys(["sound_timber", "firewood"], 0.85) },
  gifts: { love: ["sound_timber"], like: ["@wood", "@drink"], dislike: ["@flowers"], hint: "good wood." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Hubert, carpenter. Roofs, doors, and boxes for the dead. Timber, if you need it; I'll buy it too.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
