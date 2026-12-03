// Drogo, tanner on Back Lane (int_ald_tanner): buys every hide and pelt; sells leather. Lives
// alone, because of the smell.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

const HIDES = ["hare_pelt", "fox_pelt", "deer_hide", "stag_hide", "sheepskin", "cowhide", "goatskin", "badger_pelt", "wolf_pelt", "boar_hide", "bear_pelt", "cougar_pelt", "otter_pelt", "beaver_pelt"];
const graded = (ids: string[]) => ids.flatMap((id) => [id, `prime_${id}`]);

export const drogo: PersonDef = {
  name: "Drogo",
  title: "tanner",
  ties: [{ who: "herbert", is: "buys his hides" }, { who: "amice", is: "sells her leather" }],
  looks: { kind: "farmer", variant: "sanguine_black" },
  day: [
    { from: 6, at: "int_ald_tanner/counter", doing: "shop", wander: 0.8, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_tanner/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_tanner/counter", doing: "shop", wander: 0.8, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/corner", doing: "inn", wander: 0.5, acts: ["talk"] },
    { from: 21, at: "int_ald_tanner/drogo_bed", sleep: true },
  ],
  asleep: ["...oak bark... more oak bark..."],
  shop: {
    name: "Drogo's", kinds: ["hides"],
    say: ["Every hide on the island ends up here, sooner or later. Leather for sale; pelts bought."],
    sells: [{ item: "leather_gloves" }, { item: "pale_turnshoes" }, { item: "riding_boots" }],
    buys: buys(graded(HIDES), 0.75),
  },
  gifts: { love: ["prime_bear_pelt", "prime_cougar_pelt"], like: ["@hides", "@drink"], dislike: ["@flowers"], hint: "a fine pelt; he can smell nothing else anyway." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Get out. You smell worse than the pits." },
      first: { say: "Drogo. Tanner. Yes, it's the smell. No, you don't get used to it. I've been told I smell of it in my sleep. By nobody; I live alone. Got hides?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 4 }, goto: "hub" }] },
      hub: { say: "Hides?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
