// Leof, eel-catcher (int_ash_eel): sets willow traps in the reeds where the Wend River runs into
// Wend Lake, sells his eels to Gytha, and keeps to himself.

import type { PersonDef } from "../../talk";

export const leof: PersonDef = {
  name: "Leof",
  title: "eel-catcher",
  ties: [{ who: "gytha", is: "sells her his eels" }, { who: "alnoth", is: "says the eels are his, not Alnoth's" }],
  looks: { kind: "farmer", variant: "grey_black" },
  day: [
    { from: 5, at: "ashford/eel_traps", doing: "traps", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ash_eel/home", doing: "home", wander: 0.5 },
    { from: 14, at: "ashford/eel_traps", doing: "traps", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ash_inn/door_table_b", doing: "inn", sit: true },
    { from: 21, at: "int_ash_eel/leof_bed", sleep: true },
  ],
  asleep: ["...mine... the eels are mine..."],
  gifts: { love: ["eel"], like: ["@drink"], dislike: ["@clothes"], hint: "an eel. He won't say no to an eel." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "..." },
      first: { say: "Leof. Eels. Don't touch the traps.", options: [{ text: "I won't.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { opinion: 20 }, text: "Oh. You. Sit, if you like. Quiet, mind." }, "What?"], options: [{ text: "Any eels?", goto: "eels" }, { text: "Farewell." }] },
      eels: { say: "Some. Where the Wend River runs into the lake, in the reeds, at night. Alnoth says they're his. They're not. They're mine. Gytha pays the same either way.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
