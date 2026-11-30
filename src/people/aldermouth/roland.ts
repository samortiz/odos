// Roland, master swordsmith on the High Street (int_ald_weaponsmith): the finest blades on the
// island. Ralf, Sigeric's journeyman in Ashford, dreams of working for him. Married to Sibyl.

import type { PersonDef } from "../../talk";

export const roland: PersonDef = {
  name: "Roland",
  title: "master swordsmith",
  ties: [{ who: "sibyl", is: "wife" }, { who: "ralf", is: "wants to apprentice to him (in Ashford)" }, { who: "sigeric", is: "knows his work (in Ashford)" }],
  looks: { kind: "blacksmith", variant: "grey_white" },
  day: [
    { from: 6, at: "int_ald_weaponsmith/home", doing: "home", wander: 1 },
    { from: 7, at: "int_ald_weaponsmith/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_weaponsmith/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_weaponsmith/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/fireside", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_weaponsmith/roland_bed", sleep: true },
  ],
  asleep: ["...fold it... fold it again..."],
  shop: {
    name: "Roland's", kinds: ["arms"],
    say: [{ if: { opinion: 30 }, text: "The best I've made. For you, and for the dragon, I'd guess." }, "Blades fit for the earl's household. And for whatever's under the Greyspine."],
    sells: [{ item: "arming_sword" }, { item: "rondel_dagger" }, { item: "bearded_axe" }, { item: "bastard_sword" }, { item: "greatsword", opinion: 20 },
      { item: "painted_shield" }, { item: "green_shield" }, { item: "old_two_hander" }],
    buysKinds: ["arms"], share: 0.4, buys: [{ item: "charcoal", each: 5 }],
  },
  gifts: { love: ["dragon_scale", "rune_stone"], like: ["@weapons", "@drink"], dislike: ["@flowers"], hint: "old runes, or a dragon's scale for a hilt." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "No blade of mine goes in your hand." },
      first: { say: "Roland, swordsmith. My blades go to the earl's knights, and to anyone mad enough to go into the mountains. You look mad enough.", options: [{ text: "Show me your blades. (Trade)", shop: true }, { text: "There's a journeyman in Ashford who'd learn from you.", goto: "ralf" }] },
      hub: { say: [{ if: { at: "inn" }, text: "Off duty. What is it?" }, "What do you need?"], options: [{ text: "Show me your blades. (Trade)", shop: true }, { text: "There's a journeyman in Ashford who'd learn from you.", goto: "ralf" }, { text: "Farewell." }] },
      ralf: { say: [{ if: { world: "pass_open" }, text: "Sigeric's Ralf? Send him over the Pass, now it's open. If he can hold a hammer and keep off the dice, I'll take him." }, "Sigeric's journeyman? Nobody crosses the Pass, more's the pity. If it ever opens, send him."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
