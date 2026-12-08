// Godfrey, chandler (int_gull_chandler): rope, candles, pitch, salt and biscuit for the boats,
// and whatever else a village needs, over the half-door. His father was the fish-merchant whose
// kitchen Edith of the Ford House, in Ashford, cooked in as a girl. Married to Lettice.

import type { PersonDef } from "../../talk";

export const godfrey: PersonDef = {
  name: "Godfrey",
  title: "chandler",
  ties: [{ who: "lettice", is: "wife" }, { who: "edith", is: "cooked for his father (now at the Ford House, in Ashford)" }, { who: "thurstan", is: "trades with him (the store in Ashford)" }],
  looks: { kind: "farmer", variant: "weld" },
  day: [
    { from: 7, at: "int_gull_chandler/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_gull_chandler/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_gull_chandler/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 19, at: "int_gull_tavern/side_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_gull_chandler/godfrey_bed", sleep: true },
  ],
  asleep: ["...a gross of candles... two of pitch..."],
  shop: {
    name: "The Chandlery",
    kinds: ["general"],
    say: ["Rope, candles, salt, biscuit, and whatever else a body needs. Don't haggle; Lettice will hear."],
    sells: [{ item: "loaf_of_bread", price: 3 }, { item: "wedge_of_cheese" }, { item: "dried_meat" }, { item: "linen_bandage" }, { item: "fishing_rod" },
      { item: "pale_turnshoes" }, { item: "wool_hose" }, { item: "leather_gloves" }, { item: "firewood", price: 2 }, { item: "skinning_knife" },
      { item: "arrows" }, { item: "satchel" }, { item: "haversack" }, { item: "sea_chest", opinion: 10 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "linen_breeches" }, { item: "fishers_mitts" }, { item: "marsh_boots" }, { item: "fishers_charm", opinion: 10 },
      { item: "fishers_ring", opinion: 15 }, { item: "waders_leggings", opinion: 20 }, { item: "ring_of_the_eel", opinion: 20 }],
    buysKinds: ["goods", "provisions"],
    share: 0.35,
  },
  gifts: { love: ["gold_chalice"], like: ["@trinkets", "@drink"], dislike: ["@fish"], hint: "something fine: he's tired of fish." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "The chandlery's shut to you." },
      first: { say: "Godfrey; the chandler. If a boat needs it, I sell it. If a house needs it, I sell it. My father sold fish; I sell everything else.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "inn" }, text: "Off duty. Mostly." }, "What do you need?"],
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "My account with the bank. (Bank)", if: { at: "shop", flag: "bank_told" }, bank: true },
          { text: "Do you keep coin for travellers?", if: { not: "bank_told" }, goto: "bank" },
          { text: "Your father sold fish?", goto: "father" },
          { text: "Farewell." },
        ],
      },
      bank: {
        say: "For the bank in Aldermouth. Gervase lends me my stock and I keep his strongbox, so a fisherman back from a good season needn't drink it all at once. Pay in, draw out; it's all one ledger.",
        do: { set: "bank_told" },
        options: [{ text: "My account. (Bank)", if: { at: "shop" }, bank: true }, { text: "Something else.", goto: "hub" }],
      },
      father: { say: "The biggest fish-merchant on this coast, once. Had a cook, Edith, who went inland and married an innkeeper at Ashford. Father never forgave her: best pies he ever ate. If you see her, tell her the Gullhaven pie's never been the same.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
