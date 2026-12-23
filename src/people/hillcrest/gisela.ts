// Gisela, apothecary on the High Street (int_hill_apothecary): learned from her father Oswin,
// who learned in Aldermouth alongside Elfric of Ashford. Potions, cures, written potion
// recipes; buys herbs. Wants a brood mother's eye for her father's failing sight (quest "brood_mothers_eye").

import type { PersonDef } from "../../talk";
import { FORAGE_ITEMS } from "../../data/forage";
import { buys, DRAUGHTS, lessons } from "../trade";
import { ASKS } from "../../data/market";

export const gisela: PersonDef = {
  name: "Gisela",
  title: "apothecary",
  fights: { arm: "magic" },
  ties: [{ who: "oswin", is: "father (taught her)" }, { who: "elfric", is: "her father's old fellow-pupil (the apothecary, in Ashford)" }],
  looks: { kind: "village_maid", variant: "weld_black" },
  day: [
    { from: 7, at: "int_hill_apothecary/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_apothecary/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_apothecary/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_hill_apothecary/home", doing: "home", wander: 1 },
    { from: 22, at: "int_hill_apothecary_upper/gisela_bed", sleep: true },
  ],
  asleep: ["...Father's drops... three, at dusk..."],
  shop: {
    name: "Gisela's",
    kinds: ["potions", "herbs", "healer", "recipes"],
    say: ["Potions, cures, and recipes for those who'd brew. Everything's labelled; Father insists."],
    markup: ASKS.door,
    sells: [{ item: "healing_potion" }, { item: "strong_healing_potion", opinion: 15 }, { item: "antidote" }, { item: "linen_bandage" },
      { item: "potion_embers_weak" }, { item: "potion_rime_weak" }, { item: "potion_ox_weak" }, { item: "potion_winters_cloak_weak" },
      { item: "potion_wolf_ward_weak" }, { item: "potion_stone_ward_weak" }, { item: "potion_quickening_weak" }, { item: "potion_waking_weak" },
      { item: "potion_ox_regular", opinion: 20 }, { item: "potion_winters_cloak_regular", opinion: 20 }, { item: "potion_giant_ward_regular", opinion: 30 },
      { item: "recipe_potion_embers" }, { item: "recipe_potion_winters_cloak" }, { item: "recipe_potion_rime", opinion: 10 },
      { item: "recipe_potion_ox", opinion: 20 }, { item: "recipe_potion_wolf_ward", opinion: 10 }, { item: "recipe_potion_frostwise", opinion: 25 },
      // Full-strength and strong recipes, one each (potions.ts WRITTEN_RECIPES), the best for friends.
      { item: "recipe_potion_embers_regular" }, { item: "recipe_potion_winters_cloak_regular" }, { item: "recipe_potion_rime_regular" },
      { item: "recipe_potion_hoarfrost_regular", opinion: 10 }, { item: "recipe_potion_ox_regular", opinion: 10 }, { item: "recipe_potion_wolf_ward_regular", opinion: 10 },
      { item: "recipe_potion_anvil_regular", opinion: 15 }, { item: "recipe_potion_mail_skin_regular", opinion: 15 }, { item: "recipe_potion_turned_point_regular", opinion: 15 },
      { item: "recipe_potion_keen_edges_regular", opinion: 15 }, { item: "recipe_potion_stormward_regular", opinion: 15 }, { item: "recipe_potion_thunder_regular", opinion: 20 },
      { item: "recipe_potion_ox_regular_2", opinion: 20 }, { item: "recipe_potion_ox_strong", opinion: 25 }, { item: "recipe_potion_embers_strong", opinion: 30 },
      { item: "recipe_potion_white_wolf_strong", opinion: 30 }, { item: "recipe_potion_rimewright_strong", opinion: 35 }, { item: "recipe_potion_storm_rider_strong", opinion: 35 },
      { item: "recipe_potion_giant_ward_regular", opinion: 15 }, { item: "recipe_iceland_moss_jelly", opinion: 10 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "scroll_soothe_wounds" }, { item: "scroll_cleanse" }, { item: "scroll_blessing_of_vigour", opinion: 10 },
      { item: "scroll_purity", opinion: 20 }, { item: "ring_of_the_adder", opinion: 15 }],
    buys: [...buys(Object.keys(FORAGE_ITEMS)), ...buys(["adder_venom_sac", "wisp_light", "mire_toad_skin", "bat_wing", "leech_jaws", "centipede_venom", "slime_jelly", "glowing_spores", "crayfish_claw", "lurkers_eye", "kraken_ink", "scorpion_venom", "brood_mothers_eye"]), ...buys(DRAUGHTS)],
  },
  gifts: { love: ["brood_mothers_eye"], like: ["@herbs", "@flowers"], dislike: ["@drink"], hint: "rare things for her craft; she doesn't drink." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I'll not sell to you." },
      first: { say: "Gisela, apothecary. My father Oswin taught me; he's in the back, mostly asleep. Potions, cures, recipes. What do you need?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      ...lessons("lessons", "Father taught me, and I'd be glad to pass it on. But you must have brewed a little already: I won't have anyone scalded in here.", [
        { skill: "brewing", to: 9, from: 4, ask: "Teach me", price: 65, done: "Gently. Strain it twice, and what's left in the cloth will often do for another. Father says waste is the only poison we don't sell." },
      ]),
      hub: {
        say: [{ if: { at: "home" }, text: "At home. Is someone hurt? I keep a few things here." }, "What do you need?"],
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "Would you teach me to brew?", if: { skillUnder: ["brewing", 9] }, goto: "lessons" },
          { text: "Is your father well?", if: { noQuest: "brood_mothers_eye" }, goto: "eye" },
          { text: "I've brought a brood mother's eye.", if: { quest: ["brood_mothers_eye", "bring"], has: "brood_mothers_eye" }, goto: "eye_done" },
          { text: "Farewell." },
        ],
      },
      eye: {
        say: "His eyes are going. He can't read his own recipes. There's an old cure, in his own hand: a brood mother's eye, ground fine in wine. A brood mother keeps a den of spiders deep in the Eastwold, east of the Hill Road. I'd not ask anyone to go there. But if you go, and you live, bring me an eye.",
        options: [{ text: "I'll bring you one.", do: { quest: ["brood_mothers_eye", "bring"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      eye_done: {
        say: "You... you went in there. Father! Here: four healing potions, two strong ones, and the recipe for the ox-potion. And whatever else you want from this shop, at cost, for as long as I have it.",
        do: { take: "brood_mothers_eye", quest: ["brood_mothers_eye", "done"], give: ["healing_potion", 4], recipe: "potion_ox", coins: 100, opinion: 40, xp: 90 },
        options: [{ text: "I hope it works.", goto: "hub" }],
      },
    },
  },
};
