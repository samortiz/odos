// Sigeric, the weaponsmith on Market Street (int_ash_weaponsmith): swords, axes, daggers, bows
// bought in from the bowyers of Hillcrest. His journeyman Ralf works the wheel. Rival of Godwin
// the armourer next door; old friend of Dunstan, who carried his sword in the wars.

import type { PersonDef } from "../../talk";
import { PAYS } from "../../data/market";
import { BASE_METALS, buys } from "../trade";

export const sigeric: PersonDef = {
  name: "Sigeric",
  title: "weaponsmith",
  fights: { rank: "fighter" },
  ties: [{ who: "ralf", is: "journeyman" }, { who: "godwin", is: "rival (the armourer next door)" }, { who: "dunstan", is: "friend (carried his sword in the wars)" }],
  looks: { kind: "blacksmith", variant: "grey_white" },
  day: [
    { from: 6, at: "int_ash_weaponsmith/home", doing: "home", wander: 1 },
    { from: 7, at: "int_ash_weaponsmith/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ash_weaponsmith/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_weaponsmith/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ash_inn/fireside", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ash_weaponsmith/sigeric_bed", sleep: true },
  ],
  asleep: ["...temper... not too hot..."],
  shop: {
    name: "Sigeric's",
    kinds: ["arms", "bows"],
    say: [{ if: { opinion: 30 }, text: "You've earned a look at the good steel. Back here." }, "Good steel, honestly made. Every edge is mine; the bows come down from Hillcrest."],
    sells: [
      { item: "rondel_dagger" }, { item: "quarterstaff" }, { item: "short_sword" }, { item: "bearded_axe" }, { item: "felling_axe" },
      { item: "hunting_bow", brought: true }, { item: "arrows" }, { item: "broadhead_arrows" }, { item: "fire_arrows", opinion: 15 }, { item: "woodsmans_shield", opinion: 10 }, { item: "long_sword", opinion: 30 }, { item: "two_handed_sword", opinion: 45 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "poniard" }, { item: "smiths_hammer" }, { item: "hatchet" }, { item: "hand_axe" }, { item: "short_bow", brought: true }, { item: "ash_flatbow", brought: true },
      { item: "steel_sword", opinion: 10 }, { item: "elm_longbow", opinion: 10, brought: true }, { item: "friars_staff", opinion: 15 },
      { item: "serrated_dirk", opinion: 20 }, { item: "wardens_staff", opinion: 30 }, { item: "wardens_shield", opinion: 35 },
    ],
    buysKinds: ["arms"],
    share: PAYS.dealer,
    buys: buys(["charcoal", "coal", ...BASE_METALS], PAYS.dealer),
  },
  gifts: {
    love: ["yew_stave", "rune_stone"],
    like: ["@weapons", "@wood", "jug_of_ale"],
    dislike: ["@flowers", "@clothes"],
    say: { love: "{item}! Now that's a thing a craftsman can use." },
    hint: "good yew, and old rune-stones. Flowers and finery are wasted on him.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "No blade of mine goes in your hand." },
      first: {
        say: "Careful of the edge, it's just off the wheel. Sigeric, weaponsmith. I make swords and axes, and I buy back the ones that come home. Godwin next door will tell you armour's what matters. Godwin is wrong.",
        options: [{ text: "Show me your blades. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "inn" }, text: "Sit, sit. Dunstan's telling the one about the river crossing again." }, { if: { opinion: 40 }, text: "My friend! What can I make you?" }, "What do you need?"],
        options: [
          { text: "Show me your blades. (Trade)", shop: true },
          { text: "What's the best weapon for the roads?", goto: "advice" },
          { text: "Tell me about Dunstan.", goto: "dunstan" },
          { text: "Farewell." },
        ],
      },
      advice: {
        say: "West, in the Pines: a good sword and a shield. Goblins and brigands come close. East and north, wolves: something that reaches, an axe or a spear. Up the Pass: everything you can carry, and a bow for what flies.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      dunstan: {
        say: "We went to the wars together, him with my sword and Godwin's mail. Came back with both, and a limp. He'll say the sword saved him. Godwin says the mail. I say Dunstan's thick skull, mostly.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
