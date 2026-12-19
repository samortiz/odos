// Cynric, charcoal burner in Greystone Pines (int_charcoal_hut, vale_02): tends the clamps in the
// clearing north of the Old Road, and sells charcoal to Osric's forge. Married to Leofrun.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";
import { PAYS } from "../../data/market";

export const cynric: PersonDef = {
  name: "Cynric",
  title: "charcoal burner",
  ties: [{ who: "leofrun", is: "wife" }, { who: "godric", is: "fells their cordwood" }, { who: "osric", is: "buys their charcoal (the smith, in Millbrook)" }, { who: "sigeric", is: "buys their charcoal (in Ashford)" }],
  looks: { kind: "blacksmith", variant: "sable_red" },
  day: [
    { from: 0, at: "vale_02/clamps", doing: "clamps", wander: 2, acts: ["work"] },
    { from: 4, at: "int_charcoal_hut/cynric_bed", sleep: true },
    { from: 11, at: "int_charcoal_hut/supper", doing: "home", wander: 0.5 },
    { from: 12, at: "vale_02/clamps", doing: "clamps", wander: 2, acts: ["work", "talk"] },
    { from: 19, at: "int_charcoal_hut/home", doing: "home", wander: 1 },
    { from: 21, at: "vale_02/clamps", doing: "clamps", wander: 2, acts: ["work"] },
  ],
  asleep: ["...the clamp... don't let it flare..."],
  shop: { name: "The Clamps", kinds: ["timber"], say: ["Charcoal by the sack, firewood by the armful."], sells: [{ item: "charcoal" }, { item: "firewood" }], buys: buys(["sound_timber", "firewood"], PAYS.side) },
  gifts: { love: ["hunters_stew", "jug_of_ale"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "a drink; it's thirsty work. A hunter's stew at the clamps." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Clear off before you start a fire." },
      first: { say: "Cynric. I burn charcoal. A clamp burns three days and three nights and wants watching every hour of it, so I sleep in the day. Charcoal for Osric's forge, and Sigeric's in Ashford.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "You've soot on you now. Everyone does, here.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Farewell." }] },
    },
  },
};
