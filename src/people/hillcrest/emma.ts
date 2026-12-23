// Emma, Ranulf the mayor's wife (int_hill_mayor): keeps the town's rolls straight, which her
// husband never could.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const emma: PersonDef = {
  name: "Emma",
  title: "the mayor's wife",
  ties: [{ who: "ranulf", is: "husband" }, { who: "elgiva", is: "friend" }],
  looks: { kind: "goodwife", variant: "russet_fair" },
  day: [
    { from: 6, at: "int_hill_mayor/hearth", doing: "home", sit: true, acts: ["work"] },
    { from: 9, at: "hillcrest/market_b", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_hill_mayor/hearth", doing: "home", sit: true, acts: ["work"] },
    { from: 15, at: "hillcrest/hives", doing: "visiting", wander: 2, acts: ["talk"] },
    { from: 17, at: "int_hill_mayor/hearth", doing: "home", sit: true },
    { from: 21, at: "int_hill_mayor/emma_bed", sleep: true },
  ],
  asleep: ["...Ranulf, the rolls..."],
  gifts: { love: ["@flowers"], like: ["@clothes", "wedge_of_cheese"], dislike: ["@weapons"], hint: "flowers." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Emma; the mayor's wife. He keeps the peace and I keep the rolls, and between us Hillcrest more or less knows who owns what.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "visiting" }, text: "Elgiva's showing me the hives. Mind the bees." }, "Yes?"], options: [{ text: "Did you always keep the rolls?", goto: "lessons" }, { text: "Farewell." }] },
      ...lessons("lessons", [{ if: { knows: ["gemcutting", true] }, text: "You're a cutter now, so you know. My grandfather would have liked you. He'd have said so by grumbling." }, "No. My grandfather cut stones for half the rings in Hillcrest, and I sat under his table and passed him his tools. I have his wheel still. It's a waste to let it stand. Shall I teach you?"], [
        { skill: "gemcutting", ask: "Teach me to cut gems", price: 75, fixture: { item: "gem_table", ask: "Sell me a table to cut stones at", done: "There were two wheels. I'm keeping his. This was my mother's, and she'd want it used. Put it in a house of your own, out of the draught." }, done: "Every stone has a way it wants to break. Find it first, and work across it. Start on small, common ones, and don't weep over them. He never let me near a ruby until I was twenty." },
        { skill: "gemcutting", to: 10, from: 5, ask: "Teach me your grandfather's way", price: 200, if: { opinion: 10 }, done: "Now the last faces. Lighter. Lighter than that. He used to breathe on the stone and count how long the mist stayed. There: that's a stone he'd have put his mark on." },
      ]),
    },
  },
};
