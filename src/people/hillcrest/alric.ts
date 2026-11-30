// Alric, Swithun and Elfleda's son, serving at the Shepherd's Rest (int_hill_inn). Wants to join
// the town watch, like his hero Captain Edric.

import type { PersonDef } from "../../talk";

export const alric: PersonDef = {
  name: "Alric",
  title: "serving at the Shepherd's Rest",
  ties: [{ who: "swithun", is: "father" }, { who: "elfleda", is: "mother" }, { who: "edric", is: "hero" }],
  looks: { kind: "farmer", variant: "sanguine_black" },
  day: [
    { from: 8, at: "int_hill_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 13, at: "hillcrest/crest", doing: "crest", wander: 2, acts: ["talk"] },
    { from: 15, at: "int_hill_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 23, at: "int_hill_inn_chambers/alric_bed", sleep: true },
  ],
  asleep: ["...halt, who goes there..."],
  gifts: { love: ["kettle_hat"], like: ["@weapons", "@armour"], dislike: ["@flowers"], hint: "a soldier's kit; a kettle hat." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Father says not to serve you." },
      first: { say: "Alric. I serve, for now. When I'm sixteen I'm joining the watch, under Captain Edric. He's killed bandits. Real ones.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "crest" }, text: "Watching for the watch. Don't tell Father." }, "What'll it be?"], options: [{ text: "Why the watch?", goto: "watch" }, { text: "Farewell." }] },
      watch: { say: "Someone's got to keep the Crown bandits off the town. Edric's only got Lambert, since two of the watch were killed. They need men. Father says they need ale-boys more.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
