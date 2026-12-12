// Lambert, the last watchman of Hillcrest (int_hill_tower): keeps the night watch at the north
// gate, sleeps by day.

import type { PersonDef } from "../../talk";

export const lambert: PersonDef = {
  name: "Lambert",
  title: "watchman",
  ties: [{ who: "edric", is: "his captain" }],
  looks: { kind: "townsman", variant: "green_black" },
  day: [
    { from: 2, at: "int_hill_tower/lambert_bed", sleep: true },
    { from: 11, at: "int_hill_tower/guardroom", doing: "home", wander: 1 },
    { from: 14, at: "hillcrest/crest", doing: "watch", wander: 2 },
    { from: 18, at: "hillcrest/gate", doing: "watch", wander: 2, acts: ["talk"] },
  ],
  asleep: ["...who goes... who..."],
  gifts: { love: ["herb_roast_meat", "jug_of_ale"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "an ale for the cold watch, and herb-roast meat." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Who goes... oh. Lambert, the watch. The night watch, mostly, since there's only two of us. Don't mind me if I yawn.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "All quiet. What is it?", options: [{ text: "What do you see from the gate?", goto: "see" }, { text: "Farewell." }] },
      see: { say: "Downs. Sheep. Hobgoblins' fires on the north downs some nights, which means the sheep'll be fewer in the morning. Leofwine will tell you.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
