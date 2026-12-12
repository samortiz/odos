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
        options: [{ text: "How's the reed this year?", goto: "reed" }, { text: "Farewell." }],
      },
      reed: {
        say: "Good, near the town. The best's in the Sallows, but there's toads there the size of a pig now, and I'm not getting eaten for a bundle of reed. My hands are cut to ribbons as it is.",
        do: { tastes: { love: ["leather_gloves"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
