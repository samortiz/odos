// Haldor, Ragna's son, who serves at the Gull (int_gull_tavern) of an evening and all night,
// when he lets the spare bed, and sleeps the morning. He wants to go to sea.

import type { PersonDef } from "../../talk";
import { nightNodes, nightOptions, type NightTerms } from "../inn";
import { INN } from "./ragna";

const NIGHT: NightTerms = {
  at: "serving", ale: INN.ale, bed: INN.bed,
  say: {
    ale: ["Gull ale. Same as Mother pours, and I spill less."],
    bed: [{ if: { opinion: 40 }, text: "The bed under the far wall, and no charge. Mother says you're all right." }, "The spare, under the far wall. You pay the once, and it's yours any night you're in Gullhaven."],
    let: ["The far wall, under the window. Go quiet, Mother's asleep."],
    abed: ["The far wall. It's kept for you."],
  },
};

export const haldor: PersonDef = {
  name: "Haldor",
  title: "serving at the Gull",
  ties: [{ who: "ragna", is: "mother" }, { who: "ysolde", is: "sweet on her" }, { who: "ulf", is: "wants to crew for him" }],
  looks: { kind: "farmer", variant: "sky_red" },
  day: [
    { from: 7, at: "int_gull_tavern/serving", wander: 2, acts: ["work", "talk"] },
    { from: 8, at: "int_gull_tavern/haldor_bed", sleep: true },
    { from: 14, at: "gullhaven/dock_b", doing: "docks", wander: 2, acts: ["talk"] },
    { from: 16, at: "int_gull_tavern/serving", wander: 2, acts: ["work", "talk"] },
    { from: 23, at: "int_gull_tavern/bar", doing: "serving", wander: 0.8, acts: ["work", "talk"] },
  ],
  lets: "int_gull_tavern/spare_bed",
  asleep: ["...haul away... haul..."],
  gifts: { love: ["fishermans_stew", "fishing_rod"], like: ["@fish", "@drink"], dislike: ["@flowers"], hint: "fishing tackle; he'd rather be at sea. A fisherman's stew, for want of it." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Mother says you're not welcome." },
      first: { say: [{ if: { hired: "ulf" }, text: "Haldor. I serve, because Mother says so. I'd rather be out on the boats. Only Ulf said he'd take me, and Ulf's gone to work for you. One day." }, "Haldor. I serve, because Mother says so. I'd rather be out with Ulf on the boat. One day."], options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "docks" }, text: "Watching the boats. Don't tell Mother." }, { if: { hour: [23, 7], at: "serving" }, text: "I keep the nights, so Mother can sleep. Nothing out there but the tide. Ale? A bed?" }, "What'll it be?"],
        options: [...nightOptions(NIGHT), { text: "Why not go to sea?", goto: "sea" }, { text: "Farewell." }],
      },
      ...nightNodes(NIGHT),
      sea: { say: "Mother lost my father to it, off Gull Point. She says one's enough. Ulf says I've the hands for it. And Ysolde, at the boatyard, says I'd look well in oilskin. Not that that matters.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
