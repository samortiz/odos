// Herbert, butcher on Back Lane (int_ald_butcher): beef off the fields, and buys meat from
// hunters. Married to Ida.

import type { PersonDef } from "../../talk";
import { buys, lessons } from "../trade";
import { ASKS } from "../../data/market";

const MEAT = ["jointed_hare", "dressed_fowl", "pheasant", "venison", "mutton", "pork", "beef", "goat_meat", "boar_meat", "bear_meat"];
const graded = (ids: string[]) => ids.flatMap((id) => [id, `prime_${id}`]);

export const herbert: PersonDef = {
  name: "Herbert",
  title: "butcher",
  fights: { arm: "dagger" },
  ties: [{ who: "ida", is: "wife" }, { who: "osgod", is: "buys his beasts" }, { who: "roger", is: "a rival in trade (the butcher, in Hillcrest)" }],
  looks: { kind: "blacksmith", variant: "murrey_brown" },
  day: [
    { from: 5, at: "int_ald_butcher/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_butcher/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/middle_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_butcher_upper/herbert_bed", sleep: true },
  ],
  asleep: ["...the brisket... the brisket..."],
  shop: {
    name: "Herbert's", kinds: ["meat"],
    say: ["Field beef and good pork. And I'll take what you've hunted."],
    markup: ASKS.city,
    sells: [{ item: "beef" }, { item: "pork" }, { item: "mutton" }, { item: "dressed_fowl" }, { item: "dried_meat" }],
    buys: buys(graded(MEAT)),
  },
  gifts: { love: ["herb_roast_meat", "prime_beef", "prime_bear_meat"], like: ["@meat", "@drink"], dislike: ["@flowers"], hint: "a prime cut, or herb-roast meat." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "The trade? To someone who'll do it clean, aye. I'll teach you from nothing, or finish what some country butcher started.", [
        { skill: "butchery", ask: "Teach me butchery", price: 25, tool: { tool: "knife", item: "skinning_knife", with: 50, buy: "Buy a knife and learn butchery" }, done: "Bleed, open, joint. Thumb before knife. Beef's a day's work, a hare a minute. You'll get there." },
        { skill: "butchery", to: 14, from: 8, ask: "Teach me a master's cuts", price: 140, if: { opinion: 15 }, done: "A city kitchen pays for the cut, not the weight. The fillet, the rib, the saddle whole: take them out clean and they're worth twice the beast." },
      ]),
      cold: { say: "Out of my shop." },
      first: { say: "Herbert. Butcher. Roger of Hillcrest thinks downs mutton's the best meat on the island; he's never had Aldermouth beef. Hides go to Drogo next door.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: { say: "What'll it be?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "How would you cook game?", if: { opinion: 10 }, goto: "herbert_cook" }, { text: "Do you teach the trade?", if: { at: "shop" }, goto: "lessons" }, { text: "Farewell." }] },
      herbert_cook: {
        say: [{ if: { opinion: 20 }, text: "Boar: roast it with the beechnuts it fattened on. And bear, if you're mad enough to bring me one: slow, with rowan jelly to cut the fat. A man who eats that can swing anything." }, "Boar: roast it with the beechnuts it fattened on. Stand behind your shield after that and nothing gets by."],
        options: [{ text: "The boar.", if: { opinion: 10, recipe: ["boar_and_beechmast", false] }, do: { recipe: "boar_and_beechmast" }, goto: "herbert_taught" }, { text: "The bear.", if: { opinion: 20, recipe: ["bear_steak_with_rowan", false] }, do: { recipe: "bear_steak_with_rowan" }, goto: "herbert_taught" }, { text: "Something else.", goto: "hub" }],
      },
      herbert_taught: { say: "Roger of Hillcrest wouldn't know what to do with either.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
