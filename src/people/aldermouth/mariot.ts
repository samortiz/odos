// Mariot, Gerard the fisherman's wife (int_ald_gerard): guts the catch and mends the sails.

import type { PersonDef } from "../../talk";

export const mariot: PersonDef = {
  name: "Mariot",
  title: "the fisherman's wife",
  ties: [{ who: "gerard", is: "husband" }, { who: "margery", is: "friend" }],
  looks: { kind: "village_maid", variant: "tawny_brown" },
  day: [
    { from: 6, at: "int_ald_gerard/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/harbour", doing: "harbour", wander: 3, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_gerard/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_gerard/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_gerard/mariot_bed", sleep: true },
  ],
  asleep: ["...sea's up..."],
  gifts: { love: ["@flowers"], like: ["@food"], dislike: ["@fish"], hint: "flowers; she sees enough fish." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Mariot; Gerard's wife. He doesn't talk; I do it for both of us." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
