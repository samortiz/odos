// Drogo, tanner on Back Lane (int_ald_tanner): buys every hide and pelt; sells leather. Lives
// alone, because of the smell.

import type { PersonDef } from "../../talk";
import { buys, lessons } from "../trade";

const HIDES = ["hare_pelt", "fox_pelt", "deer_hide", "stag_hide", "sheepskin", "cowhide", "goatskin", "badger_pelt", "wolf_pelt", "boar_hide", "bear_pelt", "cougar_pelt", "otter_pelt"];
const graded = (ids: string[]) => ids.flatMap((id) => [id, `prime_${id}`]);

export const drogo: PersonDef = {
  name: "Drogo",
  title: "tanner",
  ties: [{ who: "herbert", is: "buys his hides" }, { who: "amice", is: "sells her leather" }],
  looks: { kind: "labourer", variant: "base" },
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
    buys: buys(graded(HIDES)),
  },
  gifts: { love: ["prime_bear_pelt", "prime_cougar_pelt"], like: ["@hides", "@drink"], dislike: ["@flowers"], hint: "a fine pelt; he can smell nothing else anyway." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Skinning? Everyone brings me rags full of holes. Learn to do it right and I'll pay you right. Knife's there.", [
        { skill: "skinning", ask: "Teach me skinning", price: 25, tool: { tool: "knife", item: "skinning_knife", with: 50, buy: "Buy a knife and learn skinning" }, done: "Peel, don't cut. A fist between hide and meat. No fat left on it, no holes in it, and roll it hair-in." },
        { skill: "skinning", to: 14, from: 8, ask: "Teach me what you look for", price: 140, if: { opinion: 15 }, done: "Winter coat, no scars, no fat, cut square at the legs. Bring me that and I'll pay what a lord would. Few ever do." },
      ]),
      cold: { say: "Get out. You smell worse than the pits." },
      first: { say: "Drogo. Tanner. Yes, it's the smell. No, you don't get used to it. I've been told I smell of it in my sleep. By nobody; I live alone. Got hides?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 4 }, goto: "hub" }] },
      hub: { say: "Hides?", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Do you teach skinning?", if: { at: "shop" }, goto: "lessons" }, { text: "Where do the pits drain to?", goto: "drains" }, { text: "Farewell." }] },
      drains: { say: "Down. Always has. My pits, the dyers' vats when there were dyers, all of it, and it's stained the stone red and blue as far as anyone's been. There's something green down there now that wasn't there in my father's day. It eats hides. I threw it a bad one and it came back for more. Fire does for it, and not much else.", do: { foe: { slime: ["pierce", "fire"] } }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
