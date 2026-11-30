// Baldric, weaponsmith on the High Street (int_hill_weaponsmith): swords and axes for the watch
// and for travellers on the dangerous roads north. Married to Hawise.

import type { PersonDef } from "../../talk";

export const baldric: PersonDef = {
  name: "Baldric",
  title: "weaponsmith",
  ties: [{ who: "hawise", is: "wife" }, { who: "tancred", is: "works beside him (the armourer)" }, { who: "edric", is: "arms the watch" }, { who: "sigeric", is: "knows his work (the weaponsmith, in Ashford)" }],
  looks: { kind: "blacksmith", variant: "red" },
  day: [
    { from: 6, at: "int_hill_weaponsmith/home", doing: "home", wander: 1 },
    { from: 7, at: "int_hill_weaponsmith/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_weaponsmith/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_weaponsmith/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_hill_inn/fireside", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_hill_weaponsmith/baldric_bed", sleep: true },
  ],
  asleep: ["...quench it... now..."],
  shop: {
    name: "Baldric's",
    kinds: ["arms"],
    say: [{ if: { opinion: 30 }, text: "The good steel's at the back. For you, I'll fetch it." }, "Blades for the hard roads. You'll want one, going north."],
    sells: [{ item: "rondel_dagger" }, { item: "quarterstaff" }, { item: "arming_sword" }, { item: "bearded_axe" }, { item: "felling_axe" },
      { item: "wooden_buckler" }, { item: "old_two_hander", opinion: 20 }, { item: "bastard_sword", opinion: 30 }, { item: "greatsword", opinion: 45 }],
    buysKinds: ["arms"],
    share: 0.35,
    buys: [{ item: "charcoal", each: 5 }],
  },
  gifts: { love: ["rune_stone"], like: ["@weapons", "@drink"], dislike: ["@flowers"], hint: "old things with runes on them." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "No blade for you." },
      first: { say: "Baldric. I arm the watch and anyone mad enough to go north. Sigeric in Ashford makes a pretty blade; mine are made to be used.", options: [{ text: "Show me your blades. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "inn" }, text: "Sit, sit. What is it?" }, "What do you need?"],
        options: [{ text: "Show me your blades. (Trade)", shop: true }, { text: "What's north?", goto: "north" }, { text: "Farewell." }],
      },
      north: { say: "West, the downs run up to the Crowns, and the hobgoblins come over. South-west, Hollin Wood and the North Road, up over the top of the Pass where the Crown bandits sit. Take an axe for hobgoblins: they wear mail.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
