// Hamon, bowyer on Back Lane (int_ald_bowyer): brother of Ailward of Hillcrest; bows and arrows.
// His son Robin.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

export const hamon: PersonDef = {
  name: "Hamon",
  title: "bowyer",
  ties: [{ who: "robin", is: "son" }, { who: "ailward", is: "brother (the bowyer, in Hillcrest)" }, { who: "wymar", is: "bows for the watch" }],
  looks: { kind: "farmer", variant: "green_chestnut" },
  day: [
    { from: 7, at: "int_ald_bowyer/bench", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_bowyer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_bowyer/bench", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/bar_a", doing: "inn", wander: 0.5, acts: ["talk"] },
    { from: 21, at: "int_ald_bowyer/hamon_bed", sleep: true },
  ],
  asleep: ["...the belly, the back... tiller it..."],
  shop: {
    name: "Hamon's", kinds: ["bows"],
    say: ["Bows for the watch, and for anyone going into the mountains. You'll want range against a wyvern."],
    sells: [{ item: "hunting_bow" }, { item: "war_bow" }, { item: "quarterstaff" }, { item: "leather_bracers" }],
    buys: buys(["yew_stave"], 0.8),
  },
  gifts: { love: ["yew_stave"], like: ["@wood", "@drink"], dislike: ["@flowers"], hint: "a good yew stave." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "No bow of mine for you." },
      first: { say: "Hamon. Bowyer. My brother Ailward makes bows in Hillcrest, and thinks his are better. We haven't spoken since the Pass shut, which suits us both.", options: [{ text: "Show me your bows. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Well?", options: [{ text: "Show me your bows. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
