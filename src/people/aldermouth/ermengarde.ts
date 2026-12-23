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
      // Full-strength and strong recipes, one each (potions.ts WRITTEN_RECIPES), the best for friends.
      { item: "recipe_potion_cooling_regular" }, { item: "recipe_potion_loosing_regular", opinion: 10 }, { item: "recipe_potion_healers_hand_regular", opinion: 15 },
      { item: "recipe_potion_soldier_strong", opinion: 25 }, { item: "recipe_potion_cleansing_strong", opinion: 30 },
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
      hub: {
        say: "Where does it hurt?",
        options: [
          { text: "Show me your cures. (Trade)", shop: true }, { text: "Anything for the mountains?", goto: "advice" },
          { text: "Tostig says you sewed up two men from Cold Tarn.", if: { quest: ["cold_tarn", "kill"] }, goto: "kraken" },
          { text: "Do you need anything?", if: { noQuest: "surgeons_dwale" }, goto: "dwale" },
          { text: "I've brought dwale berries.", if: { quest: ["surgeons_dwale", "bring"], has: ["dwale_berries", 4] }, goto: "dwale_done" },
          { text: "Do you need more dwale?", if: { quest: ["surgeons_dwale", "done"], noQuest: "dwale_root" }, goto: "root" }, { text: "I've brought dwale root.", if: { quest: ["dwale_root", "bring"], has: ["dwale_root", 2] }, goto: "root_done" }, { text: "Farewell." },
        ],
      },
      dwale: {
        say: "Dwale berries. Deadly nightshade. I make the sleeping draught from them, the one I give before I cut, and I've a watchman with an arrowhead in his thigh who'd rather be asleep for it. It grows in the Eastwold, beyond Rushmere Fen, and on the fen's east side, nowhere nearer. You'll want to know the plant: half the folk who pick it by mistake are mine afterwards. Four berries. And don't eat them.",
        options: [
          { text: "I'll bring you four.", if: { skill: ["foraging", 5] }, do: { quest: ["surgeons_dwale", "bring"] }, goto: "hub" },
          { text: "I'll bring you four.", if: { skillUnder: ["foraging", 5] }, goto: "dwale_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      dwale_later: { say: "Not you. Not yet. You'd come back with the wrong plant, and then you'd be on my table. Learn your herbs, and ask me again.", options: [{ text: "Something else.", goto: "hub" }] },
      dwale_done: {
        say: "Good, black and glossy. The watchman thanks you, or he will when he wakes. Forty copper. And sit: I'll show you how I soothe a burn, the strong way, since you've a feel for plants.",
        do: { take: ["dwale_berries", 4], quest: ["surgeons_dwale", "done"], coins: 40, recipe: "potion_soothing_regular", opinion: 20, xp: 35 },
        options: [{ text: "Thank you.", goto: "hub" }],
      },
      advice: { say: "An antidote for every scorpion, and two for the wyvern. Bandages: more than you think. And if the troll gets hold of you, don't try to pull free; it's what it wants. Don't waste arrows on it either: I took a dozen out of a watchman's troll-hide jerkin once, and not one had gone through.", do: { foe: { troll: ["pierce"] } }, options: [{ text: "Is there worse than a troll?", goto: "ettin" }, { text: "Something else.", goto: "hub" }] },
      ettin: { say: "An ettin. Two heads and one bad temper. I set a shepherd's ribs once that one had broken with a rock, from so far off he took it for a landslide. You can't creep past it, for one head's always awake, and you can't stroll away from it either: it runs. So you run faster. Leave your cudgel at home; that hide takes a thump like a feather bed.", do: { foe: { ettin: ["crush"] } }, options: [{ text: "Something else.", goto: "hub" }] },
      kraken: {
        say: "I did. Rings all round their ribs, like a cooper's work. One had a gutting knife in his hand and cut the arm off him. The other had drunk a Potion of Loosing for a stiff back, of all things, and it couldn't keep hold of him. So: a blade, a real edge, not a club; you might as well beat a bolster. Or the potion. Drink it when you're caught, or drink it on the shore and don't be caught at all. I've the recipe, for people I like. It's the biting that kills, and it only bites what it's holding.",
        do: { foe: { kraken: ["crush"] } },
        options: [{ text: "Does anything hurt it?", goto: "kraken_hurt" }, { text: "Something else.", goto: "hub" }],
      },
      kraken_hurt: { say: "Arrows do, while its head's up. And one of them swore there was a storm that night, and lightning struck the tarn, and the whole water heaved and screamed. He'd a fever by then. But I'd remember it, if I'd a wand of that sort.", do: { foe: { kraken: ["shock"] } }, options: [{ text: "Something else.", goto: "hub" }] },
      root: { say: "Not berries this time. The root. There's a quarryman with a leg that must come off, and the berries won't hold him under long enough. The root's twice the strength and half again the danger. Dug whole, from the same plants in the Eastwold and the fen. That's a forager's work, and a good one's. Two roots.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 10] }, do: { quest: ["dwale_root", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 10] }, goto: "root_later" }, { text: "Not now.", goto: "hub" }] },
      root_later: { say: "The root's another thing from the berries. You'd break it and poison your hands. When you're a much better forager.", options: [{ text: "Something else.", goto: "hub" }] },
      root_done: { say: "Whole, both of them. He'll sleep through it, God willing. Eighty copper, and two of my strong draughts. You may need them, the places you go.", do: { take: ["dwale_root", 2], quest: ["dwale_root", "done"], coins: 80, give: ["strong_healing_potion", 2], opinion: 20, xp: 40 }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
