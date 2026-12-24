// Bryce, harbourmaster of Gullhaven (int_gull_bryce): keeps the harbour roll, takes the dues off
// the merchant ships, and speaks for the village. Wants the goblins off the Saltwood coast
// (quest "coast_goblins"). Married to Matilda.

import type { PersonDef } from "../../talk";

export const bryce: PersonDef = {
  name: "Bryce",
  title: "harbourmaster of Gullhaven",
  ties: [{ who: "matilda", is: "wife" }, { who: "ragna", is: "friend" }, { who: "ealdred", is: "the mayor of Ashford (they argue over the Salt Road)" }],
  looks: { kind: "blacksmith", variant: "murrey_brown" },
  day: [
    { from: 6, at: "int_gull_bryce/home", doing: "home", wander: 1 },
    { from: 7, at: "gullhaven/dock_c", doing: "docks", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_gull_bryce/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "gullhaven/harbour", doing: "docks", wander: 4, acts: ["talk"] },
    { from: 18, at: "int_gull_tavern/fire_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_gull_bryce/bryce_bed", sleep: true },
  ],
  asleep: ["...dues on the cargo... a penny the barrel..."],
  gifts: { love: ["gold_chalice"], like: ["@drink", "@food"], dislike: ["@trophies"], hint: "something fine for the harbour chest: gold." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "There's no place for you in Gullhaven." },
      first: {
        say: "Bryce, harbourmaster. I keep the roll, take the dues, and speak for Gullhaven when Ashford's mayor forgets we exist. Which is often.",
        options: [{ text: "Is there work?", goto: "goblins" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "docks" }, text: "Mind the ropes. What is it?" }, { if: { opinion: 40 }, text: "Gullhaven's friend! Sit, sit." }, "What is it?"],
        options: [
          { text: "Is there work?", if: { noQuest: "coast_goblins" }, goto: "goblins" },
          { text: "The goblins on the coast are dead.", if: { quest: ["coast_goblins", "kill"], questReady: "coast_goblins" }, goto: "goblins_done" },
          { text: "About the goblins...", if: { quest: ["coast_goblins", "kill"] }, goto: "goblins_remind" },
          { text: "Ships to Aldermouth?", goto: "ships" },
          { text: "Farewell." },
        ],
      },
      goblins: {
        say: "Goblins, out of the Saltwood, raiding the fish-racks and holing the boats drawn up on the shingle west along the coast. The harbour pays a bounty: kill three, and come back to me.",
        options: [{ text: "I'll see to them.", do: { quest: ["coast_goblins", "kill"] }, goto: "goblins_accept" }, { text: "Not now.", goto: "hub" }],
      },
      goblins_accept: { say: "West, along the coast where the Saltwood comes down to the sea. They've archers; keep moving.", options: [{ text: "Something else.", goto: "hub" }] },
      goblins_remind: { say: "Three of them, on the Saltwood coast, west.", options: [{ text: "Something else.", goto: "hub" }] },
      goblins_done: {
        say: "Three! The racks'll be safe a while. Here: the harbour's bounty, sixty copper, and the thanks of every boat in Gullhaven.",
        do: { quest: ["coast_goblins", "done"], world: "coast_goblins_killed", coins: 60, opinion: 25, xp: 40 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      ships: { say: [{ if: { world: "pass_open" }, text: "While the Pass was closed, the merchants for Aldermouth came down the Salt Road from Ashford and took ship here. A few still do. No passenger berths, mind; they're cargo boats, and their masters don't take strangers. The rest go over the mountains now, and Gullhaven's getting quiet again." }, "Since the Pass closed, the merchants for Aldermouth come down the Salt Road from Ashford and take ship here. No passenger berths, mind; they're cargo boats, and their masters don't take strangers. One day the Pass will open, and Gullhaven will be quiet again."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
