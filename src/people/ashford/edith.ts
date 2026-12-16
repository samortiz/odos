// Edith, Leofric's wife, who keeps the cooking fire at the Ford House (int_ash_inn) and does the
// town's marketing of a morning. Sells written recipes (her mother's receipts, copied out) for
// the dishes she cooks: the town's recipe-seller. Was a cook in a Gullhaven house as a girl.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const edith: PersonDef = {
  name: "Edith",
  title: "cook at the Ford House",
  ties: [{ who: "leofric", is: "husband" }, { who: "wenna", is: "daughter" }, { who: "mildred", is: "friend (they trade bread for pies)" },
    { who: "godfrey", is: "cooked for his father as a girl (the chandler, in Gullhaven)" }],
  looks: { kind: "market_woman", variant: "russet_sky" },
  day: [
    { from: 6, at: "int_ash_inn/kitchen", wander: 1, acts: ["work"] },
    { from: 9, at: "ashford/market", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ash_inn/kitchen", wander: 1, acts: ["work", "talk"] },
    { from: 22, at: "int_ash_inn_chambers/edith_bed", sleep: true },
  ],
  asleep: ["...more salt... no, less..."],
  shop: {
    name: "Edith's Receipts",
    kinds: ["recipes"],
    say: ["My mother's receipts, copied out fair. Cook them right and you'll eat like a lord on the road."],
    sells: [
      { item: "recipe_loaf_of_bread" }, { item: "recipe_sweet_porridge" }, { item: "recipe_green_pottage" }, { item: "recipe_hunters_stew" },
      { item: "recipe_fishermans_stew" }, { item: "recipe_herb_roast_meat", opinion: 15 }, { item: "recipe_loaded_trencher", opinion: 25 },
      { item: "recipe_fowl_broth" }, { item: "recipe_trout_with_hazelnuts" }, { item: "recipe_acorn_fed_pork", opinion: 10 },
      { item: "recipe_jugged_hare", opinion: 20 },
    ],
  },
  gifts: {
    love: ["salmon", "venison"],
    like: ["@herbs", "@meat", "@fish"],
    dislike: ["@weapons"],
    refuse: ["goblin_ear"],
    say: { love: "{item}! Oh, I know just what to do with that.", refuse: "Take that filth out of my kitchen!" },
    hint: "good things for the pot: venison, a salmon, herbs from the hedges.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I've nothing to say to you. Mind the pot." },
      first: {
        say: [
          { if: { at: "market" }, text: "Out of my way, love, the good onions go early. Edith; I cook at the Ford House. Come and eat, if you've coin." },
          "Mind the pot, it spits. Edith. Leofric's wife, Wenna's mother, and the reason anyone comes back to the Ford House twice.",
        ],
        options: [{ text: "Do you teach cooking?", goto: "teach" }, { text: "Good to meet you, Edith.", do: { opinion: 3 }, goto: "hub" }],
      },
      ...lessons("lessons", [{ if: { skillUnder: ["cooking", 3] }, text: "You've hardly held a spoon, love. Cook a few pots of your own, spoil one or two, and then come and stand by me." }, "Standing over it yourself, with me at your elbow? That's another thing than reading. It's a morning's work, and you'll scrub the pots after."], [
        { skill: "cooking", to: 8, from: 3, ask: "Show me, then", price: 35, done: "You see? Brown it before you wet it. And keep a pinch of everything back for the next pot: that's how a poor house eats well." },
      ]),
      hub: {
        say: [
          { if: { at: "market" }, text: "Turnips like wood, these. What is it?" },
          { if: { opinion: 40 }, text: "Sit down, sit down. There's a bowl going spare, and it's got your name on it." },
          { if: { met: true }, text: "Back for more? What is it, love?" },
          "Yes, love?",
        ],
        options: [
          { text: "Do you teach cooking?", goto: "teach" },
          { text: "Show me your receipts. (Trade)", shop: true },
          { text: "Where did you learn to cook?", goto: "gullhaven" },
          { text: "What do you want from the hedges?", goto: "hedges" },
          { text: "Farewell." },
        ],
      },
      teach: {
        say: "Teach? I sell my mother's receipts, written out fair, and you can read them by your own fire. Porridge and pottage for a start, a good stew, a fish stew. The roast and the trencher I keep for friends.",
        options: [{ text: "Let me see them. (Trade)", shop: true }, { text: "I'd sooner you showed me.", if: { skillUnder: ["cooking", 8] }, goto: "lessons" }, { text: "Something else.", goto: "hub" }],
      },
      gullhaven: {
        say: "In Gullhaven, in a fish-merchant's kitchen, when I was Wenna's age. Every day fish, fish, fish. I swore I'd marry someone who kept sheep. I married Leofric, who keeps beer. Close enough.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      hedges: {
        say: "Herbs for the pot, always. Meat when there's meat: venison if you're a hunter, and I'll never say no to a salmon. Leofric buys it in at the bar.",
        do: { tastes: { love: ["salmon", "venison"], like: ["@herbs"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
