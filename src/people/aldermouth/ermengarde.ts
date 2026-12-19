// Ermengarde, barber-surgeon on Back Lane (int_ald_healer): sets bones, sews wounds, draws teeth;
// sells cures and bandages. Her daughter Juetta is learning the work.

import type { PersonDef } from "../../talk";
import { buys, DRAUGHTS } from "../trade";
import { ASKS, PAYS } from "../../data/market";

export const ermengarde: PersonDef = {
  name: "Ermengarde",
  title: "barber-surgeon",
  ties: [{ who: "juetta", is: "daughter" }, { who: "aelred", is: "buys his potions" }, { who: "wymar", is: "sews up his watchmen" }],
  looks: { kind: "goodwife", variant: "sanguine_dark" },
  day: [
    { from: 7, at: "int_ald_healer/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_healer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_healer/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 19, at: "int_ald_healer/home", doing: "home", wander: 1 },
    { from: 22, at: "int_ald_healer/ermengarde_bed", sleep: true },
  ],
  asleep: ["...hold him down... there..."],
  shop: {
    name: "Ermengarde's", kinds: ["healer"],
    say: [{ if: { opinion: 20 }, text: "For you, the good salve, at cost." }, "Bandages, salves, cures. Sit down if you're bleeding; not on that, on the chair."],
    markup: ASKS.city,
    sells: [{ item: "linen_bandage" }, { item: "healing_potion" }, { item: "strong_healing_potion" }, { item: "great_healing_potion", opinion: 30 }, { item: "antidote" }, { item: "potion_vigour_weak" }, { item: "potion_vigour_regular", opinion: 10 },
      { item: "potion_stanching_weak" }, { item: "potion_cooling_weak" }, { item: "potion_mending_regular", opinion: 15 }, { item: "potion_pilgrim_weak", opinion: 25 },
      { item: "recipe_potion_cooling" }, { item: "recipe_potion_healers_hand", opinion: 20 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "scroll_soothe_wounds" }, { item: "scroll_cleanse" }, { item: "scroll_blessing_of_vigour" },
      { item: "scroll_healing_circle", opinion: 10 }, { item: "scroll_aegis", opinion: 20 }, { item: "scroll_purity", opinion: 20 },
      { item: "scroll_greater_mend", opinion: 30 }, { item: "scroll_renewal", opinion: 40 }, { item: "scroll_restoration", opinion: 60 },
      { item: "willow_wand", opinion: 10 }, { item: "ring_of_mending", opinion: 25 }, { item: "amulet_of_vigour", opinion: 30 }],
    buys: [...buys(["spider_silk", "nettle_fibre"], PAYS.side), ...buys(DRAUGHTS)],
  },
  gifts: { love: ["spider_silk"], like: ["@herbs", "@drink"], dislike: ["@trophies"], hint: "spider silk; it makes the best stitches." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Bleed elsewhere." },
      first: { say: "Ermengarde. Barber-surgeon. I've sewn up half the harbour watch and drawn teeth from the other half. Hurt? Sit.", options: [{ text: "Show me your cures. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Where does it hurt?", options: [{ text: "Show me your cures. (Trade)", shop: true }, { text: "Anything for the mountains?", goto: "advice" }, { text: "Farewell." }] },
      advice: { say: "An antidote for every scorpion, and two for the wyvern. Bandages: more than you think. And if the troll gets hold of you, don't try to pull free; it's what it wants. Don't waste arrows on it either: I took a dozen out of a watchman's troll-hide jerkin once, and not one had gone through.", do: { foe: { troll: ["pierce"] } }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
