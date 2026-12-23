// Aelfgifu, the mage of Aldermouth, in the Mage's Tower at the end of Quay Street (int_ald_tower):
// sells scrolls, staffs and wands. Knows the dragon wakes under the Greyspine and wants it dead
// (quest "burnt_hall", the hardest in the game). Her apprentice Wido.

import type { PersonDef } from "../../talk";
import { buys, lessons } from "../trade";

export const aelfgifu: PersonDef = {
  name: "Aelfgifu",
  title: "mage",
  fights: { rank: "fighter", arm: "magic" },
  ties: [{ who: "wido", is: "apprentice" }, { who: "aldwin", is: "reads the old rolls with him" }, { who: "gilbert", is: "sells him scrolls for the road (the pedlar, in Millbrook)" }],
  looks: { kind: "village_maid", variant: "grey_dark" },
  day: [
    { from: 8, at: "int_ald_tower/counter", doing: "tower", wander: 0.8, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_tower/supper", doing: "tower", wander: 0.5 },
    { from: 13, at: "int_ald_tower/counter", doing: "tower", wander: 0.8, acts: ["work", "talk"] },
    { from: 18, at: "aldermouth/tower_steps", doing: "steps", wander: 1.5 },
    { from: 20, at: "int_ald_tower/counter", doing: "tower", wander: 0.8, acts: ["work"] },
    { from: 23, at: "int_ald_tower_upper/aelfgifu_bed", sleep: true },
  ],
  asleep: ["...the wards... hold..."],
  shop: {
    name: "The Mage's Tower",
    kinds: ["scrolls"],
    say: [{ if: { opinion: 30 }, text: "For a friend, the deeper scrolls. Use them well." }, "Scrolls, staffs, wands. Read the scrolls; don't eat them. You'd be surprised."],
    sells: [{ item: "scroll_magic_missile" }, { item: "scroll_spark" }, { item: "scroll_frost_shard" }, { item: "scroll_will_o_wisp" }, { item: "scroll_soothe_beast" },
      { item: "scroll_mend" }, { item: "scroll_firebolt", opinion: 15 }, { item: "scroll_binding", opinion: 20 }, { item: "scroll_thunderclap", opinion: 30 },
      { item: "apprentices_staff" }, { item: "wand_of_missiles" }, { item: "wand_of_frost", opinion: 10 }, { item: "staff_of_embers", opinion: 25 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "hazel_wand" }, { item: "willow_wand" }, { item: "rowan_wand" }, { item: "blackthorn_wand" }, { item: "holly_wand" },
      { item: "wand_of_searing" }, { item: "wand_of_volleys" }, { item: "staff_of_frost" }, { item: "mages_robe" },
      { item: "scholars_cap" }, { item: "ring_of_the_wellspring" }, { item: "ring_of_depths" }, { item: "ember_ring" },
      { item: "rime_ring" }, { item: "ring_of_the_lodestone" }, { item: "wand_of_fire", opinion: 15 }, { item: "wand_of_wayfaring" },
      { item: "wand_of_lightning", opinion: 20 }, { item: "amulet_of_the_mind", opinion: 20 }, { item: "summoners_chain", opinion: 20 },
      { item: "wand_of_ice", opinion: 25 }, { item: "staff_of_storms", opinion: 25 }, { item: "storm_amulet", opinion: 25 },
      { item: "ring_of_quickness", opinion: 25 }, { item: "magisters_staff", opinion: 30 }, { item: "witchs_eye", opinion: 30 },
      { item: "ring_of_precision", opinion: 30 }, { item: "starsilver_dagger", opinion: 30 }, { item: "scholars_ring", opinion: 35 },
      { item: "mirror_shield", opinion: 40 }, { item: "staff_of_deep_winter", opinion: 40 }, { item: "wand_of_chains", opinion: 45 },
      { item: "scroll_arcane_ward" }, { item: "scroll_repulse" }, { item: "scroll_missile_volley" }, { item: "scroll_kindle_blade" },
      { item: "scroll_searing_dart" }, { item: "scroll_fire_ward" }, { item: "scroll_chill" }, { item: "scroll_ice_armour" },
      { item: "scroll_cleanse" }, { item: "scroll_soothe_wounds" }, { item: "scroll_grey_hound" }, { item: "scroll_fetch" },
      { item: "scroll_lantern_of_stars" }, { item: "scroll_lightning_bolt", opinion: 10 }, { item: "scroll_frost_nova", opinion: 15 },
      { item: "scroll_quicken", opinion: 20 }, { item: "scroll_ring_of_fire", opinion: 20 }, { item: "scroll_ice_lance", opinion: 20 },
      { item: "scroll_blink", opinion: 20 }, { item: "scroll_frostwalk", opinion: 25 }, { item: "scroll_overcharge", opinion: 30 },
      { item: "scroll_fireball", opinion: 30 }, { item: "scroll_spider_kin", opinion: 30 }, { item: "scroll_immolate", opinion: 35 },
      { item: "scroll_hailstorm", opinion: 35 }, { item: "scroll_shadow_cat", opinion: 35 },
      { item: "scroll_chain_lightning", opinion: 40 }, { item: "scroll_glacial_prison", opinion: 40 },
      { item: "scroll_flame_shroud", opinion: 45 }, { item: "scroll_stone_servant", opinion: 45 },
      { item: "scroll_pack_of_hounds", opinion: 50 }, { item: "scroll_starfall", opinion: 55 }, { item: "scroll_blizzard", opinion: 55 },
      { item: "scroll_great_bear", opinion: 60 }],
    buys: buys(["kraken_beak", "wisp_light", "brood_mothers_eye", "dragon_scale", "wyvern_scale", "rune_stone"]),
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
          { text: "Would you teach me the deeper enchantments?", if: { knows: ["enchanting", true] }, goto: "lessons" },
          { text: "What's under the Greyspine?", if: { noQuest: "burnt_hall" }, goto: "dragon" },
          { text: "The dragon is dead.", if: { quest: ["burnt_hall", "kill"], questReady: "burnt_hall" }, goto: "dragon_done" },
          { text: "About the dragon...", if: { quest: ["burnt_hall", "kill"] }, goto: "dragon_remind" },
          { text: "Farewell." },
        ],
      },
      ...lessons("lessons", "Hedge charms and spoons, I suppose. Come back when you can do those in your sleep, and when I know you better. I don't teach strangers to make weapons.", [
        { skill: "enchanting", to: 15, from: 9, ask: "Teach me the deeper enchantments", price: 370, if: { opinion: 15 }, done: "A great spell does not want to live in a sword. You must know its school well enough that it trusts you, and give it a stone worth living in. Fail, and you have a sword. I have forty swords in the cellar. Go and make your forty." },
      ]),
      dragon: {
        say: [
          { if: { level: 9 }, text: "A dragon, in the burnt hall of the Greyfell dwarves, under the Greyspine. It slept three hundred years; it is waking. Its gate is at the end of the dragon path, which runs west from the clearing at the top of the Pass, down a valley the mountains close round. There is no other way to it, and the gate is only the beginning: three levels of the deeps lie between it and the hall. Kill it before it wakes fully, and you'll have done what no one on this island has done in three centuries. Keep stone between you and its breath; water puts out fire." },
          "A dragon, waking. You are not ready. Nobody is. Come back when the mountains have taught you what they teach.",
        ],
        options: [{ text: "I'll go into the Burnt Hall.", if: { level: 9 }, do: { quest: ["burnt_hall", "kill"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      dragon_remind: { say: "The dragon path, west from the clearing at the top of the Pass, to the gate at the valley's end. Then down. Stone, water, and courage.", options: [{ text: "What's between the gate and the hall?", goto: "deeps" }, { text: "How does it fight?", goto: "dragon_fights" }, { text: "Something else.", goto: "hub" }] },
      deeps: { say: "First the dwarf road: guard rooms, and goblins and hobgoblins in them now. Below it the dwarves' works. Their stone men still stand guard there, and nobody ever told them the war was over. Below that, caverns the dragon burned out for itself, where wyverns roost. Each is worse than the one above. The last stair goes down to the Burnt Hall.", options: [{ text: "How does it fight?", goto: "dragon_fights" }, { text: "Something else.", goto: "hub" }] },
      dragon_fights: { say: "Its fire reaches from one end of the hall to the other, so stand behind a pillar, not far off. Its claw comes from further away than you'd think. And when it crouches and coils its tail, run. No shield will turn that, and no quick step. Be somewhere else.", options: [{ text: "What's between the gate and the hall?", goto: "deeps" }, { text: "Something else.", goto: "hub" }] },
      dragon_done: {
        say: "It's dead. I felt the wards go quiet an hour ago and didn't dare believe it. Here: everything in the tower's chest, and the scroll of thunder, and the tower's thanks forever. And the crown, if you took it: Gervase will pay you a fortune for it, and the city would be prouder of it than of anything. Your choice.",
        do: { quest: ["burnt_hall", "done"], world: "dragon_slain", coins: 1000, give: "scroll_thunderclap", opinion: 40, xp: 600 },
        options: [{ text: "Thank you, Aelfgifu.", goto: "hub" }],
      },
    },
  },
};
