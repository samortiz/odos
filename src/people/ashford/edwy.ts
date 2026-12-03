// Edwy, Hereward the boatman's son (int_ash_boatman): rows with his father, mends the boat of an
// evening, and is sweet on Wenna at the Ford House.

import type { PersonDef } from "../../talk";

export const edwy: PersonDef = {
  name: "Edwy",
  title: "the boatman's son",
  ties: [{ who: "hereward", is: "father" }, { who: "wenna", is: "sweetheart (he hasn't told her)" }],
  looks: { kind: "farmer", variant: "sanguine_black" },
  day: [
    { from: 6, at: "ashford/dock", doing: "boat", wander: 1.5, acts: ["work"] },
    { from: 12, at: "int_ash_boatman/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/dock", doing: "boat", wander: 1.5, acts: ["work"] },
    { from: 19, at: "ashford/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 21, at: "int_ash_boatman/edwy_bed", sleep: true },
  ],
  asleep: ["...Wenna... no, I was going to say..."],
  gifts: { love: ["knotwork_ring"], like: ["@fish", "@drink"], dislike: ["@herbs"], hint: "a ring. He'd never say who for." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Leave me alone." },
      first: { say: "Edwy. I row with Father. If you need taking across the lake, it's a penny each way.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "well" }, text: "I'm just... waiting. For the water. Not for anyone." }, "What?"],
        options: [{ text: "Waiting for Wenna?", if: { at: "well" }, goto: "wenna" }, { text: "Farewell." }],
      },
      wenna: {
        say: [
          { if: { opinion: 20 }, text: "...Is it that obvious? I've a copper ring saved for. Nearly. When I've the ring I'll ask. Don't tell her." },
          "Who told you that? Nobody's waiting for anybody.",
        ],
        do: { tastes: { love: ["knotwork_ring"] } },
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
