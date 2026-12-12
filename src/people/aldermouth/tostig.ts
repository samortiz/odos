// Tostig, net-mender (int_ald_tostig): mends the harbour's nets on the shore, and remembers every storm.

import type { PersonDef } from "../../talk";

export const tostig: PersonDef = {
  name: "Tostig",
  title: "net-mender",
  ties: [{ who: "ysolde", is: "a fellow net-maker (in Gullhaven)" }],
  looks: { kind: "farmer", variant: "weld_brown" },
  day: [
    { from: 7, at: "aldermouth/harbour", doing: "nets", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ald_tostig/home", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/harbour", doing: "nets", wander: 2, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_tostig/home", doing: "home", wander: 0.5 },
    { from: 20, at: "int_ald_tostig/tostig_bed", sleep: true },
  ],
  asleep: ["...knot... the great storm..."],
  gifts: { love: ["loaded_trencher", "jug_of_ale"], like: ["@drink"], dislike: ["@flowers"], hint: "ale, and a loaded trencher." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Tostig. Nets. I remember the great storm, the winter the quay went under; want to hear about it? No? Nobody does." }, "Eh?"], options: [{ text: "Farewell." }] } } },
};
