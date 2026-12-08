// Thurstan, who keeps the general store on Market Street (int_ash_store): rope to cheese, tools,
// plain clothes, and he buys almost anything at a hard price. A widower; his boy Cuthbert runs
// his errands. Trades with Gilbert the pedlar and envies him the road.

import type { PersonDef } from "../../talk";

export const thurstan: PersonDef = {
  name: "Thurstan",
  title: "keeps the general store",
  ties: [{ who: "cuthbert", is: "son" }, { who: "gilbert", is: "trades with him (the pedlar, in Millbrook)" }, { who: "oswy", is: "carts his goods" }],
  looks: { kind: "farmer", variant: "murrey_flaxen" },
  day: [
    { from: 6, at: "int_ash_store/home", doing: "home", wander: 1 },
    { from: 7, at: "int_ash_store/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ash_store/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_store/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 19, at: "int_ash_inn/middle_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ash_store_upper/thurstan_bed", sleep: true },
  ],
  asleep: ["...three ells of rope, two pots of pitch..."],
  shop: {
    name: "Thurstan's",
    kinds: ["general"],
    say: [{ if: { opinion: 30 }, text: "For you, a fair price. Don't spread it about." }, "Everything a traveller needs, and some things they don't. Prices are prices."],
    sells: [
      { item: "loaf_of_bread", price: 3 }, { item: "wedge_of_cheese" }, { item: "dried_meat" }, { item: "linen_bandage" }, { item: "pale_turnshoes" },
      { item: "wool_hose" }, { item: "leather_gloves" }, { item: "woad_tunic" }, { item: "madder_tunic" }, { item: "riding_boots" },
      { item: "fishing_rod" }, { item: "skinning_knife" }, { item: "felling_axe", opinion: 10 }, { item: "firewood", price: 2 },
      { item: "arrows" }, { item: "satchel" }, { item: "haversack" },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "belt_knife" }, { item: "skinners_gloves" },
    ],
    buysKinds: ["goods", "provisions"],
    share: 0.35,
  },
  gifts: {
    love: ["ruby", "gold_chalice"],
    like: ["@trinkets", "@drink"],
    dislike: ["@flowers"],
    say: { love: "Now that's a thing worth having. You've an eye for value.", dislike: "Flowers. They don't keep, and nobody buys them." },
    hint: "anything worth money: gems, gold. Flowers are no use to him.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I don't serve your sort. Out." },
      first: {
        say: "Shut the door, the draught gets in the flour. Thurstan. I keep the store: if it's for sale in Ashford and it isn't a sword or a sausage, I've got it.",
        options: [{ text: "Let me see what you have. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }],
      },
      hub: {
        say: [
          { if: { at: "inn" }, text: "Off my feet, for once. What is it?" },
          { if: { at: "home" }, text: "I'm eating. Buying? Be quick, then." },
          { if: { opinion: 40 }, text: "Ah, my best customer. What'll it be today?" },
          { if: { met: true }, text: "Buying or selling?" },
          "Yes?",
        ],
        options: [
          { text: "Let me see what you have. (Trade)", shop: true },
          { text: "My account with the bank. (Bank)", if: { at: "shop", flag: "bank_told" }, bank: true },
          { text: "Do you keep coin for travellers?", if: { not: "bank_told" }, goto: "bank" },
          { text: "Do you know Gilbert the pedlar?", goto: "gilbert" },
          { text: "Where's Cuthbert?", goto: "cuthbert" },
          { text: "Farewell." },
        ],
      },
      bank: {
        say: "For Gervase's bank in Aldermouth, aye: there's a strongbox under this counter and a copy of his ledger I'd rather not have. Pay in here, draw out there, or the other way about. He doesn't charge you. He charges me, plenty.",
        do: { set: "bank_told" },
        options: [{ text: "My account. (Bank)", if: { at: "shop" }, bank: true }, { text: "Something else.", goto: "hub" }],
      },
      gilbert: {
        say: "Gilbert! He sells me scrolls and potions and takes my rope and pots on the road, and swears he's losing money on every trade. Fifteen years he's been losing money, and he's fatter every spring. I'd like to see the road once, the way he does.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      cuthbert: {
        say: "Running somewhere he oughtn't. He's a good lad. His mother would've known what to do with him; I just give him errands and hope.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
