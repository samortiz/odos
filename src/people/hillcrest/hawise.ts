// Hawise, Baldric the weaponsmith's wife (int_hill_weaponsmith): keeps the shop when he's at the
// anvil, and the peace when he's at the inn.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const hawise: PersonDef = {
  name: "Hawise",
  title: "the weaponsmith's wife",
  ties: [{ who: "baldric", is: "husband" }, { who: "wulfrun", is: "friend" }],
  looks: { kind: "market_woman", variant: "walnut_murrey" },
  day: [
    { from: 6, at: "int_hill_weaponsmith/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "hillcrest/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_hill_weaponsmith/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_weaponsmith/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_hill_weaponsmith/hawise_bed", sleep: true },
  ],
  asleep: ["...Baldric, the door..."],
  gifts: { love: ["madder_tunic"], like: ["@clothes", "@flowers"], dislike: ["@weapons"], hint: "something to wear that isn't sharp." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Leave us be." },
      first: { say: "Hawise; Baldric's wife. I live in a house full of swords. You'd think I'd like them by now. I don't.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "What's the gossip?", goto: "gossip" }, { text: "Do you ever work the furnace?", goto: "lessons" }, { text: "Farewell." }] },
      ...lessons("lessons", [{ if: { knows: ["smelting", true] }, text: "Every morning. You know the work, then. Isn't it better before it's a sword?" }, "Every morning, before Baldric's up. I like metal before it is a sword. It's only a colour then, and it hasn't hurt anyone. I'll show you, if you want."], [
        { skill: "smelting", ask: "Teach me to smelt", price: 60, fixture: { item: "house_furnace", ask: "Sell me a furnace for a house of my own", done: "It was to be our second, and we've no room for a second. Give it a room where nobody sleeps too near. And make something kind with it, now and then." }, done: "Watch the colour, not the clock. Red's too cold, and white's too late. When it runs like honey, let it out. And you can put old swords in. I like that part best." },
        { skill: "smelting", to: 10, from: 5, ask: "Teach me to read the colours", price: 180, if: { opinion: 10 }, done: "Silver goes bright all at once, like someone opening a shutter. Gold never hurries. If you see green in the flame, there's copper in it, whatever the seller told you." },
      ]),
      gossip: { say: [{ if: { hired: "odo" }, text: "Alric at the inn wants to join the watch. Odo's gone off to work for you, with a stick, and Rowena's lifting her own flour. Gamel the hedger's been seen walking out to the north downs at night, which nobody sensible does. And Tancred hasn't smiled since the spring of the long frost." }, "Alric at the inn wants to join the watch. Odo wants to be a drover. Gamel the hedger's been seen walking out to the north downs at night, which nobody sensible does. And Tancred hasn't smiled since the spring of the long frost."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
