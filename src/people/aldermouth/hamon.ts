// Hamon, bowyer on Back Lane (int_ald_bowyer): brother of Ailward of Hillcrest; bows, and every
// kind of arrow on the island (the rarest for friends).
// His son Robin.

import type { PersonDef } from "../../talk";
import { buys, lessons } from "../trade";

export const hamon: PersonDef = {
  name: "Hamon",
  title: "bowyer",
  ties: [{ who: "robin", is: "son" }, { who: "ailward", is: "brother (the bowyer, in Hillcrest)" }, { who: "wymar", is: "bows for the watch" }],
  looks: { kind: "townsman", variant: "green_black" },
  day: [
    { from: 7, at: "int_ald_bowyer/bench", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_bowyer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_bowyer/bench", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/bar_a", doing: "inn", wander: 0.5, acts: ["talk"] },
    { from: 21, at: "int_ald_bowyer_upper/hamon_bed", sleep: true },
  ],
  asleep: ["...the belly, the back... tiller it..."],
  shop: {
    name: "Hamon's", kinds: ["bows"],
    say: ["Bows for the watch, and for anyone going into the mountains. You'll want range against a wyvern."],
    sells: [{ item: "hunting_bow" }, { item: "war_bow" }, { item: "quarterstaff" }, { item: "leather_bracers" },
      { item: "arrows" }, { item: "broadhead_arrows" }, { item: "bodkin_arrows" }, { item: "fire_arrows" }, { item: "frost_arrows" },
      { item: "thunderhead_arrows", opinion: 20 }, { item: "bramble_arrows", opinion: 30 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "elm_longbow" }, { item: "horn_bow" }, { item: "composite_bow" }, { item: "yew_longbow" }, { item: "archers_bracer" }, { item: "drawknife" },
      { item: "ember_bow", opinion: 15 }, { item: "frostwood_bow", opinion: 15 }, { item: "stormbow", opinion: 35 },
      { item: "earls_greatbow", opinion: 45 }],
    buys: buys(["yew_stave"]),
  },
  gifts: { love: ["yew_stave"], like: ["@wood", "@drink"], dislike: ["@flowers"], hint: "a good yew stave." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "The bow? My brother Ailward makes them, I make them and shoot them. Robin shoots better than both of us, but he won't teach for coin. I will.", [
        { skill: "bow", to: 10, from: 3, ask: "Teach me the bow", price: 90, done: "Draw to the cheek, every time the same. Breathe out, and loose between heartbeats. Watch where it lands, not where it went." },
      ]),
      ...lessons("making", "Ailward teaches it too, up in Hillcrest. He'll tell you to go slowly. Go slowly, then, but come to me when you want one that hits something.", [
        { skill: "bowyery", ask: "Teach me to make a bow", price: 60, tool: { tool: "drawknife", item: "drawknife", with: 115, buy: "Buy a drawknife and learn to make bows" }, done: "Take the bark off. Find the ring. Now take away wood until it bends, and stop before it breaks. That's the whole trade. The rest is breaking them.",
          fixture: { item: "bowyers_bench", ask: "I want a bench of my own", done: "Bench, vice, pegs. Robin carved his name in that leg when he was six. No extra charge." } },
        { skill: "bowyery", to: 15, from: 9, ask: "Teach me to make a war bow", price: 340, if: { opinion: 10 }, done: "A war bow should frighten you a little when you string it. Leave the handle thick, let the limbs do the bending, and never let anyone draw it without an arrow on. There. You could work here. I won't ask, Robin would sulk." },
      ]),
      cold: { say: "No bow of mine for you." },
      first: { say: [{ if: { world: "pass_open" }, text: "Hamon. Bowyer. My brother Ailward makes bows in Hillcrest, and thinks his are better. We didn't speak while the Pass was shut, which suited us both. Now there's no excuse." }, "Hamon. Bowyer. My brother Ailward makes bows in Hillcrest, and thinks his are better. We haven't spoken since the Pass shut, which suits us both."], options: [{ text: "Show me your bows. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Well?", options: [{ text: "Show me your bows. (Trade)", shop: true }, { text: "Would you teach me to make one?", if: { at: "shop" }, goto: "making" }, { text: "Would you teach me the bow?", if: { at: "shop" }, goto: "lessons" }, { text: "Farewell." }] },
    },
  },
};
