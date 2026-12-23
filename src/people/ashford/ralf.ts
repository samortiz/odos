// Ralf, Sigeric's journeyman (int_ash_weaponsmith): works the grinding wheel, owes Hamo the
// butcher money he lost at dice, and wants to go to Aldermouth and make swords for lords.

import type { PersonDef } from "../../talk";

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
        say: "Ralf. Journeyman to Sigeric, five years now. I'll be a master one day, in Aldermouth, making swords for lords. Once the Pass opens. And once I've paid Hamo.",
        options: [{ text: "Paid Hamo?", goto: "debt" }, { text: "Good luck to you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "inn" }, text: "Buying? No? Then sit and lose to me at dice." }, "What is it?"],
        options: [{ text: "About Hamo...", goto: "debt" }, { text: "Why Aldermouth?", goto: "aldermouth" }, { text: "Farewell." }],
      },
      debt: {
        say: "Four shillings at dice, over the winter. Hamo's patient, for a man with a cleaver. Don't tell Sigeric.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      aldermouth: {
        say: "It's a city. There are lords there who want a blade with gold on the hilt and pay for it. Here it's farmers wanting their axes ground. But nobody's crossed the Pass in a year, so here I am, grinding axes.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
