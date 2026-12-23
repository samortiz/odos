// Godwin, the armourer on Market Street (int_ash_armourer): mail, plate and leather, mended or
// made. Married to Juliana. Old rival of Sigeric the weaponsmith next door over whose work keeps
// a man alive longer.

import type { PersonDef } from "../../talk";
import { PAYS } from "../../data/market";
import { BASE_METALS, buys } from "../trade";

export const godwin: PersonDef = {
  name: "Godwin",
  title: "armourer",
  ties: [{ who: "juliana", is: "wife" }, { who: "sigeric", is: "rival (the weaponsmith next door)" }, { who: "osric", is: "taught him, years back (the smith in Millbrook)" }],
  looks: { kind: "blacksmith", variant: "woad_black" },
  day: [
    { from: 6, at: "int_ash_armourer/home", doing: "home", wander: 1 },
    { from: 7, at: "int_ash_armourer/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ash_armourer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_armourer/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ash_inn/bar_a", doing: "inn", wander: 0.3, acts: ["talk"] },
    { from: 21, at: "int_ash_armourer_upper/godwin_bed", sleep: true },
  ],
  asleep: ["...rivet... rivet... rivet..."],
  shop: {
    name: "Godwin's",
    kinds: ["armour"],
    say: [{ if: { opinion: 30 }, text: "I've a few pieces at the back I keep for friends. Have a look." }, "Mail, plate, good leather. Every ring riveted by hand. Sigeric's blades are only as good as the armour they don't get through."],
    sells: [
      { item: "leather_helm" }, { item: "leather_jerkin" }, { item: "leather_leggings" }, { item: "leather_bracers" }, { item: "wooden_buckler" },
      { item: "kettle_hat" }, { item: "painted_round_shield", opinion: 10 }, { item: "mail_coif", opinion: 15 }, { item: "mail_gauntlets", opinion: 20 },
      { item: "mail_shirt", opinion: 30 }, { item: "mail_chausses", opinion: 35 }, { item: "steel_helm", opinion: 45 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "woollen_hood" }, { item: "hobnailed_boots" }, { item: "padded_chausses" }, { item: "leather_buckler" },
      { item: "bronze_helm", opinion: 10 }, { item: "bronze_vambraces", opinion: 15 }, { item: "iron_sabatons", opinion: 20 },
      { item: "scale_chausses", opinion: 25 },
    ],
    buysKinds: ["armour"],
    share: PAYS.dealer,
    buys: buys(["charcoal", "coal", ...BASE_METALS], PAYS.dealer),
  },
  gifts: {
    love: ["chitin_plate", "troll_hide"],
    like: ["@armour", "@hides", "flask_of_mead"],
    dislike: ["@flowers"],
    say: { love: "{item}! I've wanted to try my hand at that. Thank you." },
    hint: "strange hides and shells to make armour of: troll hide, scorpion plate.",
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I'll not put my mail on your back." },
      first: {
        say: "Mind the hauberk, it's on the floor for a reason. Godwin, armourer. I make the things that stop Sigeric's things. Learned at Osric's forge in Millbrook, if you've been that way.",
        options: [{ text: "Show me your armour. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "inn" }, text: "Off duty. Unless you're buying." }, { if: { opinion: 40 }, text: "There's my best customer. Still in one piece, I see." }, "What do you need?"],
        options: [
          { text: "Show me your armour. (Trade)", shop: true },
          { text: "What's between you and Sigeric?", goto: "sigeric" },
          { text: "You know Osric?", goto: "osric" },
          { text: "Farewell." },
        ],
      },
      sigeric: {
        say: "Thirty years of argument. Dunstan came back from the wars with my mail and Sigeric's sword, and we've neither of us let it go since: which saved him? The mail, obviously. A sword never stopped an arrow.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      osric: {
        say: "Osric taught me to rivet before I could shave. Hard master. Fair, though. Tell him Godwin's mail still holds, and he'll grunt, and that's as good as praise from him.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
