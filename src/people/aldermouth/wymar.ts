// Sergeant Wymar of the Aldermouth harbour watch (int_ald_watch): keeps the harbour and the north
// gate. The wyvern on the Crowns takes the farms' cattle (quest "crowns_wyvern").

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const wymar: PersonDef = {
  name: "Wymar",
  title: "sergeant of the harbour watch",
  fights: { rank: "fighter" },
  ties: [{ who: "peter", is: "watchman" }, { who: "aethelstan", is: "answers to him" }, { who: "edric", is: "old comrade (the captain of the watch, in Hillcrest)" }],
  looks: { kind: "blacksmith", variant: "woad_black" },
  day: [
    { from: 6, at: "aldermouth/harbour", doing: "watch", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_watch/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/gate", doing: "watch", wander: 2, acts: ["talk"] },
    { from: 20, at: "int_ald_inn/window_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 23, at: "int_ald_watch/wymar_bed", sleep: true },
  ],
  asleep: ["...the watch is set... set..."],
  gifts: { love: ["steel_helm"], like: ["@weapons", "@drink"], dislike: ["@flowers"], hint: "a soldier's kit." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Drill you? I drill the watch every morning. Toughness, shield-work, fists, or the quarterstaff: pay the watch's fee and I'll give you what I give my lads.", [
        { skill: "toughness", to: 12, from: 5, ask: "Toughen me up", price: 100, done: "Down. Up. Down. Up. Good. Hurts? It's meant to. You'll stand longer for it." },
        { skill: "shield", to: 10, ask: "Teach me shield-work", price: 70, done: "Shield up, not out. Meet the blow on the slope and let it go past. Never look over the rim; look round it." },
        { skill: "brawling", to: 10, ask: "Teach me to fight bare-handed", price: 50, done: "Fists close, chin down, hit through him, not at him. And when it's a tavern, hit first." },
        { skill: "staff", to: 10, ask: "Teach me the quarterstaff", price: 70, done: "Hands a shoulder apart, both ends working. Block high, strike low. A staff keeps a sword off you if you keep it moving." },
      ]),
      cold: { say: "The watch has its eye on you." },
      first: { say: "Wymar, sergeant of the harbour watch. You came over the mountains? Then you're harder than you look, or luckier.", options: [{ text: "Any trouble?", goto: "wyvern" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: "What is it?",
        options: [
          { text: "Any trouble?", if: { noQuest: "crowns_wyvern" }, goto: "wyvern" },
          { text: "The wyvern on the Crowns is dead.", if: { quest: ["crowns_wyvern", "kill"], questReady: "crowns_wyvern" }, goto: "wyvern_done" },
          { text: "About the wyvern...", if: { quest: ["crowns_wyvern", "kill"] }, goto: "wyvern_remind" },
          { text: "Will you drill me?", if: { at: "watch" }, goto: "lessons" }, { text: "Farewell." },
        ],
      },
      wyvern: {
        say: [
          { if: { level: 5 }, text: "A wyvern, nesting on the crags under the Crowns, east of the fields. It takes a cow a week from Osgod and Aylmer. On the ground it fights like a cock in a ring; hurt, it flies, and stings from the air. Take a bow, and an antidote." },
          "A wyvern on the Crowns. It's beyond you yet. Help Aylmer with his bear and come back.",
        ],
        options: [{ text: "I'll kill it.", if: { level: 5 }, do: { quest: ["crowns_wyvern", "kill"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      wyvern_remind: { say: "The crags under the Crowns, east of the fields. Bow and antidote.", options: [{ text: "Something else.", goto: "hub" }] },
      wyvern_done: {
        say: "The wyvern! Osgod will weep. Here: two silver from the watch's chest, and the earl's thanks, which I'll write down so you can prove it.",
        do: { quest: ["crowns_wyvern", "done"], world: "wyvern_slain", coins: 200, opinion: 25, xp: 160 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
    },
  },
};
