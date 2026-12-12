// Cuthred, drover (int_hill_drover): drives the downs' sheep down the Hill Road to Ashford's
// butcher and back, every week the road allows. Married to Alys, with a girl, Nell.

import type { PersonDef } from "../../talk";

export const cuthred: PersonDef = {
  name: "Cuthred",
  title: "drover",
  ties: [{ who: "alys", is: "wife" }, { who: "nell", is: "daughter" }, { who: "hamo", is: "sells him sheep (the butcher, in Ashford)" }, { who: "roger", is: "sells him beasts" }],
  looks: { kind: "labourer", variant: "green_black" },
  day: [
    { from: 5, at: "hillcrest/drove_yard", doing: "droving", wander: 3, acts: ["work", "talk"] },
    { from: 12, at: "int_hill_drover/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/drove_yard", doing: "droving", wander: 3, acts: ["work"] },
    { from: 18, at: "int_hill_inn/bar_a", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_hill_drover/cuthred_bed", sleep: true },
  ],
  asleep: ["...hup, hup..."],
  gifts: { love: ["riding_boots"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "good boots for the road." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Get out of my yard." },
      first: { say: "Cuthred. Drover. I take the downs' sheep down the Hill Road to Hamo in Ashford, when the brigands let me.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "droving" }, text: "Count them for me. No, twice." }, "What is it?"], options: [{ text: "How's the Hill Road?", goto: "road" }, { text: "Farewell." }] },
      road: { say: [{ if: { world: "hill_road_cleared" }, text: "Clear, since you dealt with them. I lost no sheep last drove." }, "Brigands by the fen. Wolves in Hollin Wood. I drive at a run past both, and lose a sheep a trip anyway."], options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
