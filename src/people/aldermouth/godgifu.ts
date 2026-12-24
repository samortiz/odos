// Godgifu, herbalist on Back Lane (int_ald_herbalist): granddaughter of Mother Gode, who taught Ebba
// of Ashford and Agatha of Gullhaven. Buys herbs and foraged goods, sells cures, and knows the
// her grandmother's brewing hints (lore). Wants scorpion venom (quest "scorpion_venom").

import type { PersonDef } from "../../talk";
import { FORAGE_ITEMS } from "../../data/forage";
import { buys, lessons } from "../trade";
import { ASKS } from "../../data/market";

export const godgifu: PersonDef = {
  name: "Godgifu",
  title: "herbalist",
  fights: { arm: "magic" },
  ties: [{ who: "ebba", is: "her grandmother's pupil (in Ashford)" }, { who: "agatha", is: "her grandmother's pupil (in Gullhaven)" }, { who: "aelred", is: "sells him herbs" }],
  looks: { kind: "village_elder", variant: "tawny_grey" },
  day: [
    { from: 6, at: "aldermouth/wash", doing: "gathering", wander: 4, acts: ["work"] },
    { from: 9, at: "int_ald_herbalist/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_herbalist/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_herbalist/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 19, at: "int_ald_herbalist/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_herbalist/godgifu_bed", sleep: true },
  ],
  asleep: ["...Grandmother, which is the root..."],
  shop: {
    name: "Godgifu's", kinds: ["herbs", "recipes"],
    say: ["Gathered by the moon, dried on the beams. I'll buy what you forage, if you've picked it properly."],
    markup: ASKS.city,
    sells: [{ item: "antidote" }, { item: "healing_potion" }, { item: "linen_bandage" },
      // Her grandmother's brews, written out (potions.ts WRITTEN_RECIPES), the best for friends.
      { item: "recipe_potion_goblin_ward_regular" }, { item: "recipe_potion_road_warden_strong", opinion: 25 }, { item: "recipe_potion_fen_walker_strong", opinion: 30 }],
    buys: [...buys(Object.keys(FORAGE_ITEMS)), ...buys(["adder_venom_sac", "mire_toad_skin", "scorpion_venom", "wisp_light", "leech_jaws", "centipede_venom", "slime_jelly", "glowing_spores", "crayfish_claw", "lurkers_eye", "kraken_ink"])],
  },
  gifts: { love: ["mushroom_fry", "scorpion_venom", "@mushrooms"], like: ["@herbs", "@flowers"], dislike: ["@drink"], hint: "rare mushrooms, or venom. A mushroom fry." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Gather? My grandmother taught Ebba and Agatha. I'll teach you as she taught them, if you know a nettle from a dock already.", [
        { skill: "foraging", to: 12, from: 4, ask: "Teach me", price: 60, if: { opinion: 10 }, done: "Take the part, leave the plant. Pick in the hour it's strongest, dry what you can't use. And never take the last of anything: it won't be there next year." },
      ]),
      kitchen: {
        say: [{ if: { opinion: 30 }, text: "Grandmother said a good kitchen is half a physic garden. Elderberry rob for the winter coughs. And salep, when I can get orchid root: ground and whisked hot with something sweet. It clears the head for study like nothing else." }, "Grandmother said a good kitchen is half a physic garden. Elderberry rob for the winter coughs: elderberries boiled down with something sweet."],
        options: [{ text: "The rob.", if: { opinion: 10, recipe: ["elderberry_rob", false] }, do: { recipe: "elderberry_rob" }, goto: "kitchen_taught" }, { text: "The salep.", if: { opinion: 30, recipe: ["salep", false] }, do: { recipe: "salep" }, goto: "kitchen_taught" }, ...[{ text: "Something else.", goto: "hub" }, { text: "Farewell." }]],
      },
      kitchen_taught: { say: "Write it down. Grandmother's book is the only reason I remember any of it.", options: [{ text: "Something else.", goto: "hub" }] },
      cold: { say: "My grandmother would have cursed you. I just won't serve you." },
      first: { say: "Godgifu. My grandmother was Mother Gode, who taught half the wise-women of the island: Ebba of Ashford, Agatha of Gullhaven. I keep her shop, and her books.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: "What do you need?",
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "Is there anything you need?", if: { noQuest: "scorpion_venom" }, goto: "venom" },
          { text: "I've brought scorpion venom.", if: { quest: ["scorpion_venom", "bring"], questReady: "scorpion_venom" }, goto: "venom_done" },
          { text: "About the venom...", if: { quest: ["scorpion_venom", "bring"] }, goto: "venom_remind" },
          { text: "What would your grandmother say?", if: { opinion: 20 }, goto: "lore_ask" },
          { text: "Do you make anything to eat, or only cures?", if: { opinion: 10 }, goto: "kitchen" },
          { text: "Would you teach me to gather?", if: { at: ["gathering", "shop"] }, goto: "lessons" }, { text: "Farewell." },
        ],
      },
      venom: {
        say: [
          { if: { level: 5 }, text: "Giant scorpion venom: three sacs. It's the heart of Grandmother's strongest antidote. They come out on the scree by night, on the Greyfells and the Greyspine. Mind the sting; it's what you're after, and what's after you." },
          "Something you're not ready to fetch. Come back when the hills have hardened you.",
        ],
        options: [{ text: "I'll bring them.", if: { level: 5 }, do: { quest: ["scorpion_venom", "bring"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      venom_remind: { say: "Three sacs of giant scorpion venom, from the scree of the Greyfells or the Greyspine, by night. Swords skid off their shells, and arrows worse. Grandmother says the cold gets into the joints of them, though: they go stiff as old men in a frost.", do: { foe: { giant_scorpion: ["cut", "pierce", "frost"] } }, options: [{ text: "Something else.", goto: "hub" }] },
      venom_done: {
        say: "Three! Grandmother would have kissed you. Here: four antidotes from the first brewing, and coin, and her elm gruel, for after the antidote: slippery elm bark in something sweet. And something more of hers.",
        do: { quest: ["scorpion_venom", "done"], take: ["scorpion_venom", 3], give: ["antidote", 4], coins: 120, opinion: 20, xp: 120, recipe: "elm_gruel" },
        options: [{ text: "Something of hers?", goto: "lore_ask" }],
      },
      lore_ask: {
        say: [{ if: { opinion: 20 }, text: "Grandmother wrote it on the first page: red things lean to fire, with a sap or a berry. And orange things kindle: a fire-caller wants them, with a fungus or a flower. Every wise-woman she taught knew that." }, "Not yet; we're not such friends."],
        options: [{ text: "Thank you.", if: { opinion: 20 }, goto: "lore" }, { text: "Something else.", goto: "hub" }],
      },
      lore: { say: "Write it down, before you forget.", do: { lore: ["red_fire", "orange_kindles"] }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
