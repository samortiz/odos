// Ida, Herbert the butcher's wife (int_ald_butcher): makes the sausages and the gossip. Sells the
// sausages, and buys herbs to put in them.

import type { PersonDef } from "../../talk";
import { ASKS, PAYS } from "../../data/market";
import { buys } from "../trade";

export const ida: PersonDef = {
  name: "Ida",
  title: "the butcher's wife",
  ties: [{ who: "herbert", is: "husband" }, { who: "agnes", is: "friend" }],
  looks: { kind: "market_woman", variant: "sable_madder" },
  day: [
    { from: 6, at: "int_ald_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/back_lane", doing: "neighbours", wander: 3, acts: ["talk"] },
    { from: 16, at: "int_ald_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_butcher_upper/ida_bed", sleep: true },
  ],
  asleep: ["...sage and pepper... and a little thyme..."],
  shop: {
    name: "Ida's Sausages",
    kinds: ["meat"],
    say: ["Made this morning. Don't tell Herbert what I charge; he'd want some of it."],
    markup: ASKS.city,
    sells: [{ item: "pork_sausages" }],
    buys: [...buys(["wild_thyme", "ramsons"]), ...buys(["pork", "boar_meat"], PAYS.side)],
  },
  gifts: { love: ["wild_thyme"], like: ["@herbs", "@flowers"], dislike: ["@fish"], hint: "herbs for the sausages." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Ida; Herbert's wife. The sausages are mine. So's the news on Back Lane, mostly." }, "Yes, love?"],
        options: [
          { text: "Any sausages? (Trade)", shop: true },
          { text: "What goes in them?", goto: "inside" },
          { text: "What's the news on Back Lane?", goto: "news" },
          { text: "Farewell." },
        ],
      },
      inside: {
        say: "Pork, and what I say is pork. Sage, pepper, and wild thyme when I can get it, which is never, for it grows on the downs, and nobody walks to the downs for a sausage. Bring me herbs and I'll buy them.",
        do: { tastes: { love: ["wild_thyme"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
      news: {
        say: "Alice has given up on the sawdust. Clarice sells her gowns so Hugo won't count them. And Dodda came by for bones, and I didn't ask, and I'd not ask either, if I were you.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
