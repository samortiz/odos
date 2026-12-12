// Hubert, carpenter on Mill Lane (int_ald_carpenter), with his wife Alice: roofs, doors, coffins,
// and timber for sale.

import type { PersonDef } from "../../talk";
import { buys, lessons } from "../trade";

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
  shop: { name: "Hubert's", kinds: ["timber"], say: ["Planks, posts and firewood."], sells: [{ item: "sound_timber", price: 10 }, { item: "firewood", price: 2 }], buys: buys(["sound_timber", "firewood"], 0.85) },
  gifts: { love: ["sound_timber"], like: ["@wood", "@drink"], dislike: ["@flowers"], hint: "good wood." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Felling? Every carpenter fells. I can show you, and further than most, if you've swung an axe before. You'll want an axe.", [
        { skill: "woodcutting", ask: "Teach me to fell trees", price: 20, tool: { tool: "axe", item: "felling_axe", with: 170, buy: "Buy an axe and learn" }, done: "Notch it on the side you want it to fall, cut through from the back a little above, and step away sideways, never back. Branches next, then logs." },
        { skill: "woodcutting", to: 12, from: 6, ask: "Teach me to choose timber", price: 90, if: { opinion: 10 }, done: "Straight, sound, no rot at the heart: knock and listen. Yew wants an old tree and a careful hand. Timber's worth ten times firewood." },
      ]),
      first: { say: "Hubert, carpenter. Roofs, doors, and boxes for the dead. Timber, if you need it; I'll buy it too.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Would you teach me woodcraft?", if: { at: ["work", "shop"] }, goto: "lessons" }, { text: "Farewell." }] },
    },
  },
};
