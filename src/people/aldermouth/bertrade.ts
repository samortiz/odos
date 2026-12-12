// Bertrade, fishwife by the harbour (int_ald_fishmonger): sells and buys fish. Sister of Thora in
// Gullhaven. Married to Sweyn, who fishes the north coast and wants the ogre there dead.

import type { PersonDef } from "../../talk";
import { FISH } from "../../data/fish";
import { buys } from "../trade";

export const bertrade: PersonDef = {
  name: "Bertrade",
  title: "fishwife",
  ties: [{ who: "sweyn", is: "husband" }, { who: "thora", is: "sister (in Gullhaven)" }],
  looks: { kind: "market_woman", variant: "woad_grey" },
  day: [
    { from: 5, at: "int_ald_fishmonger/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_fishmonger/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_fishmonger/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_fishmonger/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_fishmonger/bertrade_bed", sleep: true },
  ],
  asleep: ["...a penny the pound..."],
  shop: { name: "Bertrade's", kinds: ["fish"], markup: 1.1, say: ["Off the boats this morning. I buy too."],
    sells: [{ item: "herring" }, { item: "mackerel" }, { item: "flounder" }, { item: "cod" }, { item: "sea_bass" }, { item: "salmon", opinion: 15 }, { item: "turbot", opinion: 30 }], buys: [...buys(FISH.map((f) => f.id), 0.75), ...buys(["mussels", "periwinkles", "clams"], 0.75)] },
  gifts: { love: ["salmon"], like: ["@fish", "@flowers"], dislike: ["@weapons"], hint: "a salmon." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Not a fish for you." },
      first: { say: "Bertrade; fish. My sister Thora sells it in Gullhaven, and swears hers is fresher. It isn't.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Buying or selling?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "How do you cook sea fish?", if: { opinion: 10 }, goto: "sea_cook" }, { text: "Farewell." }] },
      sea_cook: {
        say: [{ if: { opinion: 20 }, text: "Mackerel grilled, with pickled ash keys to cut the oil. Flounder baked on sea kale off the shingle: keeps the cold out of Sweyn on the winter boats. My sister does neither right." }, "Mackerel grilled, with pickled ash keys to cut the oil. My sister does it wrong."],
        options: [{ text: "The mackerel.", if: { opinion: 10, recipe: ["mackerel_with_ash_keys", false] }, do: { recipe: "mackerel_with_ash_keys" }, goto: "sea_taught" }, { text: "The flounder.", if: { opinion: 20, recipe: ["flounder_with_sea_kale", false] }, do: { recipe: "flounder_with_sea_kale" }, goto: "sea_taught" }, { text: "Something else.", goto: "hub" }],
      },
      sea_taught: { say: "There. Now when Thora tells you different, you'll know.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
