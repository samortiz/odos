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
    { from: 21, at: "int_ald_apothecary_upper/aelred_bed", sleep: true },
  ],
  asleep: ["...Elfric, the poppy... too heavy..."],
  shop: {
    name: "Master Aelred's", kinds: ["potions", "herbs", "recipes"],
    say: ["Every virtue that can be bottled. And the receipts, for those who'd brew."],
    markup: 1.2,
    sells: [{ item: "healing_potion" }, { item: "strong_healing_potion" }, { item: "great_healing_potion", opinion: 20 }, { item: "antidote" }, { item: "potion_fire_2" }, { item: "potion_frost_2" }, { item: "potion_vigour_2" }, { item: "potion_mind_2" },
      { item: "potion_strength_2" }, { item: "potion_swiftness_2" }, { item: "potion_warding_2" }, { item: "potion_shadow_2" },
      { item: "potion_warding_3", opinion: 25 }, { item: "potion_vigour_3", opinion: 25 },
      { item: "recipe_potion_mind" }, { item: "recipe_potion_shadow", opinion: 10 }, { item: "recipe_potion_fire", opinion: 15 }, { item: "recipe_potion_frost", opinion: 15 },
      // More of the trade (gear_items.ts; scrolls, magic.ts), the best for friends.
      { item: "ring_of_the_adder", opinion: 10 }, { item: "amber_amulet", opinion: 25 }],
    buys: [...buys(Object.keys(FORAGE_ITEMS), 0.6), ...buys(["adder_venom_sac", "wisp_light", "mire_toad_skin", "scorpion_venom", "leech_jaws", "lurkers_eye", "brood_mothers_eye", "troll_tooth", "wyvern_venom", "dragons_heart"], 0.65), ...buys(DRAUGHTS, 0.9)],
  },
  gifts: { love: ["mushroom_fry", "dragons_heart", "wyvern_venom"], like: ["@herbs", "@mushrooms"], dislike: ["@drink"], hint: "rare things for the craft, and a mushroom fry." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "My shop is closed to you." },
      first: { say: "Aelred, apothecary. Fifty years at this counter. Elfric of Ashford and Oswin of Hillcrest learned here; one was clever and one was careful, and neither listened.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: { say: "What do you need?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "How are Elfric and Oswin?", goto: "pupils" }, { text: "Farewell." }] },
      pupils: { say: [{ if: { quest: ["brood_mothers_eye", "done"] }, text: "Oswin can see again? A brood mother's eye! It's in my own receipts, and I never believed it. Remarkable." }, "Elfric still too heavy with the poppy, I expect. Oswin going blind, I hear. Tell them both their old master is still alive, out of spite."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
