// Osmund, shipwright (int_gull_boatyard): builds and mends the village boats, sells fishing
// tackle, and buys timber. Has Ulf's new boat on the stocks and no timber for her keel (quest
// "keel_timber"). His daughter Ysolde makes and mends nets.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

export const osmund: PersonDef = {
  name: "Osmund",
  title: "shipwright",
  ties: [{ who: "ysolde", is: "daughter" }, { who: "ulf", is: "building his new boat" }, { who: "godric", is: "buys his timber, when it comes (the woodcutter, in Greystone Pines)" }],
  looks: { kind: "blacksmith", variant: "tawny_dark" },
  day: [
    { from: 6, at: "gullhaven/slip", doing: "slip", wander: 2, acts: ["work"] },
    { from: 12, at: "int_gull_boatyard/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_gull_boatyard/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_gull_tavern/bar_a", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_gull_boatyard/osmund_bed", sleep: true },
  ],
  asleep: ["...clinker... lap it... lap it..."],
  shop: {
    name: "Osmund's Boatyard",
    kinds: ["boats", "timber"],
    say: ["Tackle, line and rods; timber bought. Boats to order, if you've a year and a purse."],
    sells: [{ item: "fishing_rod" }, { item: "firewood", price: 2 }, { item: "sound_timber", price: 11 }, { item: "skinning_knife" }, { item: "small_coffer" }, { item: "sea_chest" }],
    buys: [...buys(["sound_timber"], 1.1), ...buys(["yew_stave", "firewood"], 0.8)],
  },
  gifts: { love: ["loaded_trencher", "sound_timber", "yew_stave"], like: ["@wood", "@drink"], dislike: ["@flowers"], hint: "good timber, always, and a loaded trencher at the noon break." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Off my slip." },
      first: {
        say: [{ if: { at: "slip" }, text: "Mind the adze. Osmund, shipwright. That's Ulf's new boat on the stocks, or will be, if I ever get timber for her keel." }, "Osmund. I build boats, and sell tackle to them as fish from the shore."],
        options: [{ text: "Show me your tackle. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "slip" }, text: "Hand me that maul. What is it?" }, "What can I do for you?"],
        options: [
          { text: "Show me your tackle. (Trade)", shop: true },
          { text: "What does the boat need?", if: { noQuest: "keel_timber" }, goto: "keel" },
          { text: "I've brought timber for the keel.", if: { quest: ["keel_timber", "bring"], has: ["sound_timber", 4] }, goto: "keel_done" },
          { text: "Farewell." },
        ],
      },
      keel: {
        say: "A keel. Four lengths of sound timber, heartwood, straight. Godric in the Pines sends it down when he can, but nothing's come this month. If you've a felling axe and the knack, bring me four, and you'll have my thanks and a rod worth having.",
        do: { tastes: { love: ["sound_timber"] } },
        options: [{ text: "I'll bring you timber.", do: { quest: ["keel_timber", "bring"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      keel_done: {
        say: "Four, and straight as a rule! Ulf'll have his boat by midsummer. Here: a rod I made for myself and never use, and thirty copper.",
        do: { take: ["sound_timber", 4], quest: ["keel_timber", "done"], give: "fishing_rod", coins: 30, opinion: 20, xp: 30 },
        options: [{ text: "Thank you.", goto: "hub" }],
      },
    },
  },
};
