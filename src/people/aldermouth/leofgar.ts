// Leofgar, eel-man (int_ald_leofgar): sets eel traps where the Alder River meets the sea. Sells and buys
// eels, and wants his quarrel about bait with Leof of Ashford settled (quest "eel_bait").

import type { PersonDef } from "../../talk";
import { ASKS } from "../../data/market";
import { buys } from "../trade";

export const leofgar: PersonDef = {
  name: "Leofgar",
  title: "eel-man",
  ties: [{ who: "leof", is: "a fellow eel-catcher (in Ashford); they argue by message about bait" }],
  looks: { kind: "blacksmith", variant: "base" },
  day: [
    { from: 5, at: "aldermouth/wash", doing: "traps", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ald_leofgar/home", doing: "home", wander: 0.5 },
    { from: 14, at: "aldermouth/wash", doing: "traps", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ald_leofgar/home", doing: "home", wander: 0.5 },
    { from: 21, at: "int_ald_leofgar/leofgar_bed", sleep: true },
  ],
  asleep: ["...worms. Not bread. Worms..."],
  shop: {
    name: "Leofgar's Barrel",
    kinds: ["fish"],
    say: ["Eels. They're in the barrel. Don't put your hand in."],
    sells: [{ item: "eel" }, { item: "smoked_eel", opinion: 10 }],
    markup: ASKS.door,
    buys: buys(["eel", "lamprey", "conger"]),
  },
  gifts: { love: ["fishermans_stew", "eel"], like: ["@fish"], dislike: ["@clothes"], hint: "an eel, or a fisherman's stew." },
  talk: { start: [{ if: { below: -40 }, goto: "cold" }, { goto: "hub" }], nodes: {
    cold: { say: "No eels. Not for you." },
    bait: {
      say: "Leof! In Ashford! Eleven years he's told every carter who'd listen that you bait a trap with bread. Bread goes to paste. Ask him to his face, the next time you're there, by the traps where the Wend River runs into the lake: worms, or bread? And bring me back what he says. His words. Not a carter's.",
      options: [{ text: "I'll ask him.", do: { quest: ["eel_bait", "leof"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
    },
    bait_remind: { say: "Ashford. By the lake, at his traps, or in the inn of an evening. Worms or bread. His words.", options: [{ text: "Something else.", goto: "hub" }] },
    bait_done: {
      say: "...Neither? A dead eel? ...I've had eleven years of this. Do you know what I did last winter? I tried bread. Once. In the dark, so nobody'd see. I caught two. Here, take this, and these, and don't tell him about the bread.",
      do: { quest: ["eel_bait", "done"], coins: 60, give: ["smoked_eel", 2], opinion: 20, xp: 50 },
      options: [{ text: "Not a word.", goto: "hub" }],
    },
    hub: { say: [{ if: { met: false }, text: "Leofgar. Eels. There's an eel-man in Ashford who uses bread for bait. Bread! Tell him worms." }, "Hm?"], options: [{ text: "Any eels? (Trade)", shop: true }, { text: "You've a quarrel with the man in Ashford?", if: { noQuest: "eel_bait" }, goto: "bait" }, { text: "Leof says neither. A dead eel.", if: { quest: ["eel_bait", "leofgar"] }, goto: "bait_done" }, { text: "About Leof...", if: { quest: ["eel_bait", "leof"] }, goto: "bait_remind" }, { text: "What's under the grate by the river?", goto: "sewers" }, { text: "Farewell." }] },
    sewers: { say: "Eels. Some of them this long, white as candles, and no eyes. I had one up out of the grate on a line and I put it back. And claws in the deep cisterns, crayfish as big as a dog. As for it changing: it's the tide. Everything down there floats. Nobody listens.", options: [{ text: "Something else.", goto: "hub" }] }, } },
};
