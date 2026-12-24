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
  shop: { name: "Hubert's", kinds: ["timber"], say: ["Planks, posts and firewood."], sells: [{ item: "sound_timber" }, { item: "firewood" }], buys: buys(["sound_timber", "firewood"]) },
  gifts: { love: ["sound_timber"], like: ["@wood", "@drink"], dislike: ["@flowers"], hint: "good wood." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Felling? Every carpenter fells. I can show you, and further than most, if you've swung an axe before. You'll want an axe.", [
        { skill: "woodcutting", ask: "Teach me to fell trees", price: 20, tool: { tool: "axe", item: "felling_axe", with: 170, buy: "Buy an axe and learn" }, done: "Notch it on the side you want it to fall, cut through from the back a little above, and step away sideways, never back. Branches next, then logs." },
        { skill: "woodcutting", to: 12, from: 6, ask: "Teach me to choose timber", price: 90, if: { opinion: 10 }, done: "Straight, sound, no rot at the heart: knock and listen. Yew wants an old tree and a careful hand. Timber's worth ten times firewood." },
      ]),
      first: { say: "Hubert, carpenter. Roofs, doors, and boxes for the dead. Timber, if you need it; I'll buy it too.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      // The empty hut in greyspine (int_silver_hut).
      goda: { say: "Ha! Glasswater. A woman called Goda walked in here with a stone in her fist and silver in the stone, and paid me with a flake of it to carry a door up the Alder River on my back. It's there still, on the empty hut west of Glasswater, south of the river. Hangs true, too. I went back once to see.", options: [{ text: "Did she find her silver?", goto: "goda_gone" }, { text: "Something else.", goto: "hub" }] },
      goda_gone: { say: "Never another crumb. Six years she broke rocks up there, and every one of them the wrong one. Wace's father told her the lode was over the mountain, not under it, and she called him a liar. Then one morning she put her hammer down, walked to the harbour and took ship for the mainland. Told me she'd left the box for the next fool. That's you, by the look of your boots.", options: [{ text: "Something else.", goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Would you teach me woodcraft?", if: { at: ["work", "shop"] }, goto: "lessons" }, { text: "What's the farthest you've ever hung a door?", goto: "goda" }, { text: "Farewell." }] },
    },
  },
};
