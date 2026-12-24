// Hildegard, the mayor's wife (int_ald_mayor): the city's hostess, and the power behind its
// mayor. Wants spider silk for the earl's visit (quest "earls_silk").

import type { PersonDef } from "../../talk";

export const hildegard: PersonDef = {
  name: "Hildegard",
  title: "the mayor's wife",
  ties: [{ who: "aethelstan", is: "husband" }, { who: "isabel", is: "friend" }, { who: "clarice", is: "friend" }],
  looks: { kind: "goodwife", variant: "woad_white" },
  day: [
    { from: 7, at: "int_ald_mayor/hearth", doing: "home", sit: true },
    { from: 10, at: "aldermouth/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_mayor/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "aldermouth/quay_b", doing: "visiting", wander: 3, acts: ["talk"] },
    { from: 17, at: "int_ald_mayor/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_mayor/hildegard_bed", sleep: true },
  ],
  asleep: ["...the earl's visit... the linen..."],
  gifts: { love: ["madder_tunic", "spider_silk"], like: ["@clothes", "@flowers", "@trinkets"], dislike: ["@hides"], hint: "fine cloth; silk, if it can be had." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I shan't raise my voice. I shall simply mention you at supper." },
      first: { say: "Hildegard; the mayor's wife. Aethelstan governs the city. I govern Aethelstan.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "What's the gossip?", goto: "gossip" },
        { text: "Is there anything you need?", if: { noQuest: "earls_silk" }, goto: "silk" },
        { text: "I've brought your spider silk.", if: { quest: ["earls_silk", "bring"], questReady: "earls_silk" }, goto: "silk_done" },
        { text: "About the silk...", if: { quest: ["earls_silk", "bring"] }, goto: "silk_remind" },
        { text: "Farewell." }] },
      silk: {
        say: "The earl is to dine here, and my table linen was my grandmother's and looks it. There's no silk to be had off the ships that Clarice hasn't seen first. But spider silk! Four skeins, and Muriel could work a border nobody at that table could put a price on. They spin it in Hollin Wood, I'm told, and in the Eastwold. I'm also told how large they are, so I'm not going to pretend it's a small thing to ask.",
        do: { tastes: { love: ["spider_silk"] } },
        options: [{ text: "You'll have your silk.", do: { quest: ["earls_silk", "bring"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      silk_remind: { say: "Four skeins of spider silk. Hollin Wood, or the Eastwold. And wipe them first, would you?", options: [{ text: "Something else.", goto: "hub" }] },
      silk_done: {
        say: "Oh, look at it. It holds the light. Muriel will weep, and then she'll work all night. You're not to refuse these: I danced in them the summer I decided on Aethelstan. He thinks he asked me.",
        do: { take: ["spider_silk", 4], quest: ["earls_silk", "done"], give: "dancers_shoes", coins: 60, opinion: 25, xp: 80 },
        options: [{ text: "I hope the earl notices.", goto: "hub" }],
      },
      gossip: { say: [{ if: { world: "pass_open" }, text: "Everyone's talking about you. The Pass, open! Gervase smiled in public." }, "Hugo's wine ships are late. Dame Isabel's begun talking to her husband's sea-chest. And the mage in the tower has asked for a hero three times this year, and nobody's come."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
