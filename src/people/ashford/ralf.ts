// Ralf, Sigeric's journeyman (int_ash_weaponsmith): works the grinding wheel, owes Hamo the
// butcher money he lost at dice, and wants to go to Aldermouth and make swords for lords.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const ralf: PersonDef = {
  name: "Ralf",
  title: "weaponsmith's journeyman",
  fights: { rank: "fighter" },
  ties: [{ who: "sigeric", is: "master" }, { who: "hamo", is: "owes him money" }],
  looks: { kind: "lad", variant: "grey_chestnut" },
  day: [
    { from: 6, at: "int_ash_weaponsmith/home", doing: "work", wander: 1.5, acts: ["work"] },
    { from: 12, at: "int_ash_weaponsmith/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_weaponsmith/home", doing: "work", wander: 1.5, acts: ["work"] },
    { from: 18, at: "int_ash_inn/corner", doing: "inn", wander: 0.5, acts: ["talk"] },
    { from: 23, at: "int_ash_weaponsmith/ralf_bed", sleep: true },
  ],
  asleep: ["...double sixes... I swear..."],
  gifts: { love: ["flask_of_mead"], like: ["@drink", "@weapons"], dislike: ["@herbs"], hint: "drink, and blades to look at." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Get away from me." },
      first: {
        say: [{ if: { world: "pass_open" }, text: "Ralf. Journeyman to Sigeric, five years now. I'll be a master one day, in Aldermouth, making swords for lords. The Pass is open, so there's only Hamo to pay." }, "Ralf. Journeyman to Sigeric, five years now. I'll be a master one day, in Aldermouth, making swords for lords. Once the Pass opens. And once I've paid Hamo."],
        options: [{ text: "Paid Hamo?", goto: "debt" }, { text: "Good luck to you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "inn" }, text: "Buying? No? Then sit and lose to me at dice." }, "What is it?"],
        options: [{ text: "Could you teach me smithing?", goto: "lessons" }, { text: "About Hamo...", goto: "debt" }, { text: "Why Aldermouth?", goto: "aldermouth" }, { text: "Farewell." }],
      },
      ...lessons("lessons", "Teach? For coin? Yes. Only not so loud: Sigeric thinks I give it away. And Hamo would want to know where the money went.", [
        { skill: "smithing", ask: "Teach me to forge", price: 55, tool: { tool: "hammer", item: "smiths_hammer", with: 140, buy: "Buy a hammer and learn to forge" }, done: "Let the hammer do the work, and turn the piece every blow or it'll bend like a fish. You'll spoil some. I spoiled a whole winter of them. Keep the bits: iron forgives.",
          fixture: { item: "anvil", ask: "I want an anvil of my own", done: "Sigeric's old one. He's been on at me to shift it out of the yard since autumn. Mind your toes." } },
        { skill: "smithing", to: 6, from: 2, ask: "Show me what a journeyman knows", price: 110, if: { opinion: 5 }, done: "See the line down the middle? Work out from that, both sides the same, and the blade stays true. Five years, that took me. You've had it in an hour. Don't tell anyone what I charged." },
      ]),
      debt: {
        say: "Four shillings at dice, over the winter. Hamo's patient, for a man with a cleaver. Don't tell Sigeric.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      aldermouth: {
        say: [{ if: { world: "pass_open" }, text: "It's a city. There are lords there who want a blade with gold on the hilt and pay for it. Here it's farmers wanting their axes ground. And the Pass is open now, so I've no excuse left but Hamo." }, "It's a city. There are lords there who want a blade with gold on the hilt and pay for it. Here it's farmers wanting their axes ground. But nobody's crossed the Pass in a year, so here I am, grinding axes."],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
