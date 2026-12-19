// Osric, the Millbrook smith. Works the forge in the yard above the barn (vale_03) from six
// until evening, drinks his mead at the Arms after, and lives in the cottage beside the yard
// (int_smithy) with his boy Kit; his brother Godric cuts wood in the Pines. Sells arms and
// armour at the forge only;
// the better stock (axe, mail) only to those he has come to like. Buys arms and armour for a
// third of their worth, goblin blades for scrap. Takes delivery of Gilbert the pedlar's
// parcel (the quest "parcel").

import type { PersonDef } from "../../talk";
import { PAYS } from "../../data/market";
import { buys } from "../trade";

export const osric: PersonDef = {
  name: "Osric",
  title: "the smith",
  opinion: -5,
  ties: [{ who: "kit", is: "son" }, { who: "godric", is: "brother" }, { who: "Elinor, his late wife", is: "wife (dead)" }, { who: "rafe", is: "customer" }, { who: "godwin", is: "his old apprentice (in Ashford)" }, { who: "bartholomew", is: "his old master (in Aldermouth)" }, { who: "cynric", is: "buys his charcoal (the charcoal burners)" }],
  looks: { kind: "blacksmith", variant: "red" },
  day: [
    { from: 5, at: "int_smithy/home", doing: "home", wander: 1 },
    { from: 6, at: "vale_03/forge", wander: 1.2, acts: ["work"] },
    { from: 12, at: "int_smithy/supper", doing: "home", sit: true },
    { from: 13, at: "vale_03/forge", wander: 1.2, acts: ["work"] },
    { from: 19, at: "int_hall/long_table_b", doing: "arms", sit: true, acts: ["talk"] },
    { from: 21, at: "int_smithy/osric_bed", sleep: true },
  ],
  asleep: ["Hrmph. Forge is shut. Shut.", "Zzz... more charcoal, Kit..."],
  shop: {
    name: "Osric's Forge",
    kinds: ["arms", "armour"],
    say: [
      { if: { opinion: 40 }, text: "For you, the good stock. Don't let on to the others what I charge you." },
      { if: { opinion: 15 }, text: "Here's what's on the rack. The axe is new." },
      { if: { below: 0 }, text: "Coin first. I don't give credit to strangers." },
      "Here's what's on the rack.",
    ],
    sells: [
      { item: "leather_helm" },
      { item: "leather_bracers" },
      { item: "kettle_hat" },
      { item: "quarterstaff" },
      { item: "rondel_dagger" },
      { item: "short_sword" },
      { item: "arrows" },
      { item: "broadhead_arrows", opinion: 10 },
      { item: "bearded_axe", opinion: 10 },
      { item: "old_two_hander", opinion: 25 },
      { item: "mail_coif", opinion: 20 },
      { item: "mail_shirt", opinion: 40 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "belt_knife" }, { item: "hatchet" }, { item: "iron_falchion" }, { item: "leather_buckler" }, { item: "woollen_hood" },
      { item: "hobnailed_boots" }, { item: "padded_chausses" }, { item: "hand_axe", opinion: 10 }, { item: "steel_sword", opinion: 15 },
      { item: "iron_greatsword", opinion: 15 }, { item: "bronze_helm", opinion: 15 }, { item: "iron_buckler", opinion: 20 },
    ],
    // Goblin blades are soft iron: they make nails.
    buys: buys(["charcoal"], PAYS.dealer),
    buysKinds: ["arms", "armour"],
    share: PAYS.dealer,
    likes: 2,
  },
  gifts: {
    love: ["herb_roast_meat", "flask_of_mead", "mutton_pie"],
    like: ["@drink", "@food", "@meat", "sound_timber", "firewood"],
    dislike: ["@trinkets", "rusty_falchion", "rusted_hauberk"],
    say: {
      love: "{item}. ...Hm. That's decent of you. Sit, if you like; mind the sparks.",
      like: "{item}. That'll do. Ta.",
      dislike: "{item}? Goblin rubbish and gewgaws, I've no use for. It'll go in the scrap.",
    },
    hint: "a pie, herb-roast meat, or a flask of mead after a day at the forge. No use for trinkets.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: "Forge is shut. To you, it's shut." },
      first: {
        say: [
          { if: { at: "forge" }, text: "Mind the sparks. You want something, or are you here to watch?" },
          { if: { at: "arms" }, text: "You'll be the stranger. Osric; I'm the smith. If it's iron you want, the forge is above the barn, and it's lit at six." },
          "You'll be the stranger, then. Osric; I'm the smith. This is my house, not my forge.",
        ],
        options: [
          { text: "A parcel for you, from Gilbert the pedlar.", if: { quest: ["parcel", "osric"], has: "pedlars_parcel" }, goto: "parcel" },
          { text: "I'd like to see what you sell.", shop: true, goto: "hub" },
          { text: "Fine work. Who taught you?", do: { opinion: 5 }, goto: "past" },
          { text: "Just watching.", goto: "watch" },
        ],
      },
      watch: { say: "Watch from over there, then. Sparks don't care whose eye they find." },
      past: {
        say: "My father, and his before him. Bog iron from under the Greyfells, charcoal from the Pines. Not that many go into the Pines now, with the goblins: only my brother and the burners, too stubborn to leave.",
        options: [{ text: "Let me see your wares.", shop: true, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      masters: {
        say: "Old Bartholomew in Aldermouth, when the Pass was open and a lad could walk over. Best armourer on the island, and the worst temper. I taught Godwin, who's in Ashford now and thinks he's better than me. My charcoal comes from Cynric and Leofrun, the burners in Greystone Pines; Leofrun brings it of an afternoon.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      hub: {
        say: [
          { if: { armed: true }, text: "Sheathe that, or hand it here and I'll show you where the edge has gone." },
          { if: { at: "arms", opinion: 15 }, text: "Sit, then. Mead's good tonight. Don't talk to me about iron." },
          { if: { at: "arms" }, text: "I'm drinking. If it's iron you want, I've a few pieces in my pack; the rest is at the forge." },
          { if: { at: "home" }, text: "This is my house. What?" },
          { if: { at: "forge", hour: [6, 8] }, text: "Fire's not up yet. Talk while I work, then." },
          { if: { opinion: 40 }, text: "Ah, you again. Good. Kettle's on the forge, if you like your tea tasting of iron." },
          { if: { world: "cave_cleared" }, text: "Heard what you did up at the cave. Hm. Maybe you'd keep a mail shirt longer than a week." },
          { if: { below: 0 }, text: "Well?" },
          "What is it?",
        ],
        options: [
          { text: "Show me what you have. (Trade)", shop: true },
          { text: "Why won't you sell me mail?", if: { below: 40 }, goto: "mail" },
          { text: "A parcel for you, from Gilbert the pedlar.", if: { quest: ["parcel", "osric"], has: "pedlars_parcel" }, goto: "parcel" },
          { text: "Who taught you the trade?", goto: "masters" },
          { text: "Farewell." },
        ],
      },
      parcel: {
        say: "From Gilbert? About time. ... Steel from the north. Good, and he's not opened it, which is more than I'd say for most carriers. He's paid already; here's something for your legs. And tell the old thief it came whole.",
        do: { take: "pedlars_parcel", quest: ["parcel", "gilbert"], coins: 15, opinion: 6 },
        options: [{ text: "I'll tell him.", goto: "hub" }],
      },
      mail: {
        say: "A mail shirt is three weeks of my life. I don't sell one to someone who'll let it rust in a ditch the first week. Show me you're staying, and that you're worth it.",
        options: [{ text: "Fair.", goto: "hub" }],
      },
    },
  },
};
