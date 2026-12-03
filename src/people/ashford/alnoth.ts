// Alnoth, Gytha's man, who fishes Wend Lake from the dock below the lake road. Nephew of Edwin,
// the old fisherman of Ashford Vale. Afraid of the toads in the Sallows, and won't admit it.

import type { PersonDef } from "../../talk";

export const alnoth: PersonDef = {
  name: "Alnoth",
  title: "fisherman",
  ties: [{ who: "gytha", is: "wife" }, { who: "edwin", is: "uncle (taught him to fish)" }, { who: "hereward", is: "friend" }],
  looks: { kind: "farmer", variant: "sky_red" },
  day: [
    { from: 5, at: "ashford/dock", doing: "fishing", wander: 1, acts: ["work"] },
    { from: 12, at: "int_ash_fishmonger/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/dock_b", doing: "fishing", wander: 1, acts: ["work"] },
    { from: 18, at: "int_ash_inn/door_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ash_fishmonger/alnoth_bed", sleep: true },
  ],
  asleep: ["...it's a big one... a big..."],
  gifts: { love: ["fishing_rod"], like: ["@drink", "@fish"], dislike: ["mire_toad_skin", "toad_legs"], hint: "drink, and fishing tackle. Nothing from a toad." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Mind your own business." },
      first: {
        say: [
          { if: { at: "fishing" }, text: "Shh, you'll scare them. Alnoth. I fish the lake. My uncle Edwin fishes the lake up in the vale, and thinks he taught me everything." },
          "Alnoth. Gytha's man. I fish.",
        ],
        options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "fishing" }, text: "Nothing biting. Nothing's bitten since Michaelmas." }, "What is it?"],
        options: [{ text: "What's in Wend Lake?", goto: "mere" }, { text: "Why not the Sallows?", goto: "sallows" }, { text: "Farewell." }],
      },
      mere: {
        say: "Bream and tench in the shallows, perch, pike out deep. Eels in the reeds, though Leof says they're his. The good water's the Sallows, south, but...",
        options: [{ text: "But?", goto: "sallows" }],
      },
      sallows: {
        say: [
          { if: { world: "sallows_toads_killed" }, text: "I went back! The toads keep to the deep marsh now. Gytha says it was you. Thank you, though I'd have managed." },
          "Toads. Mire toads, big as a pig, with tongues like a coachman's whip. One had me by the boot. I'm not afraid of them. I just don't go there.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
