// Rowena, who keeps Hillcrest's general store (int_hill_store), a widow with her nephew Odo to
// help. Her stock comes up the Hill Road from Ashford, when brigands by the fen don't take it
// (quest "hill_road_brigands").

import type { PersonDef } from "../../talk";

export const rowena: PersonDef = {
  name: "Rowena",
  title: "keeps the general store",
  ties: [{ who: "odo", is: "nephew" }, { who: "thurstan", is: "buys from him (the store in Ashford)" }, { who: "cuthred", is: "carries her goods" }],
  looks: { kind: "goodwife", variant: "sable_flaxen" },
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
    sells: [{ item: "loaf_of_bread", price: 3 }, { item: "wedge_of_cheese" }, { item: "dried_meat" }, { item: "linen_bandage" }, { item: "pale_turnshoes" }, { item: "wool_hose" },
      { item: "leather_gloves" }, { item: "fishing_rod" }, { item: "skinning_knife" }, { item: "felling_axe", opinion: 10 }, { item: "firewood", price: 2 },
      { item: "arrows" }, { item: "satchel" }, { item: "haversack" },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "belt_knife" }, { item: "foragers_gloves" }],
    buysKinds: ["goods", "provisions"],
    share: 0.35,
  },
  gifts: { love: ["ruby", "emerald"], like: ["@trinkets", "@drink"], dislike: ["@hides"], hint: "a gem. A widow likes a little shine." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "My shop's shut to you." },
      first: { say: "Rowena. I keep the store. What I can get up the Hill Road, I sell; what the brigands take, I don't.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Brigands?", goto: "brigands" }] },
      hub: {
        say: [{ if: { at: "inn" }, text: "Off my feet. What is it?" }, "What do you need?"],
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "My account with the bank. (Bank)", if: { at: "shop", flag: "bank_told" }, bank: true },
          { text: "Do you keep coin for travellers?", if: { not: "bank_told" }, goto: "bank" },
          { text: "Brigands?", if: { noQuest: "hill_road_brigands" }, goto: "brigands" },
          { text: "The brigands by the fen are dead.", if: { quest: ["hill_road_brigands", "kill"], questReady: "hill_road_brigands" }, goto: "brigands_done" },
          { text: "About the brigands...", if: { quest: ["hill_road_brigands", "kill"] }, goto: "brigands_remind" },
          { text: "Farewell." },
        ],
      },
      bank: {
        say: "Gervase's strongbox, you mean. It's under the counter, and his ledger's in my book-press. Pay in here and draw out in the city, or the other way. I'd keep it in the box, with the road the way it is.",
        do: { set: "bank_told" },
        options: [{ text: "My account. (Bank)", if: { at: "shop" }, bank: true }, { text: "Something else.", goto: "hub" }],
      },
      brigands: {
        say: "A camp of them, south of here, where the Hill Road runs between Rushmere Fen and the Eastwold. They take a cart in three. Thurstan in Ashford sends me good stock and I get half. Kill four of them and the rest'll find honest work, or another road.",
        options: [{ text: "I'll see to them.", do: { quest: ["hill_road_brigands", "kill"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      brigands_remind: { say: "Four of them, by the fen on the Hill Road, south-west.", options: [{ text: "Something else.", goto: "hub" }] },
      brigands_done: {
        say: "Four! The carts'll come through whole. Here: seventy copper, and from now on you buy at cost. Well, near cost.",
        do: { quest: ["hill_road_brigands", "done"], world: "hill_road_cleared", coins: 70, opinion: 25, xp: 45 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
    },
  },
};
