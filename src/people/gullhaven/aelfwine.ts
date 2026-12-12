// Aelfwine, the oldest fisherman in Gullhaven (int_gull_aelfwine): too old for the boats now,
// fishes from the west dock with a long line, and taught Ulf the sea. Knows Gull Point.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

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
      ...lessons("lessons", "The line? Ha. Ulf had it off me, and his father before him. A rod I can get you off Osmund's rack, if you've none. And if you know the way of it already, I can show you the sea's way, which is another thing.", [
        { skill: "fishing", ask: "Teach me to fish", price: 15, tool: { tool: "rod", item: "fishing_rod", with: 55, buy: "Buy a rod and learn" }, done: "Rod in your hand. Out past the shallows, from close to the bank or the dock's end. Watch the float: a bob is him tasting, leave it. When it goes under, or slides off, strike, and quick. Roach and flounder first; the cod and the conger come to patience." },
        { skill: "fishing", to: 10, from: 5, ask: "Show me the sea's way", price: 60, if: { opinion: 15 }, done: "Read the water, not the float. Where it's dark and slick there's depth; where the gulls sit, there's bait under them; where the tide turns, everything feeds. Fish the turn. ...There. Now you know what Ulf knows, near enough." },
      ]),
      cold: { say: "..." },
      first: { say: "Aelfwine. Sixty years on this water. Too old for the boats now; I fish off the dock and tell Ulf he's doing it wrong.", options: [{ text: "Tell me about the sea.", goto: "point" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "fishing" }, text: "Shh. Line's in." }, "Eh?"], options: [{ text: "Tell me about Gull Point.", goto: "point" }, { text: "Ragna's husband?", goto: "ragna" }, { text: "Will you teach me the line?", if: { at: ["fishing", "inn"] }, goto: "lessons" }, { text: "Farewell." }] },
      point: { say: "Gull Point, east along the coast: cliffs, and the downs over them, and below, the worst current on this shore. The gulls nest there in thousands. Good fishing off it, if you come home. Most do.", options: [{ text: "Something else.", goto: "hub" }] },
      ragna: { say: "Ivar. We fished together twenty years. He went out off the Point one spring when I'd a fever, and the current took him. That's why her Haldor's serving ale and not hauling nets. She's right, maybe. The sea doesn't care.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
