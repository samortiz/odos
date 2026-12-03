// Eustace, master shipwright (int_ald_boatyard): builds the city's ships on the shore below the
// river mouth; taught Osmund of Gullhaven. Sells tackle, buys timber. His journeyman Jocelyn.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

export const eustace: PersonDef = {
  name: "Eustace",
  title: "master shipwright",
  ties: [{ who: "jocelyn", is: "journeyman" }, { who: "osmund", is: "his old apprentice (the shipwright, in Gullhaven)" }, { who: "warin", is: "buys his rope" }],
  looks: { kind: "blacksmith", variant: "tawny_dark" },
  day: [
    { from: 6, at: "aldermouth/slip", doing: "slip", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ald_boatyard/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_boatyard/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/middle_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_boatyard/eustace_bed", sleep: true },
  ],
  asleep: ["...clinker... caulk it..."],
  shop: { name: "Eustace's Boatyard", kinds: ["boats", "timber"], say: ["Tackle, rods, timber. Ships to order, if you've a year and a fortune."],
    sells: [{ item: "fishing_rod" }, { item: "sound_timber", price: 11 }, { item: "firewood", price: 2 }, { item: "felling_axe" }], buys: [...buys(["sound_timber"], 1), ...buys(["yew_stave", "firewood"], 0.8)] },
  gifts: { love: ["sound_timber"], like: ["@wood", "@drink"], dislike: ["@flowers"], hint: "sound timber." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Off my slip." },
      first: { say: "Eustace, shipwright. Every ship in this harbour came off my slip, or my master's. Osmund in Gullhaven learned the adze from me. Tell him his clinker's still too tight.", options: [{ text: "Show me your tackle. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "slip" }, text: "Mind the adze." }, "What do you need?"], options: [{ text: "Show me your tackle. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
