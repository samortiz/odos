// Roland, master swordsmith on the High Street (int_ald_weaponsmith): the finest blades on the
// island. Ralf, Sigeric's journeyman in Ashford, dreams of working for him. Married to Sibyl.
// Wants brimstone for a hilt (the quest "brimstone").

import type { PersonDef } from "../../talk";
import { BASE_METALS, lessons, buys } from "../trade";
import { PAYS } from "../../data/market";

export const roland: PersonDef = {
  name: "Roland",
  title: "master swordsmith",
  fights: { rank: "fighter" },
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
    sells: [{ item: "short_sword" }, { item: "rondel_dagger" }, { item: "bearded_axe" }, { item: "long_sword" }, { item: "two_handed_sword", opinion: 20 },
      { item: "painted_round_shield" }, { item: "woodsmans_shield" }, { item: "old_two_hander" },
      { item: "arrows" }, { item: "bodkin_arrows" },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "steel_sword" }, { item: "poniard" }, { item: "misericorde" }, { item: "duellists_sword" }, { item: "border_claymore" },
      { item: "broad_axe" }, { item: "long_hafted_axe" }, { item: "iron_buckler" }, { item: "iron_rimmed_shield" },
      { item: "duelling_buckler", opinion: 10 }, { item: "highland_claymore", opinion: 15 }, { item: "knights_sword", opinion: 20 },
      { item: "goblin_cleaver", opinion: 20 }, { item: "long_blade_of_the_watch", opinion: 25 }, { item: "flamberge", opinion: 30 },
      { item: "emberbrand", opinion: 30 }, { item: "gilded_greatsword", opinion: 30 }, { item: "wolfsbane_sword", opinion: 35 },
      { item: "giant_slayer", opinion: 35 }, { item: "stormblade", opinion: 40 }, { item: "frostbrand", opinion: 40 },
      { item: "earls_shield", opinion: 45 }, { item: "stormcaller", opinion: 55 }],
    buysKinds: ["arms"], share: PAYS.dealer, buys: buys(["charcoal", "coal", ...BASE_METALS], PAYS.dealer),
  },
  gifts: { love: ["dragon_scale", "rune_stone"], like: ["@weapons", "@drink"], dislike: ["@flowers"], hint: "old runes, or a dragon's scale for a hilt." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "Use a blade? I make them, so I know them. I'll give a lesson to someone who's held one before. Not cheap. Neither are my blades.", [
        { skill: "sword", to: 10, from: 3, ask: "Teach me the sword", price: 90, done: "Point in line, edge to the cut. Move your feet, not your arm. A sword is a thing you aim, not swing." },
        { skill: "greatsword", to: 10, from: 3, ask: "Teach me the two-hander", price: 90, done: "Let the weight do the work. Big circles, and never stop moving: a two-hander stopped is a door you've opened." },
        { skill: "axe", to: 10, from: 3, ask: "Teach me the axe", price: 90, done: "Hook and hew. Catch the shield's rim with the beard and pull, then cut. An axe forgives nothing, least of all its wielder." },
        { skill: "dagger", to: 10, from: 3, ask: "Teach me the dagger", price: 90, done: "Close, quick, and under. A dagger is a short argument. Win it before the other fellow knows it started." },
      ]),
      cold: { say: "No blade of mine goes in your hand." },
      first: { say: "Roland, swordsmith. My blades go to the earl's knights, and to anyone mad enough to go into the mountains. You look mad enough.", options: [{ text: "Show me your blades. (Trade)", shop: true }, { text: "There's a journeyman in Ashford who'd learn from you.", goto: "ralf" }] },
      hub: { say: [{ if: { at: "inn" }, text: "Off duty. What is it?" }, "What do you need?"], options: [{ text: "Show me your blades. (Trade)", shop: true }, { text: "There's a journeyman in Ashford who'd learn from you.", goto: "ralf" }, { text: "Would you teach me to use a blade?", if: { at: "shop" }, goto: "lessons" }, { text: "What are you working on?", if: { noQuest: "brimstone" }, goto: "niello" }, { text: "I've brought brimstone.", if: { quest: ["brimstone", "bring"], has: ["brimstone", 3] }, goto: "niello_done" }, { text: "Farewell." }] },
      niello: {
        say: [
          { if: { level: 6 }, text: "A hilt, and it's stuck. It wants niello: silver, copper and lead, melted with brimstone and rubbed into the cuts, black as a raven. I've the silver. There's no brimstone. It crusts the rocks about the dragon's gate, in the valley west of the top of the Pass, and nobody I've asked has liked the sound of that. Three pieces." },
          "A hilt, and it's stuck, for want of something that only lies up in the Greyspine, by a door I'd not send you to. You'd not get as far as the smell. Come back when you've carried a blade a good while longer.",
        ],
        options: [
          { text: "I'll fetch it.", if: { level: 6, skill: ["foraging", 8] }, do: { quest: ["brimstone", "bring"] }, goto: "hub" },
          { text: "I'll fetch it.", if: { level: 6, skillUnder: ["foraging", 8] }, goto: "niello_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      niello_later: { say: "And bring me a bag of yellow gravel? It has to come off the rock clean. Come back when you've a gatherer's hands. The hilt will wait; the customer's a knight, so he'll have to.", options: [{ text: "Something else.", goto: "hub" }] },
      niello_done: {
        say: "It stinks. That's the stuff. From the dragon's own doorstep! Hold the lamp back, and look: in the cuts, so, and polish, and there's your raven. Here's what the knight would have paid for a sword with no story to it.",
        do: { take: ["brimstone", 3], quest: ["brimstone", "done"], coins: 160, opinion: 20, xp: 70 },
        options: [{ text: "Something else.", goto: "hub" }],
      },
      ralf: { say: [{ if: { world: "pass_open" }, text: "Sigeric's Ralf? Send him over the Pass, now it's open. If he can hold a hammer and keep off the dice, I'll take him." }, "Sigeric's journeyman? Nobody crosses the Pass, more's the pity. If it ever opens, send him."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
