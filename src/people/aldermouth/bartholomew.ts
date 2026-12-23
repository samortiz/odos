// Master Bartholomew, armourer on the High Street (int_ald_armourer): the old master who taught
// Osric of Millbrook, who taught Godwin and Tancred. Wants the stone guardian of the Crowns broken
// (quest "stone_guardian"), to see what it guards; then his own master's pattern book, out of Orm's
// Hold (quest "pattern_book").

import type { PersonDef } from "../../talk";
import { PAYS } from "../../data/market";
import { BASE_METALS, buys, lessons } from "../trade";

export const bartholomew: PersonDef = {
  name: "Bartholomew",
  title: "master armourer",
  ties: [{ who: "osric", is: "his old apprentice (the smith, in Millbrook)" }, { who: "roland", is: "works beside him" }],
  looks: { kind: "blacksmith", variant: "grey" },
  day: [
    { from: 6, at: "int_ald_armourer/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_armourer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_armourer/counter", doing: "shop", wander: 0.6, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/fire_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_armourer_upper/bartholomew_bed", sleep: true },
  ],
  asleep: ["...Osric, the rivets, boy... the rivets..."],
  shop: {
    name: "Bartholomew's", kinds: ["armour"],
    say: [{ if: { opinion: 30 }, text: "You've earned the black plate. Wear it well." }, "Plate fit for the earl's knights. Mail too, for those who can't afford better."],
    sells: [{ item: "mail_coif" }, { item: "mail_shirt" }, { item: "mail_gauntlets" }, { item: "mail_chausses" }, { item: "steel_helm" }, { item: "plate_vambraces" },
      { item: "plate_greaves" }, { item: "lacquered_cuirass" }, { item: "breastplate", opinion: 20 }, { item: "blackened_breastplate", opinion: 40 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "spangenhelm" }, { item: "bascinet" }, { item: "brigandine" }, { item: "scale_hauberk" }, { item: "iron_sabatons" },
      { item: "steel_sabatons" }, { item: "scale_chausses" }, { item: "blued_gauntlets" }, { item: "blued_greaves" },
      { item: "steel_gorget" }, { item: "great_helm", opinion: 20 }, { item: "gauntlets_of_precision", opinion: 25 },
      { item: "stone_gauntlets", opinion: 30 }, { item: "gilded_helm", opinion: 35 }, { item: "knights_plate", opinion: 40 },
      { item: "salamander_shield", opinion: 40 }],
    buysKinds: ["armour"], share: PAYS.dealer, buys: buys(["charcoal", "coal", ...BASE_METALS], PAYS.dealer),
  },
  gifts: { love: ["dragon_scale", "chitin_plate"], like: ["@armour"], dislike: ["@flowers"], hint: "dragon scale, or strange plate to work." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Out of my shop." },
      first: { say: "Bartholomew. I was making plate before your mother was born. Osric of Millbrook learned at this bench, and taught the two in Ashford and Hillcrest who think they're my equals.", options: [{ text: "Show me your armour. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 2 }, goto: "hub" }] },
      hub: {
        say: "Well?",
        options: [
          { text: "Show me your armour. (Trade)", shop: true },
          { text: "Would you teach me, Master?", if: { knows: ["smithing", true] }, goto: "lessons" },
          { text: "Anything you need?", if: { noQuest: "stone_guardian" }, goto: "golem" },
          { text: "The stone guardian is broken.", if: { quest: ["stone_guardian", "kill"], questReady: "stone_guardian" }, goto: "golem_done" },
          { text: "About the golem...", if: { quest: ["stone_guardian", "kill"] }, goto: "golem_remind" },
          { text: "What was the stone guardian guarding?", if: { quest: ["stone_guardian", "done"], noQuest: "pattern_book" }, goto: "book" },
          { text: "I have your master's pattern book.", if: { quest: ["pattern_book", "find"], has: ["pattern_book", 1] }, goto: "book_done" },
          { text: "About the pattern book...", if: { quest: ["pattern_book", "find"] }, goto: "book_remind" },
          { text: "Farewell." },
        ],
      },
      book: {
        say: [
          { if: { level: 8 }, text: "A door, I think, and that somebody found another way in. When I was a prentice, Black Orm's outlaws had the earl's waggon off the North Road, and my master's pattern book was on it. Everything he knew. They'd a hold in the heart of the Crowns. The fishermen talk of a gap on the shore, where the mountains meet the sea, at their north-west end. The best of it would be in Orm's own strongbox, at the very back, and there'll be more stone men between you and it. Bring me that book, and I'll make you what's on the first page." },
          "Something worth more than you'd come back with, yet. Ask me again when you've another year's dents in you.",
        ],
        options: [{ text: "I'll bring you the book.", if: { level: 8 }, do: { quest: ["pattern_book", "find"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      book_remind: { say: "By the gap on the shore, at the north-west end of the Crowns. A cave, and down a stair in it, and right to the back. And a hammer, for the stone men. You'll remember about the hammer.", options: [{ text: "Something else.", goto: "hub" }] },
      book_done: {
        say: "...Don't touch the pages. Look at that. Look at the line of it. He drew that the winter I burned my hand. I've been making it wrong for fifty years. Sit. Sit down. You'll have the first page, and I'll have it right this time. There. Now it's yours, and go away, I'm reading.",
        do: { take: "pattern_book", quest: ["pattern_book", "done"], give: "gilded_helm", coins: 400, opinion: 30, xp: 320 },
        options: [{ text: "Thank you, Master.", goto: "hub" }],
      },
      golem: {
        say: [
          { if: { level: 7 }, text: "There's a stone man on the Crowns, east of the fields, that's stood there since before the city. Dwarf-work. It kills whoever comes close. I want to know what it guards, and I want its stone. Steel just chips it; a hammer, a mace, a staff: crushing blows tell. Break it, and I'll make you the best plate of my life." },
          "There's a thing on the Crowns no one comes back from. Come back when you'd be a loss to the city.",
        ],
        options: [{ text: "I'll break it.", if: { level: 7 }, do: { quest: ["stone_guardian", "kill"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      ...lessons("lessons", "Osric swept my floor for a year before I let him touch a hammer. You I can't make sweep. Show me your hands. Hm. If you can already make a sword that's straight, I'll talk to you about plate.", [
        { skill: "smithing", to: 15, from: 9, ask: "Teach me plate, Master", price: 350, if: { opinion: 10 }, done: "Plate isn't beaten, it's persuaded. A thousand light blows, from the middle outward, and it comes up round like bread. When you can wear it and tie your shoe, it's finished. That's all I know, and it took me fifty years." },
      ]),
      golem_remind: { say: "On the Crowns, among the stony ground. Crushing blows. It doesn't heal; wear it down.", options: [{ text: "Something else.", goto: "hub" }] },
      golem_done: {
        say: "Broken! Here: the black breastplate, the best I've made in forty years. And three silver. And when you've a moment, tell me everything it was guarding.",
        do: { quest: ["stone_guardian", "done"], world: "golem_broken", give: "blackened_breastplate", coins: 300, opinion: 30, xp: 220 },
        options: [{ text: "Thank you, Master.", goto: "hub" }],
      },
    },
  },
};
