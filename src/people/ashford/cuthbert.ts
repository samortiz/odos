// Cuthbert, Thurstan's boy (int_ash_store): runs errands, plays on the square with Piers and
// Tobin, and wants to go on the road with Gilbert the pedlar when he's grown. Trades in small
// finds, for practice.

import type { PersonDef } from "../../talk";
import { ASKS, PAYS } from "../../data/market";
import { buys } from "../trade";

export const cuthbert: PersonDef = {
  name: "Cuthbert",
  title: "Thurstan's boy",
  ties: [{ who: "thurstan", is: "father" }, { who: "piers", is: "friend" }, { who: "tobin", is: "friend" }],
  looks: { kind: "village_child", variant: "green_red" },
  day: [
    { from: 7, at: "int_ash_store/home", doing: "home", wander: 1.5 },
    { from: 9, at: "ashford/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ash_store/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/market", doing: "errands", wander: 5 },
    { from: 17, at: "int_ash_store/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_ash_store_upper/cuthbert_bed", sleep: true },
  ],
  asleep: ["...I'll be a pedlar... a pack this big..."],
  shop: {
    name: "Cuthbert's Pack",
    kinds: ["general"],
    say: [{ if: { met: true }, text: "Step up, step up! That's how Gilbert says it." }],
    sells: [{ item: "arrows" }, { item: "hazelnuts" }, { item: "blackberries" }, { item: "thistle_down" }],
    buys: [...buys(["goblin_ear", "boar_tusk", "crayfish_claw", "bear_claw"]), ...buys(["honey_fungus", "wild_strawberries"], PAYS.side)],
    markup: ASKS.door,
  },
  gifts: { love: ["honey_fungus"], like: ["@berries", "loaf_of_bread", "wedge_of_cheese"], dislike: ["@clothes"], hint: "sweet things and berries. He doesn't care for clothes." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Father says you're a bad lot." },
      first: {
        say: "Are you from the road? Have you been to Aldermouth? I'm Cuthbert. When I'm big I'm going on the road with Gilbert and see everything.",
        options: [{ text: "Not yet, Cuthbert.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "errands" }, text: "I'm doing errands. Mostly." }, "What do you want?"],
        options: [{ text: "What have you got in the bag? (Trade)", shop: true }, { text: "Who buys goblin ears from you?", goto: "ears" }, { text: "What's the best thing in Ashford?", goto: "best" }, { text: "Farewell." }],
      },
      ears: {
        say: "Piers. And Tobin, when he's got a penny. I buy claws and tusks too, proper prices, because Father only gives you store prices. I find the arrows myself. You have to go when the archers have gone home.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      best: {
        say: "Edwy's boat. He let me row once, and we went round in a circle, and Hereward shouted. And Dunstan's sword, but he won't let anyone touch it. And Mildred's buns, if you get there before Ivetta eats them.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
