// Ragna, alewife of the Gull, Gullhaven's tavern on the harbour (int_gull_tavern). A widow, with
// her son Haldor, who keeps the bar while she sleeps. Edwin the old fisherman of Ashford Vale is her brother, so Maud of Millbrook is
// her niece. Rents out the spare bed (innOptions in ../inn.ts).

import { INNS } from "../../data/hirelings";
import type { PersonDef } from "../../talk";
import { FISH } from "../../data/fish";
import { innNodes, innOptions, type InnTerms } from "../inn";
import { buys, DISH_IDS, lessons } from "../trade";
import { PAYS } from "../../data/market";

export const INN: InnTerms = {
  at: "bar", ale: 1, supper: 4, bed: INNS.gullhaven.bed,
  lodgers: {
    some: "I'll tell you who, and you can judge for yourself. I only judge if they've paid.",
    none: "No. The boat's been and gone. Ask again.",
  },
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
  asleep: ["...the boats are in... all of them...", "...Haldor's up. Ask him. Let me be..."],
  shop: {
    name: "The Gull",
    kinds: ["inn"],
    say: ["Bread, cheese, smoked fish, something to drink. Fishermen's fare."],
    sells: [{ item: "jug_of_ale" }, { item: "jug_of_cider" }, { item: "flask_of_mead" }, { item: "loaf_of_bread" }, { item: "wedge_of_cheese" }, { item: "dried_meat" }, { item: "smoked_eel" }],
    buys: buys(FISH.map((f) => f.id), PAYS.side).concat(buys(DISH_IDS)),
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
      ...lessons("lessons", [{ if: { skillUnder: ["cooking", 2] }, text: "Ever boiled so much as an egg? No? Go and make something, anything, and then I'll have something to shout about." }, "My mother fed forty boats' crews out of one pot, and I can do it too. You'll learn it my way, loud and fast."], [
        { skill: "cooking", to: 7, from: 2, ask: "Teach me", price: 30, done: "Fish wants hardly any fire, and meat wants all day. Stretch it with what's growing at the door, and there's always a bowl over for whoever comes in late." },
      ]),
      hub: {
        say: [{ if: { hour: [18, 23] }, text: "Boats are in. Squeeze in where you can." }, { if: { opinion: 40 }, text: "My favourite stranger. What'll it be?" }, "What'll it be?"],
        options: [...innOptions(INN), { text: "Any news?", goto: "news" }, { text: "Does any house here stand empty?", if: { owns: ["gull_loft", false] }, goto: "empty" }, { text: "Are you kin to Edwin?", goto: "edwin" }, { text: "Would you teach me to cook?", if: { skillUnder: ["cooking", 7] }, goto: "lessons" }, { text: "Farewell." }],
      },
      ...innNodes(INN),
      empty: { say: "The net loft, by Hugh's shack. His brother's, that was; the sea had him. Hugh won't say it's for sale, but ask him and he'll name a price.", options: [{ text: "Something else.", goto: "hub" }] },
      edwin: {
        say: "My big brother. He went up the river to his lake forty years ago and said he'd never smell salt again. Silly old goat. His Maud keeps the Arms in Millbrook; my niece. Tell him Ragna says the sea's still here, waiting.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      news: {
        say: [
          { if: { world: "coast_goblins_killed" }, text: "The goblins are off the coast, thanks to you. Bryce has stopped counting the racks twice." },
          { if: { world: "pass_open" }, text: "Goblins out of the Saltwood after the fish-racks. And the Pass is open, so half the merchants who drank here are going to Aldermouth on their own feet." },
          "Goblins out of the Saltwood after the fish-racks. Something in the deep wood that frightened Ulf's boy half to death. And the merchants for Aldermouth go out from here by sea, now nobody can cross the Pass.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
