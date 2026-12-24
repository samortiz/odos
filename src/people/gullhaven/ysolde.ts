// Ysolde, Osmund the shipwright's daughter (int_gull_boatyard): makes and mends the village's
// nets at the bench in the shed, and teases Haldor at the Gull.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const ysolde: PersonDef = {
  name: "Ysolde",
  title: "net-maker",
  ties: [{ who: "osmund", is: "father" }, { who: "haldor", is: "teases him" }, { who: "rose", is: "friend" }],
  looks: { kind: "village_maid", variant: "sky_chestnut" },
  day: [
    { from: 7, at: "int_gull_boatyard/bench", doing: "nets", sit: true, acts: ["work"] },
    { from: 12, at: "int_gull_boatyard/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "gullhaven/harbour", doing: "harbour", wander: 3, acts: ["work", "talk"] },
    { from: 17, at: "int_gull_boatyard/home", doing: "home", wander: 1.5 },
    { from: 21, at: "int_gull_boatyard/ysolde_bed", sleep: true },
  ],
  asleep: ["...knot... and knot..."],
  gifts: { love: ["bramble_jelly", "sea_pinks"], like: ["@flowers", "@trinkets"], dislike: ["@meat"], hint: "sea pinks; every girl in Gullhaven keeps them. Bramble jelly, too." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Leave me alone." },
      first: { say: "Ysolde. I make the nets, Father makes the boats, and between us Gullhaven goes fishing.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "nets" }, text: "Hold this end. No, the other end." }, "Yes?"], options: [{ text: "What about Haldor?", goto: "haldor" }, { text: "What are those stones on your bench?", goto: "lessons" },
        { text: "What's the oddest thing you've had in a net?", if: { noQuest: "gullhaven_waystone" }, goto: "weight" },
        { text: "I have your pine resin.", if: { quest: ["gullhaven_waystone", "bring"], questReady: "gullhaven_waystone" }, goto: "weight_done" },
        { text: "What was it you wanted for that stone?", if: { quest: ["gullhaven_waystone", "bring"], lacks: "pine_resin" }, goto: "weight_remind" },
        { text: "Farewell." }] },
      weight: {
        say: "Haldor, but he'd only fallen in. No: a stone. Flat, with a gull cut in it, and it hums if I walk it up to the ring of rocks on the downs. Aelfwine says it's a waystone: carry it into any ring on the island and you're in ours. I'm always in ours. I'd sooner have pine resin; these nets rot as fast as I knot them. Six good lumps, and the stone's yours.",
        options: [{ text: "Six lumps of resin. Done.", do: { quest: ["gullhaven_waystone", "bring"] }, goto: "weight_remind" }, { text: "Not today.", goto: "hub" }],
      },
      weight_remind: { say: "Pine resin, six lumps. It's off the pines; there's plenty in the Saltwood. Wear old gloves. Then wear them for ever, because they won't come off.", options: [{ text: "Something else.", goto: "hub" }] },
      weight_done: {
        say: "Oh, that's lovely stuff. Smell it! Here's your stone. The ring's on the downs, north-east of the village. If you turn up in it at midnight, don't come knocking.",
        do: { take: ["pine_resin", 6], give: "gullhaven_waystone", quest: ["gullhaven_waystone", "done"], opinion: 15, xp: 40 },
        options: [{ text: "Thank you, Ysolde.", goto: "hub" }],
      },
      ...lessons("lessons", [{ if: { knows: ["gemcutting", true] }, text: "Still the beach ones. You know what I'm at now. Look at this: there's a red in it like Haldor's ears." }, "Off the beach. Jasper, mostly, and a bit of onyx. The sea does half the polishing and I do the rest, when there's no net to mend. I could show you."], [
        { skill: "gemcutting", ask: "Teach me to cut stones", price: 70, fixture: { item: "gem_table", ask: "Sell me a table to cut stones at", done: "Father made the frame. He makes everything like a boat, so it won't leak. Set it by a window, in a house of your own." }, done: "Wet it. Turn the wheel. Now hold the stone to it as if it were asleep and you didn't want to wake it. Half of them split at first. I threw mine back in the sea, so nobody saw." },
        { skill: "gemcutting", to: 6, from: 2, ask: "Show me how to spoil fewer", price: 120, if: { opinion: 5 }, done: "Listen to it. It hums when it's happy, and it ticks before it splits. When it ticks, stop. Turn it round and come at it from the other side." },
      ]),
      haldor: { say: "Haldor wants to go to sea and daren't tell his mother. I tell him he'd look well in oilskin, to watch him go red. He does go very red.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
