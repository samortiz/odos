// Huna, swineherd of the Saltwood (int_swineherd): runs his pigs in the wood for the mast, and
// sells pork to Gullhaven. Lives with his old mother Wynflaed.

import type { PersonDef } from "../../talk";
import { ASKS } from "../../data/market";

export const huna: PersonDef = {
  name: "Huna",
  title: "swineherd of the Saltwood",
  ties: [{ who: "wynflaed", is: "mother" }, { who: "hugh", is: "buys his pork to salt (in Gullhaven)" }, { who: "ketil", is: "found him in the wood, after the spiders (in Gullhaven)" }],
  looks: { kind: "labourer", variant: "sanguine_dark" },
  day: [
    { from: 6, at: "saltwood/pannage", doing: "pigs", wander: 5, acts: ["work"] },
    { from: 12, at: "int_swineherd/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "saltwood/pannage", doing: "pigs", wander: 5, acts: ["work", "talk"] },
    { from: 18, at: "int_swineherd/home", doing: "home", wander: 1 },
    { from: 21, at: "int_swineherd/huna_bed", sleep: true },
  ],
  asleep: ["...sooey... sooey..."],
  shop: { name: "Huna's Pigs", kinds: ["meat"], markup: ASKS.door, say: ["Saltwood pork, fattened on acorns. Best on the island."], sells: [{ item: "pork" }, { item: "dried_meat" }] },
  gifts: { love: ["sweet_porridge", "hazelnuts"], like: ["@food", "@drink"], dislike: ["@flowers"], hint: "nuts; for him, not the pigs. Sweet porridge of a morning." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Keep away from my pigs." },
      first: { say: [{ if: { world: "saltwood_webs_cleared" }, text: "Huna. My pigs. You're the one cleared the spiders out of the deep wood? Then you can have a ham any day you ask." }, "Huna. Pigs. I found Ulf's boy Ketil wandering in the wood, white as milk. Spiders, deep in, toward the sea. My pigs won't go past the old oak now."], options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Mind the sow; she bites.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
