// Master Aelred, apothecary on the High Street (int_ald_apothecary): taught Elfric of Ashford and
// Oswin of Hillcrest, fifty years ago. Potions of many kinds, cures, and written potion recipes;
// buys herbs. His assistant Rohese. Wants to see a snow gentian again (the quest "snow_gentian").

import type { PersonDef } from "../../talk";
import { FORAGE_ITEMS } from "../../data/forage";
import { buys, DRAUGHTS, lessons } from "../trade";
import { ASKS } from "../../data/market";

export const aelred: PersonDef = {
  name: "Aelred",
  title: "master apothecary",
  fights: { arm: "magic" },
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
    say: ["Everything that can be bottled. And the recipes, for those who'd brew."],
    markup: ASKS.city,
    sells: [{ item: "healing_potion" }, { item: "strong_healing_potion" }, { item: "great_healing_potion", opinion: 20 }, { item: "antidote" },
      { item: "potion_embers_regular" }, { item: "potion_rime_regular" }, { item: "potion_vigour_regular" }, { item: "potion_clear_mind_regular" },
      { item: "potion_ox_regular" }, { item: "potion_hare_regular" }, { item: "potion_oak_skin_regular" }, { item: "potion_spellward_regular" },
      { item: "potion_hearth_ward_regular" }, { item: "potion_deep_well_regular" }, { item: "potion_purging_regular" }, { item: "potion_cleansing_regular", opinion: 10 },
      { item: "potion_oak_skin_strong", opinion: 25 }, { item: "potion_vigour_strong", opinion: 25 }, { item: "potion_wizard_regular", opinion: 20 },
      { item: "potion_salamander_regular", opinion: 30 }, { item: "potion_archmage_weak", opinion: 40 },
      { item: "recipe_potion_clear_mind" }, { item: "recipe_potion_deep_well" }, { item: "recipe_potion_spellward", opinion: 10 },
      { item: "recipe_potion_embers", opinion: 15 }, { item: "recipe_potion_rime", opinion: 15 }, { item: "recipe_potion_wide_mind", opinion: 20 },
      { item: "recipe_potion_starlight", opinion: 20 }, { item: "recipe_potion_wizard", opinion: 30 }, { item: "recipe_potion_salamander", opinion: 35 },
      // Full-strength and strong recipes, one each (potions.ts WRITTEN_RECIPES), the best for friends.
      { item: "recipe_potion_clear_mind_regular" }, { item: "recipe_potion_deep_well_regular" }, { item: "recipe_potion_wide_mind_regular", opinion: 10 },
      { item: "recipe_potion_starlight_regular", opinion: 10 }, { item: "recipe_potion_kindler_regular", opinion: 15 }, { item: "recipe_potion_wildfire_regular", opinion: 15 },
      { item: "recipe_potion_thunderclap_regular", opinion: 15 }, { item: "recipe_potion_calling_regular", opinion: 15 }, { item: "recipe_potion_wild_tongue_regular", opinion: 20 },
      { item: "recipe_potion_embers_regular_2", opinion: 20 }, { item: "recipe_potion_cleansing_regular", opinion: 20 }, { item: "recipe_potion_wide_mind_strong", opinion: 25 },
      { item: "recipe_potion_wizard_strong", opinion: 30 }, { item: "recipe_potion_sun_wine_strong", opinion: 30 }, { item: "recipe_potion_pyromancer_strong", opinion: 35 },
      { item: "recipe_potion_tempest_strong", opinion: 35 }, { item: "recipe_potion_wildfire_regular_2", opinion: 20 }, { item: "recipe_potion_pyromancer_strong_2", opinion: 40 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "ring_of_the_adder", opinion: 10 }, { item: "amber_amulet", opinion: 25 }],
    buys: [...buys(Object.keys(FORAGE_ITEMS)), ...buys(["adder_venom_sac", "wisp_light", "mire_toad_skin", "scorpion_venom", "leech_jaws", "centipede_venom", "slime_jelly", "glowing_spores", "crayfish_claw", "lurkers_eye", "kraken_ink", "brood_mothers_eye", "troll_tooth", "wyvern_venom", "dragons_heart"]), ...buys(DRAUGHTS)],
  },
  gifts: { love: ["mushroom_fry", "dragons_heart", "wyvern_venom"], like: ["@herbs", "@mushrooms"], dislike: ["@drink"], hint: "rare things for the craft, and a mushroom fry." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "My shop is closed to you." },
      first: { say: "Aelred, apothecary. Fifty years at this counter. Elfric of Ashford and Oswin of Hillcrest learned here; one was clever and one was careful, and neither listened.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      ...lessons("lessons", "Another pupil. I'm old, so I'll take one who can brew already and needs only to brew well. You'll listen, which will make you the first.", [
        { skill: "brewing", to: 15, from: 8, ask: "I'm listening", price: 150, done: "There. You stopped when it was finished, and not when you were bored. That is the whole of the art, and it took Elfric nine years not to learn it." },
      ]),
      hub: { say: "What do you need?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "How are Elfric and Oswin?", goto: "pupils" }, { text: "Would you teach me to brew?", if: { skillUnder: ["brewing", 15] }, goto: "lessons" }, { text: "Is there anything you've never had?", if: { noQuest: "snow_gentian" }, goto: "gentian" }, { text: "I've brought snow gentians.", if: { quest: ["snow_gentian", "bring"], has: ["snow_gentian", 2] }, goto: "gentian_done" }, { text: "Farewell." }] },
      gentian: {
        say: [
          { if: { level: 7 }, text: "Had, and lost. Snow gentian. A woman from under the Greyfells used to bring me one, some years. It grows in the heart of the Crowns, in a stony basin you'd never know was there; she went in by a gap on the shore, she said, where the mountains meet the sea, at their north-west end. A handful in all of it, and it's the bluest thing God made. I'm old. I'd like to see one again; two, and I could brew with the other." },
          "Snow gentian. Had it once, and lost it. It grows among peaks where giants walk, and I've sent nobody there yet that I'd have to write to the mother of. Ask me again when the mountains have had a try at you and failed.",
        ],
        options: [
          { text: "I'll find you two.", if: { level: 7, skill: ["foraging", 12] }, do: { quest: ["snow_gentian", "bring"] }, goto: "hub" },
          { text: "I'll find you two.", if: { level: 7, skillUnder: ["foraging", 12] }, goto: "gentian_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      gentian_later: { say: "You'd tread on it. I don't say so to be unkind; I trod on one myself, at your age. Come back when you're a master of the hedges, and I'll try to be here.", options: [{ text: "Something else.", goto: "hub" }] },
      gentian_done: {
        say: "Oh. ...Oh, there it is. I'd begun to think I'd made up the colour. That one goes in a glass, where I can see it. This one goes in the pot: and here is how, written out. I never gave it to Elfric. He'd have been heavy with it.",
        do: { take: ["snow_gentian", 2], quest: ["snow_gentian", "done"], give: ["recipe_potion_rimewright_strong_2", 1], coins: 60, opinion: 25, xp: 80 },
        options: [{ text: "Something else.", goto: "hub" }],
      },
      pupils: { say: [{ if: { quest: ["brood_mothers_eye", "done"] }, text: "Oswin can see again? A brood mother's eye! It's in my own recipes, and I never believed it. Remarkable." }, "Elfric still too heavy with the poppy, I expect. Oswin going blind, I hear. Tell them both their old master is still alive, out of spite."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
