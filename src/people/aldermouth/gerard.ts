// Gerard, fisherman west of Bridge Street (int_ald_gerard), with his wife Mariot.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const gerard: PersonDef = {
  name: "Gerard",
  title: "fisherman",
  ties: [{ who: "mariot", is: "wife" }, { who: "sweyn", is: "fishes with him" }],
  looks: { kind: "labourer", variant: "woad_dark" },
  day: [
    { from: 5, at: "aldermouth/dock_b", doing: "boats", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ald_gerard/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/dock_a", doing: "boats", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ald_inn/door_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_gerard/gerard_bed", sleep: true },
  ],
  asleep: ["...haul..."],
  gifts: { love: ["baked_fish_with_herbs", "flask_of_mead"], like: ["@drink", "@fish"], dislike: ["@flowers"], hint: "drink, and fish baked with herbs." },
  talk: { start: [{ goto: "hub" }], nodes: {
      ...lessons("lessons", "Fish? Off the quay, with a rod? Children do it. Still, there's a right way. I'll show you the first, and if you know that already, the deep-water way.", [
        { skill: "fishing", ask: "Teach me to fish", price: 15, tool: { tool: "rod", item: "fishing_rod", with: 55, buy: "Buy a rod and learn" }, done: "Cast out past the weed, watch the float, strike when it goes under and not before. Most of fishing is not striking." },
        { skill: "fishing", to: 15, from: 8, ask: "Teach me the deep-water way", price: 120, if: { opinion: 15 }, done: "Heavier line, longer cast, and the patience of a heron. The big ones lie deep and come up at first light and last. Fish the edge of the dark water. That's all my father knew, and he died rich in fish." },
      ]),
      hub: { say: [{ if: { met: false }, text: "Gerard. Fisherman. Not much to say. Fish don't talk, and I've got out of the habit." }, "Eh?"], options: [{ text: "Will you teach me to fish?", if: { at: "boats" }, goto: "lessons" }, { text: "Farewell." }] } } },
};
