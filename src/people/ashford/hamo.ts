// Hamo, the butcher on Market Street (int_ash_butcher): sells meat, and buys it, and hides, from
// hunters. Married to Cecily, with a boy, Piers. Patient creditor of Ralf the journeyman.

import type { PersonDef } from "../../talk";
import { buys, lessons } from "../trade";

const MEAT = ["jointed_hare", "dressed_fowl", "pheasant", "venison", "mutton", "pork", "beef", "goat_meat", "boar_meat", "bear_meat", "toad_legs", "beaver_tail"];
const HIDES = ["hare_pelt", "fox_pelt", "deer_hide", "stag_hide", "sheepskin", "cowhide", "pigskin", "goatskin", "badger_pelt", "otter_pelt", "beaver_pelt",
  "wolf_pelt", "boar_hide", "bear_pelt", "cougar_pelt"];
const graded = (ids: string[]) => ids.flatMap((id) => [id, `prime_${id}`]);

export const hamo: PersonDef = {
  name: "Hamo",
  title: "butcher",
  ties: [{ who: "cecily", is: "wife" }, { who: "piers", is: "son" }, { who: "ralf", is: "owed money by him" }, { who: "ailith", is: "buys from her (the huntress, in Millbrook)" }],
  looks: { kind: "blacksmith", variant: "sable_red" },
  day: [
    { from: 5, at: "int_ash_butcher/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ash_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_butcher/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ash_inn/middle_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ash_butcher_upper/hamo_bed", sleep: true },
  ],
  asleep: ["...hang it a week... then the knife..."],
  shop: {
    name: "Hamo's",
    kinds: ["meat", "hides"],
    say: [{ if: { opinion: 30 }, text: "Best cuts for you. And I'll pay top for good hides." }, "Meat sold, meat bought, hides bought. Bring me a carcass jointed clean and you'll get a fair price."],
    sells: [{ item: "mutton" }, { item: "pork" }, { item: "beef" }, { item: "dressed_fowl" }, { item: "dried_meat" }, { item: "mutton_pie", price: 12 }],
    buys: [...buys(graded(MEAT), 0.75), ...buys(graded(HIDES), 0.7)],
  },
  gifts: {
    love: ["prime_venison", "bear_pelt"],
    like: ["@meat", "@hides", "jug_of_ale"],
    dislike: ["@flowers"],
    say: { love: "{item}! You've a hunter's eye. That's a beauty." },
    hint: "the best of the hunt: prime venison, a bear's pelt.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Joint and skin? I can. Hunters bring me half-spoiled meat and holed hides every week; I'd sooner they did it right. You'll want a proper knife, and I've one on the board.", [
        { skill: "butchery", ask: "Teach me butchery", price: 20, tool: { tool: "knife", item: "skinning_knife", with: 45, buy: "Buy a knife and learn butchery" }, done: "Bleed it, open it from the breastbone down, never through the gut. Joint at the knuckles, not the bone. Clean cuts sell; hacked ones make stew." },
        { skill: "skinning", ask: "Teach me skinning", price: 20, tool: { tool: "knife", item: "skinning_knife", with: 45, buy: "Buy a knife and learn skinning" }, done: "Round the legs, down the belly, and then it's the fingers, not the knife: work the skin off, cut only where it holds. A hole costs you half the hide." },
        { skill: "butchery", to: 8, from: 3, ask: "Teach me finer cuts", price: 50, if: { opinion: 10 }, done: "The saddle, the haunch, the loin whole. Folk pay for a prime cut what they won't for a pound of scrag. Mind the grain." },
      ]),
      hamo_cook: {
        say: [{ if: { opinion: 30 }, text: "Sausages, mostly: a butcher eats the ends. Pork, a handful of meal, any green herb, into the casing and fry it. And for a feast, Cecily glazes the joint with flame maple sap, the red sap that smokes. Nothing burns you after." }, "Sausages, mostly: a butcher eats the ends. Pork, a handful of meal, any green herb, into the casing and fry it."],
        options: [{ text: "Show me the sausages.", if: { opinion: 10, recipe: ["pork_sausages", false] }, do: { recipe: "pork_sausages" }, goto: "hamo_taught" }, { text: "Show me Cecily's glaze.", if: { opinion: 30, recipe: ["flame_glazed_meat", false] }, do: { recipe: "flame_glazed_meat" }, goto: "hamo_taught" }, ...[{ text: "Something else.", goto: "hub" }, { text: "Farewell." }]],
      },
      hamo_taught: { say: "That's how. Now buy your pork from me, not from Roger in Hillcrest.", options: [{ text: "Something else.", goto: "hub" }] },
      cold: { say: "Get out of my shop before I forget I've a cleaver in my hand." },
      first: {
        say: "Mind the block. Hamo, butcher. I sell meat, and I buy it: from hunters, and from anyone who can skin a deer without making a mess of it. Ailith from Millbrook brings me the best.",
        options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "inn" }, text: "Sit down, sit down, I'm off my feet." }, { if: { opinion: 40 }, text: "My best hunter! What have you brought?" }, "What'll it be?"],
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "What sells best?", goto: "best" },
          { text: "What do you cook, yourself?", if: { opinion: 10 }, goto: "hamo_cook" },
          { text: "Does Ralf owe you money?", if: { met: true }, goto: "ralf" },
          { text: "Would you teach me to butcher and skin?", if: { at: "shop" }, goto: "lessons" }, { text: "Farewell." },
        ],
      },
      best: {
        say: "Venison, prime, jointed clean: I'll pay you nearly what it's worth. Boar from the Pines. And hides: a whole bear pelt, if you've the stomach to take one, buys a cow.",
        do: { tastes: { love: ["prime_venison", "bear_pelt"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
      ralf: {
        say: "Four shillings. He'll pay when he pays. I was young once, and I lost my wages at dice too, and old Godric's father let me work it off splitting wood. That's how you learn.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
