// Hildegard, the port-reeve's wife (int_ald_reeve): the city's hostess, and the power behind its
// port-reeve.

import type { PersonDef } from "../../talk";

export const hildegard: PersonDef = {
  name: "Hildegard",
  title: "the port-reeve's wife",
  ties: [{ who: "aethelstan", is: "husband" }, { who: "isabel", is: "friend" }, { who: "clarice", is: "friend" }],
  looks: { kind: "goodwife", variant: "woad_white" },
  day: [
    { from: 7, at: "int_ald_reeve/hearth", doing: "home", sit: true },
    { from: 10, at: "aldermouth/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_reeve/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "aldermouth/quay_b", doing: "visiting", wander: 3, acts: ["talk"] },
    { from: 17, at: "int_ald_reeve/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_reeve/hildegard_bed", sleep: true },
  ],
  asleep: ["...the earl's visit... the linen..."],
  gifts: { love: ["madder_tunic", "spider_silk"], like: ["@clothes", "@flowers", "@trinkets"], dislike: ["@hides"], hint: "fine cloth; silk, if it can be had." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Hildegard; the port-reeve's wife. Aethelstan governs the city. I govern Aethelstan.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "What's the gossip?", goto: "gossip" }, { text: "Farewell." }] },
      gossip: { say: [{ if: { world: "pass_open" }, text: "Everyone's talking about you. The Pass, open! Gervase smiled in public." }, "Hugo's wine ships are late. Dame Isabel's begun talking to her husband's sea-chest. And the mage in the tower has asked for a hero three times this year, and nobody's come."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
