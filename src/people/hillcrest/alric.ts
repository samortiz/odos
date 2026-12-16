// Alric, Swithun and Elfleda's son, serving at the Shepherd's Rest (int_hill_inn) of an evening and all
// night, when he lets the spare bed; he sleeps the morning. Wants to join the town watch, like his hero Captain Edric.

import type { PersonDef } from "../../talk";
import { nightNodes, nightOptions, type NightTerms } from "../inn";
import { INN } from "./swithun";

const NIGHT: NightTerms = {
  at: "serving", ale: INN.ale, bed: INN.bed,
  say: {
    ale: ["Downs ale. I'm on till the cock crows."],
    bed: [{ if: { opinion: 40 }, text: "The bed by the window, and no charge. Father'd have my ears if I took your money." }, "The spare by the window, upstairs. You pay the once, and it's yours whenever you're in Hillcrest."],
    let: ["Up the stair in the corner, by the window. I'll keep the watch down here."],
    abed: ["By the window, up the stair. Nobody's been in it. I'd have seen."],
  },
};

export const alric: PersonDef = {
  name: "Alric",
  title: "serving at the Shepherd's Rest",
  ties: [{ who: "swithun", is: "father" }, { who: "elfleda", is: "mother" }, { who: "edric", is: "hero" }],
  looks: { kind: "farmer", variant: "sanguine_black" },
  day: [
    { from: 7, at: "int_hill_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 8, at: "int_hill_inn_chambers/alric_bed", sleep: true },
    { from: 14, at: "hillcrest/crest", doing: "crest", wander: 2, acts: ["talk"] },
    { from: 16, at: "int_hill_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 23, at: "int_hill_inn/bar", doing: "serving", wander: 0.8, acts: ["work", "talk"] },
  ],
  lets: "int_hill_inn_chambers/spare_bed",
  asleep: ["...halt, who goes there..."],
  gifts: { love: ["kettle_hat"], like: ["@weapons", "@armour"], dislike: ["@flowers"], hint: "a soldier's kit; a kettle hat." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Father says not to serve you." },
      first: { say: "Alric. I serve, for now. When I'm sixteen I'm joining the watch, under Captain Edric. He's killed bandits. Real ones.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "crest" }, text: "Watching for the watch. Don't tell Father." }, { if: { hour: [23, 7], at: "serving" }, text: "Halt, who goes there? ...I have the night watch. Well, the bar. What'll it be?" }, "What'll it be?"], options: [...nightOptions(NIGHT), { text: "Why the watch?", goto: "watch" }, { text: "Farewell." }] },
      ...nightNodes(NIGHT),
      watch: { say: "Someone's got to keep the Crown bandits off the town. Edric's only got Lambert, since two of the watch were killed. They need men. Father says they need ale-boys more.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
