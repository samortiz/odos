// Haldor, Ragna's son, who serves at the Gull (int_gull_tavern) and wants to go to sea.

import type { PersonDef } from "../../talk";

export const haldor: PersonDef = {
  name: "Haldor",
  title: "serving at the Gull",
  ties: [{ who: "ragna", is: "mother" }, { who: "ysolde", is: "sweet on her" }, { who: "ulf", is: "wants to crew for him" }],
  looks: { kind: "farmer", variant: "sky_red" },
  day: [
    { from: 8, at: "int_gull_tavern/serving", wander: 2, acts: ["work", "talk"] },
    { from: 13, at: "gullhaven/dock_b", doing: "docks", wander: 2, acts: ["talk"] },
    { from: 16, at: "int_gull_tavern/serving", wander: 2, acts: ["work", "talk"] },
    { from: 23, at: "int_gull_tavern/haldor_bed", sleep: true },
  ],
  asleep: ["...haul away... haul..."],
  gifts: { love: ["fishermans_stew", "fishing_rod"], like: ["@fish", "@drink"], dislike: ["@flowers"], hint: "fishing tackle; he'd rather be at sea. A fisherman's stew, for want of it." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Mother says you're not welcome." },
      first: { say: "Haldor. I serve, because Mother says so. I'd rather be out with Ulf on the boat. One day.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "docks" }, text: "Watching the boats. Don't tell Mother." }, "What'll it be?"],
        options: [{ text: "Why not go to sea?", goto: "sea" }, { text: "Farewell." }],
      },
      sea: { say: "Mother lost my father to it, off Gull Point. She says one's enough. Ulf says I've the hands for it. And Ysolde, at the boatyard, says I'd look well in oilskin. Not that that matters.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
