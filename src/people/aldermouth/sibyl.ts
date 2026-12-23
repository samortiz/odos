// Sibyl, Roland the swordsmith's wife (int_ald_weaponsmith).

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const sibyl: PersonDef = {
  name: "Sibyl",
  title: "the swordsmith's wife",
  ties: [{ who: "roland", is: "husband" }, { who: "amice", is: "friend" }],
  looks: { kind: "goodwife", variant: "russet_fair" },
  day: [
    { from: 7, at: "int_ald_weaponsmith/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_weaponsmith/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_weaponsmith/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_weaponsmith/sibyl_bed", sleep: true },
  ],
  asleep: ["...Roland, the forge... it's late..."],
  gifts: { love: ["@flowers"], like: ["@clothes"], dislike: ["@weapons"], hint: "flowers; anything not sharp." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Sibyl; Roland's wife. He'll talk to you about steel until you weep. Come to me for anything else." }, "Yes?"], options: [{ text: "Who minds the fire, while Roland talks?", goto: "lessons" }, { text: "Farewell." }] },
    ...lessons("lessons", [{ if: { knows: ["smelting", true] }, text: "I do. He makes the swords; I make what he makes them from. You'll know what that takes." }, "I do. I've minded Roland's fire since we were married. He makes the swords; I make what he makes them from. Nobody asks about that. You could be the first."], [
      { skill: "smelting", ask: "Teach me to smelt", price: 65, fixture: { item: "house_furnace", ask: "Sell me a furnace for a house of my own", done: "Brick, bands and bellows. Don't light it full the first time: let it dry. After that it will outlast you." }, done: "Feed it a little at a time. Everyone wants to fill it and walk away. You can walk away once it's drawing well, and not before. There, hear it? That's drawing well." },
      { skill: "smelting", to: 15, from: 8, ask: "Teach me what you know of the fire", price: 320, if: { opinion: 10 }, done: "The last of the metal comes out when you think there's none left. Everyone stops too soon. Wait. Wait... now. That's the part Roland has never noticed." },
    ]),
  } },
};
