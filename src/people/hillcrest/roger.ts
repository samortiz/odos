// Roger, butcher at the foot of the High Street (int_hill_butcher): mutton off the downs; buys
// meat and hides from hunters. Married to Avice, with a boy, Hal.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

const MEAT = ["jointed_hare", "dressed_fowl", "pheasant", "venison", "mutton", "pork", "beef", "goat_meat", "boar_meat", "bear_meat"];
const HIDES = ["hare_pelt", "fox_pelt", "deer_hide", "stag_hide", "sheepskin", "cowhide", "goatskin", "badger_pelt", "wolf_pelt", "boar_hide", "bear_pelt", "cougar_pelt"];
const graded = (ids: string[]) => ids.flatMap((id) => [id, `prime_${id}`]);

export const roger: PersonDef = {
  name: "Roger",
  title: "butcher",
  ties: [{ who: "avice", is: "wife" }, { who: "hal", is: "son" }, { who: "cuthred", is: "buys his beasts" }],
  looks: { kind: "blacksmith", variant: "sable_red" },
  day: [
    { from: 5, at: "int_hill_butcher/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_butcher/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_hill_inn/middle_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_hill_butcher_upper/roger_bed", sleep: true },
  ],
  asleep: ["...a leg of mutton... a shoulder..."],
  shop: {
    name: "Roger's",
    kinds: ["meat", "hides"],
    say: ["Downs mutton, best on the island. And I'll buy what you've hunted, if it's cleanly done."],
    markup: 0.8,
    sells: [{ item: "mutton" }, { item: "beef" }, { item: "dressed_fowl" }, { item: "dried_meat" }],
    buys: [...buys(graded(MEAT), 0.75), ...buys(graded(HIDES), 0.65)],
  },
  gifts: { love: ["prime_mutton", "prime_venison"], like: ["@meat", "@drink"], dislike: ["@flowers"], hint: "a prime cut, well butchered." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Out of my shop." },
      first: { say: "Roger. Butcher. Downs mutton's my trade, and I'll buy what you hunt, if it's not mangled.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "inn" }, text: "Off my feet, at last." }, "What'll it be?"], options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "What's good in the pot?", if: { opinion: 10 }, goto: "roger_cook" }, { text: "Farewell." }] },
      roger_cook: {
        say: "Mutton, a butcher of the downs says. But I'll tell you what I eat: hare, jointed, rolled in crushed cow parsley seed and roasted. Light on your feet after.",
        options: [{ text: "Show me.", if: { opinion: 10, recipe: ["seed_crusted_hare", false] }, do: { recipe: "seed_crusted_hare" }, goto: "roger_taught" }, { text: "Something else.", goto: "hub" }],
      },
      roger_taught: { say: "Don't tell my customers. They think I live on mutton.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
