// Ragna, alewife of the Gull, Gullhaven's tavern on the harbour (int_gull_tavern). A widow, with
// her son Haldor. Edwin the old fisherman of Ashford Vale is her brother, so Maud of Millbrook is
// her niece. Rents out the spare bed (innOptions in ../inn.ts).

import type { PersonDef } from "../../talk";
import { FISH } from "../../data/fish";
import { innNodes, innOptions, type InnTerms } from "../inn";
import { buys, DISH_IDS } from "../trade";

const INN: InnTerms = {
  at: "bar", ale: 1, supper: 4, bed: 3,
  say: {
    ale: [{ if: { talks: 4 }, text: "Same as last time. You're getting a taste for it." }, "Gull ale. It's brown and it's wet; the fishermen don't ask for more."],
    supper: [{ if: { opinion: 30 }, text: "Fish stew, and the good bread, and a bit of Hugh's smoked eel on the side. Eat." }, "Fish stew. It's always fish stew. Sit by the fire."],
    bed: [{ if: { opinion: 40 }, text: "The bed under the far wall, and no charge to you. Haldor snores; you'll live." }, "Three coppers and the bed under the far wall is yours, any night you're in Gullhaven. Clean, dry, and the gulls'll wake you at dawn whether you like it or not."],
    let: ["It's yours, whenever you're by. The far wall, under the window. Mind the step."],
    abed: ["The far wall. Paid for, and kept for you."],
  },
};

export const ragna: PersonDef = {
  name: "Ragna",
  title: "alewife of the Gull",
  ties: [{ who: "haldor", is: "son" }, { who: "edwin", is: "brother (the old fisherman, in Ashford Vale)" }, { who: "maud", is: "niece (in Millbrook)" }, { who: "bryce", is: "friend" }],
  looks: { kind: "market_woman", variant: "sky_madder" },
  day: [
    { from: 7, at: "int_gull_tavern/bar", wander: 0.8, acts: ["work", "talk"] },
    { from: 23, at: "int_gull_tavern/ragna_bed", sleep: true },
  ],
  lets: "int_gull_tavern/spare_bed",
  asleep: ["...the boats are in... all of them..."],
  shop: {
    name: "The Gull",
    kinds: ["inn"],
    say: ["Bread, cheese, smoked fish, something to drink. Fishermen's fare."],
    sells: [{ item: "jug_of_ale", price: 1 }, { item: "jug_of_cider", price: 2 }, { item: "flask_of_mead", price: 6 }, { item: "loaf_of_bread", price: 2 }, { item: "wedge_of_cheese", price: 3 }, { item: "dried_meat", price: 8 }, { item: "smoked_eel" }],
    buys: buys(FISH.map((f) => f.id), 0.55).concat(buys(DISH_IDS, 0.7)),
  },
  gifts: { love: ["baked_fish_with_herbs", "sea_bass", "flask_of_mead"], like: ["@fish", "@drink"], dislike: ["@weapons"], hint: "a fat sea bass, fish baked with herbs, or a cup of mead." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Out. The Gull doesn't serve your kind." },
      first: {
        say: "Shut the door, the wind's off the sea. Ragna; this is the Gull. Ale, fish stew, a bed. The fishermen drink here of an evening, so if you want a quiet corner, come before the boats are in.",
        options: [{ text: "Are you kin to Edwin, the fisherman in the vale?", goto: "edwin" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { hour: [18, 23] }, text: "Boats are in. Squeeze in where you can." }, { if: { opinion: 40 }, text: "My favourite stranger. What'll it be?" }, "What'll it be?"],
        options: [...innOptions(INN), { text: "Any news?", goto: "news" }, { text: "Are you kin to Edwin?", goto: "edwin" }, { text: "Farewell." }],
      },
      ...innNodes(INN),
      edwin: {
        say: "My big brother. He went up the river to his lake forty years ago and said he'd never smell salt again. Silly old goat. His Maud keeps the Arms in Millbrook; my niece. Tell him Ragna says the sea's still here, waiting.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      news: {
        say: [
          { if: { world: "coast_goblins_killed" }, text: "The goblins are off the coast, thanks to you. Bryce has stopped counting the racks twice." },
          "Goblins out of the Saltwood after the fish-racks. Something in the deep wood that frightened Ulf's boy half to death. And the merchants for Aldermouth go out from here by sea, now nobody can cross the Pass.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
