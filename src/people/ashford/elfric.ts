// Elfric, apothecary on Market Street (int_ash_apothecary): potions and cures, and he buys
// herbs and stranger things. Sells written recipes for potions. Lives alone among his jars.
// Wants wisp-light for his cordials (quest "wisp_light"). Learned his craft in Aldermouth,
// long ago, and won't say why he left.

import type { PersonDef } from "../../talk";
import { FORAGE_ITEMS } from "../../data/forage";
import { buys, DRAUGHTS, lessons } from "../trade";

export const elfric: PersonDef = {
  name: "Elfric",
  title: "apothecary",
  fights: { arm: "magic" },
  ties: [{ who: "ebba", is: "rival (she gives her cures away)" }, { who: "an apothecary in Aldermouth", is: "his old master" }, { who: "gilbert", is: "sells him simples" }],
  looks: { kind: "village_elder", variant: "green_grey" },
  day: [
    { from: 7, at: "int_ash_apothecary/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ash_apothecary/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_apothecary/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ash_apothecary/home", doing: "home", wander: 1 },
    { from: 22, at: "int_ash_apothecary_upper/elfric_bed", sleep: true },
  ],
  asleep: ["...two drams... never three..."],
  shop: {
    name: "Elfric's",
    kinds: ["potions", "herbs", "recipes"],
    say: [{ if: { opinion: 30 }, text: "For you, the good stock. Don't tell Ebba." }, "Potions, cures and recipes. Everything labelled. Nothing that'll kill you, if you read the labels."],
    sells: [
      { item: "healing_potion" }, { item: "strong_healing_potion", opinion: 20 }, { item: "antidote" }, { item: "linen_bandage" },
      { item: "potion_vigour_weak" }, { item: "potion_oak_skin_weak" }, { item: "potion_hare_weak" }, { item: "potion_clear_mind_weak" },
      { item: "potion_mending_weak" }, { item: "potion_stanching_weak" }, { item: "potion_soothing_weak" }, { item: "potion_mire_ward_weak" },
      { item: "potion_vigour_regular", opinion: 20 }, { item: "potion_oak_skin_regular", opinion: 20 }, { item: "potion_mending_regular", opinion: 20 },
      { item: "recipe_potion_vigour" }, { item: "recipe_potion_mending" }, { item: "recipe_potion_stanching" },
      { item: "recipe_potion_oak_skin", opinion: 10 }, { item: "recipe_potion_hare", opinion: 20 }, { item: "recipe_potion_mire_ward", opinion: 20 },
      // Full-strength and strong recipes, one each (potions.ts WRITTEN_RECIPES), the best for friends.
      { item: "recipe_potion_vigour_regular" }, { item: "recipe_potion_mending_regular" }, { item: "recipe_potion_stanching_regular" },
      { item: "recipe_potion_purging_regular" }, { item: "recipe_potion_quickening_regular", opinion: 10 }, { item: "recipe_potion_waking_regular", opinion: 10 },
      { item: "recipe_potion_oak_skin_regular", opinion: 10 }, { item: "recipe_potion_hare_regular", opinion: 15 }, { item: "recipe_potion_mire_ward_regular", opinion: 15 },
      { item: "recipe_potion_vigour_regular_2", opinion: 15 }, { item: "recipe_potion_vigour_strong", opinion: 20 }, { item: "recipe_potion_mending_strong", opinion: 25 },
      { item: "recipe_potion_oak_skin_strong", opinion: 30 },
    ],
    buys: [...buys(Object.keys(FORAGE_ITEMS)), ...buys(["adder_venom_sac", "wisp_light", "mire_toad_skin", "bat_wing", "leech_jaws", "centipede_venom", "slime_jelly", "glowing_spores", "crayfish_claw", "lurkers_eye", "kraken_ink", "troll_tooth", "scorpion_venom", "spider_silk"]), ...buys(DRAUGHTS)],
  },
  gifts: {
    love: ["wisp_light", "four_leaf_clover"],
    like: ["@herbs", "@mushrooms"],
    dislike: ["@drink"],
    say: { love: "{item}! Do you know what this is worth? Of course you do. Thank you.", dislike: "I don't drink. It spoils the hand." },
    hint: "rare things for his craft: wisp-light, a four-leaf clover. He doesn't drink.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "My potions are not for you. Go to Ebba, if she'll have you." },
      first: {
        say: "Don't touch the green jar. Elfric, apothecary. I make potions and cures, buy what grows in the hedges, and sell recipes to those who'd brew their own.",
        options: [{ text: "Show me your potions. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }],
      },
      ...lessons("lessons", "Teach you the bench? Hm. I had nine years of it under Aelred. I can give you an afternoon. Touch nothing until I say.", [
        { skill: "brewing", to: 6, ask: "An afternoon, then", price: 40, done: "Clean glass, a low fire, and write it down. That is nine years in an afternoon. The rest is not knocking it over." },
      ]),
      hub: {
        say: [{ if: { at: "home" }, text: "I'm at home. Is it urgent? It had better be urgent." }, { if: { opinion: 40 }, text: "Ah, my friend. What do you need?" }, "Yes?"],
        options: [
          { text: "Show me your potions. (Trade)", shop: true },
          { text: "Is there anything you need?", if: { noQuest: "wisp_light" }, goto: "wisp" },
          { text: "I've brought you wisp-light.", if: { quest: ["wisp_light", "bring"], has: ["wisp_light", 2] }, goto: "wisp_done" },
          { text: "What do you know of brewing?", goto: "brewing" },
          { text: "What do you think of old Ebba?", goto: "ebba" },
          { text: "Farewell." },
        ],
      },
      wisp: {
        say: "There is. Wisp-light: what's left when a will-o'-the-wisp is put out, a cold mote that won't die. It goes in my best cordial. They drift over the Sallows south of here by night, and over Pine Marsh. Bring me two and I'll pay you in potions, and teach you something worth more than coin.",
        options: [{ text: "I'll find you some.", do: { quest: ["wisp_light", "bring"] }, goto: "wisp_accept" }, { text: "Not now.", goto: "hub" }],
      },
      wisp_accept: {
        say: "By night, mind: they're not there by day. And they bite with cold, so take a warming potion if you have one.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      wisp_done: {
        say: "Two! Still cold. Here: three healing potions, and the recipe for a potion of vigour, which I don't give away. Read it by your own fire.",
        do: { take: ["wisp_light", 2], quest: ["wisp_light", "done"], give: ["healing_potion", 3], recipe: "potion_vigour", opinion: 15, xp: 40 },
        options: [{ text: "Thank you, Elfric.", goto: "hub" }],
      },
      brewing: {
        say: "Everything that grows has its uses: its colour, its sort, where it grows, when it's picked. A brewer learns which go together, and puts the right two or three or four in the pot. The scarcer the things in it, the stronger it comes out. My recipes give you a mix that works. The rest you learn by trying, and some of the trying hurts.",
        do: { lore: "scarce_stronger" },
        options: [{ text: "Would you teach me to brew?", if: { skillUnder: ["brewing", 6] }, goto: "lessons" }, { text: "Something else.", goto: "hub" }],
      },
      ebba: {
        say: "Ebba gives her cures away for a pot of honey, and half of them are moonshine. The other half work, which is the irritating thing. Don't tell her I said so.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
