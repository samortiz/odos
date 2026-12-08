// Wulfrun, clothier on the High Street (int_hill_clothier): Hillcrest is a wool town, and she
// buys the fleece off the downs and the yarn from Hilda in Ashford, weaves, and sells the cloth.
// Married to Eadric the fuller.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

export const wulfrun: PersonDef = {
  name: "Wulfrun",
  title: "clothier",
  ties: [{ who: "eadric", is: "husband" }, { who: "hilda", is: "buys her yarn (the spinner, in Ashford)" }, { who: "leofwine", is: "buys his fleece" }],
  looks: { kind: "goodwife", variant: "woad_white" },
  day: [
    { from: 7, at: "int_hill_clothier/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_clothier/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_clothier/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_hill_clothier/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_hill_clothier_upper/wulfrun_bed", sleep: true },
  ],
  asleep: ["...warp and weft... warp..."],
  shop: {
    name: "Wulfrun's",
    kinds: ["clothes"],
    say: ["Hillcrest wool, the best on the island. Warm, and it'll turn a little rain."],
    sells: [{ item: "sheepskin", price: 5 }, { item: "woad_tunic" }, { item: "madder_tunic" }, { item: "wool_hose" }, { item: "madder_hose" }, { item: "leather_gloves" },
      { item: "pale_turnshoes" }, { item: "riding_boots" }, { item: "padded_gambeson", opinion: 10 }, { item: "travellers_pack", opinion: 10 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "fur_lined_boots" }, { item: "foresters_tunic" }, { item: "woollen_hood" }, { item: "huntsmans_boots" },
      { item: "owl_feather_hood", opinion: 15 }, { item: "torc_of_the_hearth", opinion: 20 }],
    markup: 0.9,
    buys: buys(["sheepskin", "prime_sheepskin", "nettle_fibre", "spider_silk"], 0.7),
  },
  gifts: { love: ["prime_sheepskin", "spider_silk"], like: ["@clothes", "@flowers"], dislike: ["@meat"], hint: "fine fleece, or spider silk to weave." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Not a thread for you." },
      first: { say: "Wulfrun. Clothier. The sheep up here grow the best wool on the island, Hilda in Ashford spins the finest yarn, and I weave it. Have a look.", options: [{ text: "Show me your cloth. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "home" }, text: "I'm at the loom. But I've cloth here, if you're buying." }, "What do you need?"], options: [{ text: "Show me your cloth. (Trade)", shop: true }, { text: "What do you buy?", goto: "buys" }, { text: "Farewell." }] },
      buys: { say: "Fleece, the finer the better. Nettle fibre, for linen. And spider silk, if you can get it, which you can't, unless you're mad. I've only ever had one hank. It made a veil for a lord's daughter in Aldermouth.", do: { tastes: { love: ["prime_sheepskin", "spider_silk"] } }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
