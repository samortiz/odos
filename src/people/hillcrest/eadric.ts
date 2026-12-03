// Eadric, fuller, Wulfrun the clothier's husband (int_hill_clothier): beats the new cloth in the
// fulling trough down by the stream, and comes home blue to the elbows.

import type { PersonDef } from "../../talk";

export const eadric: PersonDef = {
  name: "Eadric",
  title: "fuller",
  ties: [{ who: "wulfrun", is: "wife" }],
  looks: { kind: "farmer", variant: "weld" },
  day: [
    { from: 7, at: "hillcrest/fulling", doing: "fulling", wander: 2, acts: ["work"] },
    { from: 12, at: "int_hill_clothier/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/fulling", doing: "fulling", wander: 2, acts: ["work"] },
    { from: 18, at: "int_hill_inn/middle_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_hill_clothier_upper/eadric_bed", sleep: true },
  ],
  asleep: ["...tread it... tread it..."],
  gifts: { love: ["jug_of_ale"], like: ["@drink", "@food"], dislike: ["@clothes"], hint: "an ale at the end of a wet day." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Eadric. Fuller. I tread Wulfrun's cloth in the trough till it's thick enough to stop the wind. Wet work. Cold work. Then I drink.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "fulling" }, text: "Mind the splash." }, "Eh?"], options: [{ text: "Why are your arms blue?", goto: "blue" }, { text: "Farewell." }] },
      blue: { say: "Woad. Wulfrun dyes before I full. It washes out. In a year or two.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
