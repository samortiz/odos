// Eadric, fuller, Wulfrun the clothier's husband (int_hill_clothier): beats the new cloth in the
// fulling trough down by the stream, and comes home blue to the elbows.
// Built the trough, the sluice and half of Back Lane's floors: makes the player's buildings larger, and fits them out.

import type { PersonDef } from "../../talk";
import { WORK_OPTIONS, works } from "../works";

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
      hub: { say: [{ if: { at: "fulling" }, text: "Mind the splash." }, "Eh?"], options: [{ text: "Why are your arms blue?", goto: "blue" }, ...WORK_OPTIONS, { text: "Farewell." }] },
      ...works("eadric", {
        none: "I do. Built that trough. Built the sluice. Half the floors on Back Lane are mine. Dry work, building. I like it. Get a house and I'll build you some more of it.",
        which: "Dry work? Good. Which house?",
        what: "What's it to be?",
        larger: "Right. That's {days:larger}. Stay out till it's done. I'll go out the back way, so the front looks the same. Folk talk, else.",
        bed: "A bed. That's {days:bed}. Wulfrun'll want to sell you a blanket. Let her.",
        fixture: "I'll fetch it up. Takes {days:fixture}. Finds its own place, a thing like that. Goes where the floor's strong. No floor free, it goes in your store.",
      }),
      blue: { say: "Woad. Wulfrun dyes before I full. It washes out. In a year or two.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
