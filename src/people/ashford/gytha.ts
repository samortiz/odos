// Gytha, the fishwife on the lake road (int_ash_fishmonger): sells what her man Alnoth and the
// others take from Wend Lake, and buys any catch brought to her counter. Wants the mire toads in
// the Sallows dealt with (quest "sallows_toads"). Edwin of Millbrook is Alnoth's uncle.

import type { PersonDef } from "../../talk";
import { FISH } from "../../data/fish";
import { SEA_FISH, buys } from "../trade";

export const gytha: PersonDef = {
  name: "Gytha",
  title: "fishwife",
  ties: [{ who: "alnoth", is: "husband" }, { who: "edwin", is: "her husband's uncle (the old fisherman, in Millbrook)" }, { who: "leof", is: "sells her eels" }, { who: "hugh", is: "buys his smoked fish (the salter, in Gullhaven)" }],
  looks: { kind: "market_woman", variant: "walnut_murrey" },
  day: [
    { from: 5, at: "int_ash_fishmonger/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ash_fishmonger/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_fishmonger/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 17, at: "int_ash_fishmonger/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ash_fishmonger/gytha_bed", sleep: true },
  ],
  asleep: ["...a penny the pound, and not a farthing less..."],
  shop: {
    name: "Gytha's",
    kinds: ["fish"],
    say: [{ if: { opinion: 30 }, text: "For you, the pick of the morning's catch." }, "Fresh from Wend Lake this morning, smoked from last week. I buy too, if it's fresh."],
    markup: 0.9,
    sells: [{ item: "perch" }, { item: "bream" }, { item: "tench" }, { item: "eel" }, { item: "pike" }, { item: "smoked_eel" }, { item: "brown_trout", opinion: 10 }],
    buys: [...buys(FISH.map((f) => f.id).filter((f) => !SEA_FISH.includes(f)), 0.75), ...buys(SEA_FISH, 0.95)],
  },
  gifts: { love: ["pike", "salmon"], like: ["@fish", "@drink"], dislike: ["@flowers"], hint: "a big pike or a salmon; she's a fishwife, after all." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      fish_cook: {
        say: "Like my mother did. Perch with arrowhead, the tubers out of the same pond. Tench stewed with saltcaps, to take the mud out of it. And whatever doesn't sell by noon, in the pot with a root.",
        options: [{ text: "The perch, then.", if: { opinion: 10, recipe: ["perch_and_arrowhead", false] }, do: { recipe: "perch_and_arrowhead" }, goto: "gytha_taught" }, { text: "And the tench?", if: { opinion: 25, recipe: ["tench_in_saltcap", false] }, do: { recipe: "tench_in_saltcap" }, goto: "gytha_taught" }, ...[{ text: "Something else.", goto: "hub" }, { text: "Farewell." }]],
      },
      gytha_taught: { say: "There. And smell the fish first. That's still my rule.", options: [{ text: "Something else.", goto: "hub" }] },
      cold: { say: "I'll not sell you so much as a roach." },
      first: {
        say: "Fresh fish! Oh, it's a stranger. Gytha. My man Alnoth fishes Wend Lake, and I sell what he brings, and what anyone brings, if it's fresh. Smell it first, that's my rule.",
        options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "home" }, text: "At home, but I've a basket by the door. Buying or selling?" }, { if: { opinion: 40 }, text: "My favourite! What've you caught?" }, "Buying or selling?"],
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "Is something wrong? You look vexed.", if: { noQuest: "sallows_toads" }, goto: "toads" },
          { text: "The toads in the Sallows are dead.", if: { quest: ["sallows_toads", "kill"], questReady: "sallows_toads" }, goto: "toads_done" },
          { text: "About the toads...", if: { quest: ["sallows_toads", "kill"] }, goto: "toads_remind" },
          { text: "Is Edwin of Millbrook kin of yours?", goto: "edwin" },
          { text: "How do you cook your fish?", if: { opinion: 10 }, goto: "fish_cook" },
          { text: "Farewell." },
        ],
      },
      toads: {
        say: "Toads! Mire toads, out of the Sallows, the marsh south of the lake. Big as a dog and they eat anything: Alnoth's eel-traps, the eels in them, and very near Alnoth. He won't go there now. Kill a few, three say, and they'll keep to the deep marsh.",
        options: [{ text: "I'll see to them.", do: { quest: ["sallows_toads", "kill"] }, goto: "toads_accept" }, { text: "Not now.", goto: "hub" }],
      },
      toads_accept: {
        say: "South of Wend Lake, past the willows. Watch their tongues; they'll have you off your feet. And don't bother with a torch: they're wet right through. Alnoth saw lightning strike the Sallows once, and next morning there were toads floating belly-up all down the channel.",
        do: { foe: { mire_toad: ["fire", "shock"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
      toads_remind: { say: "Three of them, in the Sallows south of the lake. Alnoth's still sulking.", options: [{ text: "Something else.", goto: "hub" }] },
      toads_done: {
        say: "Three! Alnoth'll go back to his traps tomorrow, God help us all. Here, forty copper, and from now on you buy at my price, not the stranger's. And if you brought any legs back: fry them with wild garlic leaves. Alnoth won't touch them. More for me.",
        do: { quest: ["sallows_toads", "done"], world: "sallows_toads_killed", coins: 40, opinion: 25, xp: 35, recipe: "toad_legs_in_ramsons" },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      edwin: {
        say: "Alnoth's uncle! He taught Alnoth to fish, and Alnoth's been telling him he's wrong about everything since. Edwin says roach aren't worth the bait. Edwin's right.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
