// Aelfgifu, the mage of Aldermouth, in the Mage's Tower at the end of Quay Street (int_ald_tower):
// sells scrolls, staffs and wands. Knows the dragon wakes under the Greyspine and wants it dead
// (quest "burnt_hall", the hardest in the game). Her apprentice Wido.

import type { PersonDef } from "../../talk";

export const aelfgifu: PersonDef = {
  name: "Aelfgifu",
  title: "mage",
  ties: [{ who: "wido", is: "apprentice" }, { who: "aldwin", is: "reads the old rolls with him" }, { who: "gilbert", is: "sells him scrolls for the road (the pedlar, in Millbrook)" }],
  looks: { kind: "village_maid", variant: "grey_dark" },
  day: [
    { from: 8, at: "int_ald_tower/counter", doing: "tower", wander: 0.8, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_tower/supper", doing: "tower", wander: 0.5 },
    { from: 13, at: "int_ald_tower/counter", doing: "tower", wander: 0.8, acts: ["work", "talk"] },
    { from: 18, at: "aldermouth/tower_steps", doing: "steps", wander: 1.5 },
    { from: 20, at: "int_ald_tower/counter", doing: "tower", wander: 0.8, acts: ["work"] },
    { from: 23, at: "int_ald_tower/aelfgifu_bed", sleep: true },
  ],
  asleep: ["...the wards... hold..."],
  shop: {
    name: "The Mage's Tower",
    kinds: ["scrolls"],
    say: [{ if: { opinion: 30 }, text: "For a friend, the deeper scrolls. Use them well." }, "Scrolls, staffs, wands. Read the scrolls; don't eat them. You'd be surprised."],
    sells: [{ item: "scroll_magic_missile" }, { item: "scroll_spark" }, { item: "scroll_frost_shard" }, { item: "scroll_will_o_wisp" }, { item: "scroll_soothe_beast" },
      { item: "scroll_mend" }, { item: "scroll_firebolt", opinion: 15 }, { item: "scroll_binding", opinion: 20 }, { item: "scroll_thunderclap", opinion: 30 },
      { item: "apprentice_staff" }, { item: "wand_of_missiles" }, { item: "wand_of_frost", opinion: 10 }, { item: "staff_of_embers", opinion: 25 }],
    buys: [{ item: "wisp_light", each: 40 }, { item: "brood_eye", each: 120 }, { item: "dragon_scale", each: 170 }, { item: "wyvern_scale", each: 65 }, { item: "rune_stone", each: 160 }],
  },
  gifts: { love: ["rune_stone", "dragon_scale"], like: ["@trinkets", "wisp_light"], dislike: ["@meat"], hint: "old rune-stones, and things of power." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "The tower is closed to you." },
      first: { say: "You came over the mountains. I felt the wards stir. Aelfgifu. I keep the tower, sell what magic can be sold, and watch what's under the Greyspine.", options: [{ text: "What's under the Greyspine?", goto: "dragon" }, { text: "Show me your scrolls. (Trade)", shop: true }] },
      hub: {
        say: [{ if: { world: "dragon_slain" }, text: "The dragon-slayer. The wards are quiet. I sleep." }, "What do you need?"],
        options: [
          { text: "Show me your scrolls. (Trade)", shop: true },
          { text: "What's under the Greyspine?", if: { noQuest: "burnt_hall" }, goto: "dragon" },
          { text: "The dragon is dead.", if: { quest: ["burnt_hall", "kill"], questReady: "burnt_hall" }, goto: "dragon_done" },
          { text: "About the dragon...", if: { quest: ["burnt_hall", "kill"] }, goto: "dragon_remind" },
          { text: "Farewell." },
        ],
      },
      dragon: {
        say: [
          { if: { level: 9 }, text: "A dragon, in the burnt hall of the Greyfell dwarves, under the Greyspine. It slept three hundred years; it is waking. Its gate is at the end of the dragon path, which leaves the Pass west across a footbridge over the Alder. Kill it before it wakes fully, and you'll have done what no one on this island has done in three centuries. Keep stone between you and its breath; water puts out fire." },
          "A dragon, waking. You are not ready. Nobody is. Come back when the mountains have taught you what they teach.",
        ],
        options: [{ text: "I'll go into the Burnt Hall.", if: { level: 9 }, do: { quest: ["burnt_hall", "kill"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      dragon_remind: { say: "The dragon path, off the Pass west over the Alder footbridge, to the gate in the crag. Stone, water, and courage.", options: [{ text: "Something else.", goto: "hub" }] },
      dragon_done: {
        say: "It's dead. I felt the wards go quiet an hour ago and didn't dare believe it. Here: everything in the tower's chest, and the scroll of thunder, and the tower's thanks forever. And the crown, if you took it: Gervase will pay you a fortune for it, and the city would be prouder of it than of anything. Your choice.",
        do: { quest: ["burnt_hall", "done"], world: "dragon_slain", coins: 1000, give: "scroll_thunderclap", opinion: 40, xp: 600 },
        options: [{ text: "Thank you, Aelfgifu.", goto: "hub" }],
      },
    },
  },
};
