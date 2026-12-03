// Aelfwine, the oldest fisherman in Gullhaven (int_gull_aelfwine): too old for the boats now,
// fishes from the west dock with a long line, and taught Ulf the sea. Knows Gull Point.

import type { PersonDef } from "../../talk";

export const aelfwine: PersonDef = {
  name: "Aelfwine",
  title: "old fisherman",
  ties: [{ who: "ulf", is: "taught him the sea" }, { who: "ragna", is: "fished with her husband, who drowned" }],
  looks: { kind: "village_elder", variant: "woad" },
  day: [
    { from: 6, at: "gullhaven/dock_a", doing: "fishing", wander: 1, acts: ["work"] },
    { from: 12, at: "int_gull_aelfwine/home", doing: "home", wander: 0.5 },
    { from: 14, at: "gullhaven/dock_a", doing: "fishing", wander: 1, acts: ["work"] },
    { from: 18, at: "int_gull_tavern/fireside", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_gull_aelfwine/aelfwine_bed", sleep: true },
  ],
  asleep: ["...the Point... mind the Point..."],
  gifts: { love: ["fishermans_stew", "flask_of_mead"], like: ["@drink", "@fish"], dislike: ["@clothes"], hint: "a cup of mead, for an old man's bones, and a fisherman's stew like his wife made." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "..." },
      first: { say: "Aelfwine. Sixty years on this water. Too old for the boats now; I fish off the dock and tell Ulf he's doing it wrong.", options: [{ text: "Tell me about the sea.", goto: "point" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "fishing" }, text: "Shh. Line's in." }, "Eh?"], options: [{ text: "Tell me about Gull Point.", goto: "point" }, { text: "Ragna's husband?", goto: "ragna" }, { text: "Farewell." }] },
      point: { say: "Gull Point, east along the coast: cliffs, and the downs over them, and below, the worst current on this shore. The gulls nest there in thousands. Good fishing off it, if you come home. Most do.", options: [{ text: "Something else.", goto: "hub" }] },
      ragna: { say: "Ivar. We fished together twenty years. He went out off the Point one spring when I'd a fever, and the current took him. That's why her Haldor's serving ale and not hauling nets. She's right, maybe. The sea doesn't care.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
