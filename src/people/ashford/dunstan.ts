// Dunstan, an old soldier on the lake road (int_ash_dunstan): went to the wars with Sigeric's
// sword and Godwin's mail and came back with both. Sits on the bench by his door telling the
// children stories, and by the Ford House fire telling everyone else.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const dunstan: PersonDef = {
  name: "Dunstan",
  title: "old soldier",
  fights: { rank: "fighter" },
  ties: [{ who: "sigeric", is: "friend (his sword)" }, { who: "godwin", is: "friend (his mail)" }, { who: "wystan", is: "fought beside him once (the old soldier in Millbrook)" }, { who: "piers", is: "tells him stories" }],
  looks: { kind: "village_elder", variant: "russet_grey" },
  day: [
    { from: 7, at: "int_ash_dunstan/hearth", doing: "home", sit: true },
    { from: 9, at: "ashford/dunstan_bench", doing: "bench", wander: 0.5, acts: ["talk"] },
    { from: 12, at: "int_ash_dunstan/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "ashford/dunstan_bench", doing: "bench", wander: 0.5, acts: ["talk"] },
    { from: 18, at: "int_ash_inn/fire_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_ash_dunstan/dunstan_bed", sleep: true },
  ],
  asleep: ["...hold the ford... hold..."],
  gifts: { love: ["flask_of_mead", "kettle_hat"], like: ["@drink", "@weapons"], dislike: ["@flowers"], hint: "mead, and an old soldier's hat." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Take a blow? Ha! Sixty years of practice. Wystan in Millbrook will have told you the first of it. I'll tell you the rest, for the price of a jug.", [
        { skill: "toughness", to: 7, ask: "Teach me", price: 35, done: "Roll with it. Let the shoulder go and the blow goes with it. Keep your chin in and your breath out, and get up. Always get up. Now go and get knocked down a few hundred times." },
      ]),
      harrow_food: {
        say: "Woundwort pottage, three days, out of one pot: woundwort and whatever root we dug out of the bank. It stops a wound bleeding, woundwort. And after, back in the town, beef brewis: bread soaked in beef broth with the beef on top. I'd have died for that bowl. Very nearly did.",
        options: [{ text: "Teach me the pottage.", if: { opinion: 10, recipe: ["woundwort_pottage", false] }, do: { recipe: "woundwort_pottage" }, goto: "dunstan_taught" }, { text: "Teach me the brewis.", if: { opinion: 25, recipe: ["beef_brewis", false] }, do: { recipe: "beef_brewis" }, goto: "dunstan_taught" }, ...[{ text: "Something else.", goto: "hub" }, { text: "Farewell." }]],
      },
      dunstan_taught: {
        say: "There. Eat it before a fight, and think of Harrow Ford.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      cold: { say: "I've killed better than you. Move along." },
      first: {
        say: "Sit, sit, there's room on the bench. Dunstan. Twenty years under the banner, three sieges, and never a wound that didn't heal, thanks to Godwin's mail. Or Sigeric's sword. They'll tell you which.",
        options: [{ text: "Tell me about the wars.", goto: "wars" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "inn" }, text: "Leofric! The good stuff for my friend." }, "Well?"],
        options: [{ text: "Tell me about the wars.", goto: "wars" }, { text: "Any advice for a fighter?", goto: "advice" }, { text: "Do you know Wystan of Millbrook?", goto: "wystan" }, { text: "What kept you fed at Harrow?", if: { opinion: 10 }, goto: "harrow_food" }, { text: "Teach me to take a blow.", if: { at: ["bench", "inn"] }, goto: "lessons" }, { text: "Farewell." }],
      },
      wars: {
        say: "The end of the siege, we held the ford at Harrow for three days with forty men. The enemy had two hundred and a siege engine they couldn't get across the mud. I stood in the river up to my knees with Sigeric's sword and swung till I couldn't lift it. Sigeric says the sword saved me. Godwin says the mail. I say the mud.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      advice: {
        say: "Never fight what you can walk round. Never walk round what'll follow you. Take more potions than you think you'll need. And if it's bigger than you, and it's got friends, come home and drink about it.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      wystan: {
        say: "Wystan! The old devil. He was at Harrow Ford, in the archers. Eleven weeks, that siege. We ate the horses. Tell him Dunstan's still alive, and still owes him a drink, and isn't going to pay it.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
