// Ordric, thatcher (int_ash_thatcher): cuts reed on the shore of Wend Lake of a morning and
// thatches roofs in the afternoon. Married to Wynn.

import type { PersonDef } from "../../talk";

export const ordric: PersonDef = {
  name: "Ordric",
  title: "thatcher",
  ties: [{ who: "wynn", is: "wife" }, { who: "brand", is: "works beside him (stone below, reed above)" }],
  looks: { kind: "labourer", variant: "grey_chestnut" },
  day: [
    { from: 6, at: "ashford/reeds", doing: "reeds", wander: 3, acts: ["work"] },
    { from: 12, at: "int_ash_thatcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/thatching", doing: "thatching", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ash_inn/window_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ash_thatcher/ordric_bed", sleep: true },
  ],
  asleep: ["...lay it thick... thick at the eaves..."],
  gifts: { love: ["leather_gloves"], like: ["@drink", "@food"], dislike: ["@trinkets"], hint: "good gloves; reed cuts the hands to ribbons." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Clear off." },
      first: {
        say: "Ordric. Thatcher. Half the roofs on the lake road are mine. The reed comes off the lake: best water reed this side of the Sallows.",
        options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "reeds" }, text: "Mind the sickle." }, "What is it?"],
        options: [
          { text: "How's the reed this year?", goto: "reed" },
          { text: "You look worn out.", if: { noQuest: "sallows_valerian" }, goto: "sleep" },
          { text: "I've brought valerian root.", if: { quest: ["sallows_valerian", "bring"], has: ["valerian_root", 3] }, goto: "sleep_done" },
          { text: "Farewell." },
        ],
      },
      sleep: {
        say: "Haven't slept a night through since the winter. It's the hands: they ache in the dark like they've been in the lake all day. Ebba says valerian root, boiled, and stinks like old boots but you sleep. It grows in the Sallows, south of the lake, and hardly anywhere else. Where the toads are. You need to know your plants to dig the right root, too; there's a deal of things in a marsh that look like it.",
        options: [
          { text: "I'll dig you some.", if: { skill: ["foraging", 4] }, do: { quest: ["sallows_valerian", "bring"] }, goto: "hub" },
          { text: "I'll dig you some.", if: { skillUnder: ["foraging", 4] }, goto: "sleep_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      sleep_later: { say: "And come back with hemlock, and I sleep for good? No thanks. Learn your plants first.", options: [{ text: "Something else.", goto: "hub" }] },
      sleep_done: {
        say: "That's it, that's the stink. Ebba'll boil it for me. Thirty copper, and if I sleep tonight I'll thatch your roof for nothing, if you ever have one.",
        do: { take: ["valerian_root", 3], quest: ["sallows_valerian", "done"], coins: 30, opinion: 20, xp: 20 },
        options: [{ text: "Sleep well.", goto: "hub" }],
      },
      reed: {
        say: "Good, near the town. The best's in the Sallows, but there's toads there the size of a pig now, and I'm not getting eaten for a bundle of reed. My hands are cut to ribbons as it is.",
        do: { tastes: { love: ["leather_gloves"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
