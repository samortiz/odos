// Herbert, butcher on Back Lane (int_ald_butcher): beef off the fields, and buys meat from
// hunters. Married to Ida.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

const MEAT = ["jointed_hare", "dressed_fowl", "pheasant", "venison", "mutton", "pork", "beef", "goat_meat", "boar_meat", "bear_meat"];
const graded = (ids: string[]) => ids.flatMap((id) => [id, `prime_${id}`]);

export const herbert: PersonDef = {
  name: "Herbert",
  title: "butcher",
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
    markup: 1.4,
    sells: [{ item: "beef" }, { item: "pork" }, { item: "mutton" }, { item: "dressed_fowl" }, { item: "dried_meat" }],
    buys: buys(graded(MEAT), 1),
  },
  gifts: { love: ["herb_roast_meat", "prime_beef", "prime_bear_meat"], like: ["@meat", "@drink"], dislike: ["@flowers"], hint: "a prime cut, or herb-roast meat." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Out of my shop." },
      first: { say: "Herbert. Butcher. Roger of Hillcrest thinks downs mutton's the best meat on the island; he's never had Aldermouth beef. Hides go to Drogo next door.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: { say: "What'll it be?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
