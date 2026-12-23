// Baldric, weaponsmith on the High Street (int_hill_weaponsmith): swords and axes for the watch
// and for travellers on the dangerous roads north. Married to Hawise.

import type { PersonDef } from "../../talk";
import { PAYS } from "../../data/market";
import { BASE_METALS, buys, lessons } from "../trade";

export const baldric: PersonDef = {
  name: "Baldric",
  title: "weaponsmith",
  fights: { rank: "fighter" },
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
    sells: [{ item: "rondel_dagger" }, { item: "quarterstaff" }, { item: "short_sword" }, { item: "bearded_axe" }, { item: "felling_axe" },
      { item: "wooden_buckler" }, { item: "old_two_hander", opinion: 20 }, { item: "long_sword", opinion: 30 }, { item: "two_handed_sword", opinion: 45 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "smiths_hammer" }, { item: "hand_axe" }, { item: "woodsmans_axe" }, { item: "iron_greatsword" }, { item: "iron_shod_staff" },
      { item: "shepherds_crook" }, { item: "border_claymore", opinion: 15 }, { item: "spiked_buckler", opinion: 15 },
      { item: "broad_axe", opinion: 20 }, { item: "hearth_axe", opinion: 25 }, { item: "frostbitten_axe", opinion: 30 },
      { item: "berserkers_axe", opinion: 35 }, { item: "whirlwind_axe", opinion: 40 }, { item: "thunder_axe", opinion: 45 },
      { item: "dwarven_war_axe", opinion: 55 }],
    buysKinds: ["arms"],
    share: PAYS.dealer,
    buys: buys(["charcoal", "coal", ...BASE_METALS], PAYS.dealer),
  },
  gifts: { love: ["rune_stone"], like: ["@weapons", "@drink"], dislike: ["@flowers"], hint: "old things with runes on them." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "No blade for you." },
      first: { say: "Baldric. I arm the watch and anyone mad enough to go north. Sigeric in Ashford makes a pretty blade; mine are made to be used.", options: [{ text: "Show me your blades. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "inn" }, text: "Sit, sit. What is it?" }, "What do you need?"],
        options: [{ text: "Show me your blades. (Trade)", shop: true }, { text: "Would you teach me smithing?", goto: "lessons" }, { text: "What's north?", goto: "north" }, { text: "Farewell." }],
      },
      ...lessons("lessons", "If you'll use what you make. I don't teach people to hang things on walls.", [
        { skill: "smithing", ask: "Teach me to forge", price: 60, tool: { tool: "hammer", item: "smiths_hammer", with: 145, buy: "Buy a hammer and learn to forge" }, done: "Thick at the back, thin at the edge, and never thinner than you'd trust your neck to. Quench it straight down. If it sings when you flick it, keep it. If it clunks, melt it.",
          fixture: { item: "anvil", ask: "I want an anvil of my own", done: "There. Set it so your knuckles brush the face when you stand straight. Too low and you'll be bent double by forty, like my father." } },
        { skill: "smithing", to: 10, from: 5, ask: "Teach me to make a proper sword", price: 190, if: { opinion: 10 }, done: "Now you're drawing the point without thinking about it. Good. The rest is the balance: a hand's breadth from the guard, or it's a crowbar. Hang it on a finger and look." },
      ]),
      north: { say: "North, the downs, and the hobgoblins out on them. South-west, Hollin Wood, and the North Road west past Crownwood to the Crowns, where the Crown bandits sit. And the bandits aren't the half of it now: there are wolves all along the foot of the Crowns, and a bear, and hobgoblins camped across from the toll gate. Take an axe for hobgoblins: they wear mail.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
