// Hugo, wine-merchant on Quay Street (int_ald_vintner): brings wine in by sea, and sends it over
// the Pass when the Pass is open. Married to Clarice.

import type { PersonDef } from "../../talk";

export const hugo: PersonDef = {
  name: "Hugo",
  title: "wine-merchant",
  ties: [{ who: "clarice", is: "wife" }, { who: "fulk", is: "sells him wine" }, { who: "leofric", is: "sold him wine, when the Pass was open (in Ashford)" }],
  looks: { kind: "farmer", variant: "murrey_flaxen" },
  day: [
    { from: 7, at: "int_ald_vintner/home", doing: "home", wander: 1 },
    { from: 9, at: "aldermouth/harbour", doing: "harbour", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_vintner/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/quay", doing: "quay", wander: 3, acts: ["talk"] },
    { from: 19, at: "int_ald_inn/long_table_c", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_ald_vintner/hugo_bed", sleep: true },
  ],
  asleep: ["...forty casks... forty..."],
  gifts: { love: ["flask_of_mead"], like: ["@drink"], dislike: ["@herbs"], hint: "anything good to drink." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Hugo; I bring the wine. If you've drunk wine anywhere on this island, it came through my cellar.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "How's trade?", goto: "trade" }, { text: "Farewell." }] },
      trade: { say: [{ if: { world: "pass_open" }, text: "Splendid! The Pass is open and my carts are in Ashford. Leofric's ordered twenty casks." }, "By sea to Gullhaven and up the Salt Road: slow, and half the profit goes to boatmen. If the Pass opened, I'd be rich again."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
