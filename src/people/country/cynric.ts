// Cynric, charcoal burner in Greystone Pines (int_charcoal_hut, vale_02): tends the clamps in the
// clearing north of the Old Road, and sells charcoal to Osric's forge. Married to Leofrun.

import type { PersonDef } from "../../talk";
import { buys, lessons } from "../trade";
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
      hub: { say: "You've soot on you now. Everyone does, here.", options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Can you smelt, as well as burn?", goto: "lessons" }, { text: "Farewell." }] },
      ...lessons("lessons", [{ if: { knows: ["smelting", true] }, text: "Same as you can. It's all in the charcoal." }, "Fire's fire. My father smelted out here, before the smiths built their own. I've his way of it still, and the bricks of a furnace."], [
        { skill: "smelting", ask: "Teach me to smelt", price: 50, fixture: { item: "house_furnace", ask: "Sell me a furnace for a house of my own", done: "Mind your fingers on the bands. Indoors, mind, in a place that's your own. Rain's no friend to it." }, done: "Good charcoal, dry ore, and don't let it flare. That's all my father ever told me. An hour's burning is a lump of charcoal, near enough. Coal goes longer, but it stinks." },
      ]),
    },
  },
};
