// Aediva, Wigmund's wife, cook of the Holly Bush (int_holly_bush): road food, and a couple of her
// receipts for sale. She is up before Wigmund goes to bed, and minds the house while he sleeps the
// morning: food for the road, an ale, the spare bed.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";
import { nightNodes, nightOptions, type NightTerms } from "../inn";
import { INN, LARDER } from "./wigmund";

/** While Wigmund sleeps (inn.ts). */
const NIGHT: NightTerms = {
  at: "kitchen", ale: INN.ale, bed: INN.bed,
  say: {
    ale: ["Holly Bush ale. Wigmund brews it, I keep him from drinking it."],
    bed: [{ if: { opinion: 40 }, text: "The bed by the window, and no charge to you. Wigmund would say so too." }, "The spare by the window, upstairs. You pay the once, and it's yours whenever the road brings you by."],
    let: ["Up the stair in the corner, by the window. Don't wake Wigmund, if it's morning; he's been up all night."],
    abed: ["By the window, up the stair. Yours, paid for."],
  },
};

export const aediva: PersonDef = {
  name: "Aediva",
  title: "cook at the Holly Bush",
  ties: [{ who: "wigmund", is: "husband" }, { who: "tibbe", is: "son" }, { who: "elfleda", is: "trades receipts with her (in Hillcrest)" }],
  looks: { kind: "market_woman", variant: "sable_madder" },
  day: [{ from: 4, at: "int_holly_bush/kitchen", wander: 1, acts: ["work", "talk"] }, { from: 22, at: "int_holly_bush_chambers/aediva_bed", sleep: true }],
  lets: "int_holly_bush_chambers/spare_bed",
  asleep: ["...the pie's burning... no it isn't..."],
  shop: { name: "Aediva's Kitchen", kinds: ["recipes", "inn"], say: ["Road food: what keeps, and what fills. The food, or how it's done."], sells: [...LARDER, { item: "recipe_hunters_stew" }, { item: "recipe_green_pottage" }, { item: "recipe_loaf_of_bread" }, { item: "recipe_loaded_trencher" }, { item: "recipe_venison_pasty" }, { item: "recipe_boar_with_crab_apples", opinion: 15 }] },
  gifts: { love: ["jointed_hare"], like: ["@meat", "@herbs"], dislike: ["@trophies"], hint: "a hare for the pie." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Aediva. I cook. If you like the pie, I'll sell you how it's done.", options: [{ text: "Show me your receipts. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      ...nightNodes(NIGHT),
      ...lessons("lessons", [{ if: { skillUnder: ["cooking", 2] }, text: "Make yourself a supper or two first. I can mend a bad cook, but not one who's never lit the fire." }, "I could use the hands. You chop, I'll talk, and by the time the pie's in you'll know more than you did."], [
        { skill: "cooking", to: 6, from: 2, ask: "Teach me", price: 25, done: "Road cooking, that is. It has to keep, and it has to fill, and nothing's thrown out: the bones go back in the pot and the crusts go in after." },
      ]),
      hub: { say: [{ if: { hour: [5, 12] }, text: "Wigmund's abed; he has the nights. Hungry?" }, "Hungry?"], options: [...nightOptions(NIGHT), { text: "Show me your food and your receipts. (Trade)", shop: true }, { text: "Would you teach me to cook?", if: { skillUnder: ["cooking", 6] }, goto: "lessons" }, { text: "Farewell." }] },
    },
  },
};
