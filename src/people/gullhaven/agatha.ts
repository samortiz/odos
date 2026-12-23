// Mother Agatha, the herbwife (int_gull_agatha): buys herbs and what the shore gives (samphire,
// sea kale, thrift), sells cures, and knows the old lore. An old friend, and older rival, of
// Ebba in Ashford.

import type { PersonDef } from "../../talk";
import { FORAGE_ITEMS } from "../../data/forage";
import { buys, DRAUGHTS } from "../trade";
import { ASKS } from "../../data/market";

export const agatha: PersonDef = {
  name: "Agatha",
  title: "herbwife",
  ties: [{ who: "ebba", is: "old friend and rival (the wise woman, in Ashford)" }, { who: "thora", is: "friend" }, { who: "elfric", is: "sells him sea herbs" }],
  looks: { kind: "market_woman", variant: "tawny_woad" },
  day: [
    { from: 6, at: "gullhaven/cliffs", doing: "gathering", wander: 5, acts: ["work"] },
    { from: 10, at: "int_gull_agatha/hearth", doing: "home", sit: true, acts: ["work"] },
    { from: 12, at: "int_gull_agatha/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_gull_agatha/hearth", doing: "home", sit: true, acts: ["work", "talk"] },
    { from: 20, at: "int_gull_agatha/agatha_bed", sleep: true },
  ],
  asleep: ["...samphire at the turn of the tide... never after..."],
  shop: {
    name: "Mother Agatha's",
    kinds: ["herbs", "healer", "recipes"],
    say: ["Salves and simples, and my brews written out for those who'd make their own. And I'll buy what you've picked, if you've picked it right."],
    markup: ASKS.door,
    sells: [{ item: "antidote" }, { item: "linen_bandage" }, { item: "healing_potion", opinion: 15 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "scroll_cleanse" }, { item: "scroll_soothe_wounds" }, { item: "scroll_healing_circle", opinion: 15 },
      { item: "amber_amulet", opinion: 25 },
      // Her own brewing, written out (potions.ts WRITTEN_RECIPES), the best for friends.
      { item: "recipe_potion_briar_regular" }, { item: "recipe_potion_beast_ward_regular" }, { item: "recipe_potion_vermin_ward_regular" },
      { item: "recipe_potion_spider_ward_regular", opinion: 10 }, { item: "recipe_potion_leech_regular", opinion: 10 }, { item: "recipe_potion_hawk_regular", opinion: 10 },
      { item: "recipe_potion_wasp_regular", opinion: 15 }, { item: "recipe_potion_hedgehog_strong", opinion: 25 }, { item: "recipe_potion_huntsman_strong", opinion: 30 }],
    buys: [...buys(Object.keys(FORAGE_ITEMS)), ...buys(["adder_venom_sac", "mire_toad_skin", "bat_wing", "spider_silk", "leech_jaws", "centipede_venom", "slime_jelly", "glowing_spores", "crayfish_claw", "lurkers_eye", "kraken_ink"]), ...buys(DRAUGHTS)],
  },
  gifts: { love: ["green_pottage", "@herbs"], like: ["@flowers", "@berries"], dislike: ["@drink"], hint: "anything that grows, and a plain green pottage. She doesn't drink." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      shore_food: {
        say: [{ if: { opinion: 25 }, text: "Shore broth: shellfish and sea greens boiled in seawater, for the men to come home to. And for the men who don't feel like coming home, candied eryngo, sea holly root in syrup. It puts heart in a man. Don't tell Ebba; she'll say it's her recipe." }, "Shore broth: winkles or mussels or clams, and sea greens, boiled in seawater. Something hot for the men to come home to."],
        options: [{ text: "The broth.", if: { opinion: 10, recipe: ["shore_broth", false] }, do: { recipe: "shore_broth" }, goto: "shore_taught" }, { text: "The eryngo.", if: { opinion: 25, recipe: ["candied_eryngo", false] }, do: { recipe: "candied_eryngo" }, goto: "shore_taught" }, ...[{ text: "Something else.", goto: "hub" }, { text: "Farewell." }]],
      },
      shore_taught: { say: "There. The sea gives, if you know where to look.", options: [{ text: "Something else.", goto: "hub" }] },
      cold: { say: "My door's shut to you." },
      first: {
        say: "Come in, if you're coming. Agatha; they call me Mother, though I've no children but the whole village. Herbs, salves, the old lore. What ails you?",
        options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you, Mother.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "gathering" }, text: "Mind your feet, that's thrift. What is it?" }, "What ails you?"],
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "Do you know the old lore?", if: { opinion: 10 }, goto: "lore" },
          { text: "Do you know the old lore?", if: { below: 10 }, goto: "lore_ask" },
          { text: "Do you know Ebba, in Ashford?", goto: "ebba" },
          { text: "What do the sailors' wives cook?", if: { opinion: 10 }, goto: "shore_food" },
          { text: "Farewell." },
        ],
      },
      lore_ask: { say: "The lore's for friends. Sit with me a while first.", options: [{ text: "Something else.", goto: "hub" }] },
      lore: {
        say: "A little. To steady the mind in a storm, the sailors' wives say, you want blossoms: two of them, or one with something from by water. And what grows by water cools: white things for a fever, leaves for a burn. Ebba will tell you different. Ebba is wrong.",
        do: { lore: ["blossoms_mind", "water_cools"] },
        options: [{ text: "Something else.", goto: "hub" }],
      },
      ebba: { say: "Ebba! We learned together from old Mother Gode, sixty years ago, and we've disagreed about everything since. She'll tell you nettle for a fever. It's willow. Give her my love, and tell her it's willow.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
