// Rowena, who keeps Hillcrest's general store (int_hill_store), a widow with her nephew Odo to
// help. Her stock comes up the Hill Road from Ashford, when brigands by the fen don't take it
// (quest "hill_road_brigands"). Her late husband fished off the shingle below the downs: she
// teaches fishing (the Fishing trade, level 1) at the counter, with one of her rods if wanted.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const rowena: PersonDef = {
  name: "Rowena",
  title: "keeps the general store",
  ties: [{ who: "odo", is: "nephew" }, { who: "thurstan", is: "buys from him (the store in Ashford)" }, { who: "cuthred", is: "carries her goods" }],
  looks: { kind: "market_woman", variant: "green_russet" },
  day: [
    { from: 7, at: "int_hill_store/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_store/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_store/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 19, at: "int_hill_inn/window_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_hill_store_upper/rowena_bed", sleep: true },
  ],
  asleep: ["...two carts short... two..."],
  shop: {
    name: "Rowena's",
    kinds: ["general"],
    say: [{ if: { world: "hill_road_cleared" }, text: "Stock's in, all of it, thanks to you. Take your pick." }, "What I have, I have. What the brigands took, I haven't."],
    sells: [{ item: "loaf_of_bread" }, { item: "wedge_of_cheese" }, { item: "dried_meat" }, { item: "linen_bandage" }, { item: "pale_turnshoes" }, { item: "wool_hose" },
      { item: "leather_gloves" }, { item: "fishing_rod" }, { item: "skinning_knife" }, { item: "pickaxe" }, { item: "felling_axe", opinion: 10 }, { item: "firewood" },
      { item: "arrows" },
      // The first spell of each school (data/towns.ts, TOWN_WARES).
      { item: "scroll_magic_missile" }, { item: "scroll_spark" }, { item: "scroll_frost_shard" }, { item: "scroll_mend" },
      { item: "scroll_will_o_wisp" }, { item: "scroll_soothe_beast" },
      // Maps of the country about (data/charts.ts).
      { item: "map_hillcrest" }, { item: "map_wend" },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "belt_knife" }, { item: "foragers_gloves" }],
    buysKinds: ["goods", "provisions"],
    brought: true,
  },
  gifts: { love: ["ruby", "emerald"], like: ["@trinkets", "@drink"], dislike: ["@hides"], hint: "a gem. A widow likes a little shine." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Fish? My Hamund fished the shingle under the downs every morning God sent, and I went with him till I could cast as far as he could. I'll show you, and sell you the rod to do it with.", [
        { skill: "fishing", ask: "Teach me to fish", price: 15, tool: { tool: "rod", item: "fishing_rod", with: 55, buy: "Buy a rod and learn" }, done: "Rod in your hand. Down to the shingle where the downs meet the sea, and cast out past the break, into the deep. Watch the float: a bob is a fish tasting, so leave it. When it's pulled under or drawn off, strike, and quick. Mackerel by day, Hamund always said, and the bass at dawn and dusk, if you've the patience." },
      ]),
      cold: { say: "My shop's shut to you." },
      first: { say: "Rowena. I keep the store. What I can get up the Hill Road, I sell; what the brigands take, I don't.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Brigands?", goto: "brigands" }] },
      hub: {
        say: [{ if: { at: "inn" }, text: "Off my feet. What is it?" }, "What do you need?"],
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "Could you teach me to fish?", if: { knows: ["fishing", false], at: "shop" }, goto: "lessons" },
          { text: "Brigands?", if: { noQuest: "hill_road_brigands" }, goto: "brigands" },
          { text: "The brigands by the fen are dead.", if: { quest: ["hill_road_brigands", "kill"], questReady: "hill_road_brigands" }, goto: "brigands_done" },
          { text: "About the brigands...", if: { quest: ["hill_road_brigands", "kill"] }, goto: "brigands_remind" },
          { text: "Farewell." },
        ],
      },
      brigands: {
        say: "A camp of them, south of here, where the Hill Road runs between Rushmere Fen and the Eastwold. They take a cart in three. Thurstan in Ashford sends me good stock and I get half. Kill four of them and the rest'll find honest work, or another road.",
        options: [{ text: "I'll see to them.", do: { quest: ["hill_road_brigands", "kill"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      brigands_remind: { say: "Four of them, by the fen on the Hill Road, south of here.", options: [{ text: "Something else.", goto: "hub" }] },
      brigands_done: {
        say: "Four! The carts'll come through whole. Here: seventy copper, and from now on you buy at cost. Well, near cost.",
        do: { quest: ["hill_road_brigands", "done"], world: "hill_road_cleared", coins: 70, opinion: 25, xp: 45 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
    },
  },
};
