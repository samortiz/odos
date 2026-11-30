// Master Aelred, apothecary on the High Street (int_ald_apothecary): taught Elfric of Ashford and
// Oswin of Hillcrest, fifty years ago. Potions of every virtue, cures, and written potion recipes;
// buys herbs. His assistant Rohese.

import type { PersonDef } from "../../talk";
import { FORAGE_ITEMS } from "../../forage";
import { buys, DRAUGHTS } from "../trade";

export const aelred: PersonDef = {
  name: "Aelred",
  title: "master apothecary",
  ties: [{ who: "rohese", is: "his assistant" }, { who: "elfric", is: "his old pupil (the apothecary, in Ashford)" }, { who: "oswin", is: "his old pupil (in Hillcrest)" }, { who: "godgifu", is: "buys her herbs" }],
  looks: { kind: "village_elder", variant: "green_grey" },
  day: [
    { from: 7, at: "int_ald_apothecary/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_apothecary/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_apothecary/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_apothecary/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_apothecary/aelred_bed", sleep: true },
  ],
  asleep: ["...Elfric, the poppy... too heavy..."],
  shop: {
    name: "Master Aelred's", kinds: ["potions", "herbs", "recipes"],
    say: ["Every virtue that can be bottled. And the receipts, for those who'd brew."],
    markup: 1.2,
    sells: [{ item: "healing_draught" }, { item: "strong_healing_draught" }, { item: "great_healing_draught", opinion: 20 }, { item: "antidote" }, { item: "draught_fire_2" }, { item: "draught_frost_2" }, { item: "draught_vigour_2" }, { item: "draught_mind_2" },
      { item: "draught_strength_2" }, { item: "draught_swiftness_2" }, { item: "draught_warding_2" }, { item: "draught_shadow_2" },
      { item: "draught_warding_3", opinion: 25 }, { item: "draught_vigour_3", opinion: 25 },
      { item: "recipe_draught_mind" }, { item: "recipe_draught_shadow", opinion: 10 }, { item: "recipe_draught_fire", opinion: 15 }, { item: "recipe_draught_frost", opinion: 15 }],
    buys: [...buys(Object.keys(FORAGE_ITEMS), 0.6), ...buys(["venom_sac", "wisp_light", "toad_skin", "scorpion_venom", "brood_eye", "troll_tooth", "wyvern_venom", "dragon_heart"], 0.65), ...buys(DRAUGHTS, 0.9)],
  },
  gifts: { love: ["dish_mushroom_fry", "dragon_heart", "wyvern_venom"], like: ["@herbs", "@mushrooms"], dislike: ["@drink"], hint: "rare things for the craft, and a mushroom fry." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "My shop is closed to you." },
      first: { say: "Aelred, apothecary. Fifty years at this counter. Elfric of Ashford and Oswin of Hillcrest learned here; one was clever and one was careful, and neither listened.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: { say: "What do you need?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "How are Elfric and Oswin?", goto: "pupils" }, { text: "Farewell." }] },
      pupils: { say: [{ if: { quest: ["brood_eye", "done"] }, text: "Oswin can see again? A brood mother's eye! It's in my own receipts, and I never believed it. Remarkable." }, "Elfric still too heavy with the poppy, I expect. Oswin going blind, I hear. Tell them both their old master is still alive, out of spite."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
