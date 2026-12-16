// Edwy, Hereward the boatman's son (int_ash_boatman): rows with his father, mends the boat of an
// evening, and is sweet on Wenna at the Ford House.

import type { PersonDef } from "../../talk";

export const edwy: PersonDef = {
  name: "Edwy",
  title: "the boatman's son",
  ties: [{ who: "hereward", is: "father" }, { who: "wenna", is: "sweetheart (he hasn't told her)" }],
  looks: { kind: "lad", variant: "green_red" },
  day: [
    { from: 6, at: "ashford/dock", doing: "boat", wander: 1.5, acts: ["work"] },
    { from: 12, at: "int_ash_boatman/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/dock", doing: "boat", wander: 1.5, acts: ["work"] },
    { from: 19, at: "ashford/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 21, at: "int_ash_boatman/edwy_bed", sleep: true },
  ],
  asleep: ["...Wenna... no, I was going to say..."],
  gifts: { love: ["knotwork_ring"], like: ["@fish", "@drink"], dislike: ["@herbs"], hint: "a ring. He'd never say who for." },
  work: {
    level: 2, skills: { fishing: 3, staff: 3, toughness: 2, cooking: 2, woodcutting: 1 }, kin: "hereward", mourned: { hereward: 30, wenna: 20 },
    say: {
      ask: "Work that isn't Father's boat? What does it pay? ...{pay} a day'd do it. I could have the ring by harvest. If I drown, {wergild} to Father, and don't let him say he told me so.",
      cool: "For you? I hardly know you. And I'd have to tell Father, and he'd go on about it as far as the other bank.",
      sore: "I rowed out on the strength of your word once. I had to row back on my own.",
      hired: "Right! I'll tell Father. No, I'll tell him from the road. ...Should I tell Wenna? I'll just walk past.",
      home: "Anything going? I'm better if I'm doing something.",
      glad: "Good to see you. I've been putting by. I've worked it out on the wall, look, behind the door.",
      owed: "It's {owed}. I wouldn't ask, only I'm saving for something. It doesn't matter what.",
      paid: "Thank you. That's nearly... that's nearly enough. For the thing.",
      lot: "It's good, having a floor that keeps still.",
      low: "I left the lake for this. I think about that at night.",
      other: "Go on. If it's about Wenna, it isn't.",
      out: "{errand}. I said I'd row, but there's no boat in it.",
      pack: "{have} got {pack}. Father'd say he's had more out of the bilge.",
      recalled: "Home it is. I'll take the heavy end.",
      gone: "Oh. Well, the boat'll be wanting caulking. It's always wanting caulking.",
    },
    family: {
      hired: "So he tells me. From the far side of the lake, shouting. I row alone now. I talk to the oar. It's a better listener than he was.",
      owed: "He went into your house and not into my boat. {fallen}. It's {wergild} they say he's worth, with what you owed him. I'd sooner have had him late for supper.",
      paid: "That's that, then. He was saving for a ring, did you know? He thought I didn't.",
    },
  },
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
