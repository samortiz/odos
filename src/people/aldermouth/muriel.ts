// Muriel, seamstress on Mill Lane (int_ald_muriel): sews for Amice the clothier; a widow. Sells her own
// plain work from her hearth, and buys old clothes to cut up and good thread.

import type { PersonDef } from "../../talk";
import { ASKS, PAYS } from "../../data/market";
import { buys } from "../trade";

export const muriel: PersonDef = {
  name: "Muriel",
  title: "seamstress",
  ties: [{ who: "amice", is: "sews for her" }, { who: "beatrix", is: "friend" }],
  looks: { kind: "village_elder", variant: "woad_white2" },
  day: [
    { from: 7, at: "int_ald_muriel/hearth", doing: "sewing", sit: true, acts: ["work"] },
    { from: 11, at: "aldermouth/high_street", doing: "delivering", wander: 3, acts: ["talk"] },
    { from: 13, at: "int_ald_muriel/hearth", doing: "sewing", sit: true, acts: ["work", "talk"] },
    { from: 21, at: "int_ald_muriel/muriel_bed", sleep: true },
  ],
  asleep: ["...a fine seam..."],
  shop: {
    name: "Muriel's Basket",
    kinds: ["clothes"],
    say: ["Plain work, but it won't come apart on you. And I'll take old clothes, for the cloth in them."],
    sells: [{ item: "wool_hose" }, { item: "linen_breeches" }, { item: "woollen_hood" }, { item: "padded_chausses" }, { item: "foragers_gloves" },
      { item: "fishers_mitts", opinion: 10 }, { item: "brawlers_wraps", opinion: 15 }],
    markup: ASKS.door,
    buys: [...buys(["spider_silk", "nettle_fibre"]),
      ...buys(["woad_tunic", "madder_tunic", "wool_hose", "madder_hose", "linen_breeches", "riding_breeches", "travellers_coat", "foresters_tunic", "woollen_hood", "padded_gambeson"], PAYS.side)],
  },
  gifts: { love: ["spider_silk"], like: ["@clothes", "@flowers"], dislike: ["@weapons"], hint: "fine thread." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Mind the pins on your way out. Or don't." },
      hub: {
        say: [
          { if: { met: false }, text: "Muriel. I sew for Amice; her name goes on it, my stitches hold it together." },
          { if: { at: "delivering" }, text: "I'm on my way to Amice with this lot. What is it?" },
          "Sit, if you like. I'll keep sewing.",
        ],
        options: [
          { text: "Do you sell any of your own? (Trade)", if: { at: "sewing" }, shop: true },
          { text: "Do you sell any of your own?", if: { at: "delivering" }, goto: "later" },
          { text: "What thread do you use?", goto: "thread" },
          { text: "Farewell." },
        ],
      },
      later: { say: "At home, on Mill Lane, where Amice needn't see the prices. Any time but the middle of the day.", options: [{ text: "Something else.", goto: "hub" }] },
      thread: {
        say: "Nettle, for what has to last. And spider silk for a seam nobody's meant to see. You can't break it, and you can't find it again if you drop it. I'll buy either, if you've been where it's got.",
        do: { tastes: { love: ["spider_silk"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
