// Peter, watchman of the harbour watch (int_ald_watch): the night watch.

import type { PersonDef } from "../../talk";

export const peter: PersonDef = {
  name: "Peter",
  title: "watchman",
  fights: { rank: "fighter" },
  ties: [{ who: "wymar", is: "his sergeant" }],
  looks: { kind: "townsman", variant: "sable_fair" },
  day: [
    { from: 3, at: "int_ald_watch/peter_bed", sleep: true },
    { from: 11, at: "int_ald_watch/guardroom", doing: "home", wander: 1 },
    { from: 15, at: "aldermouth/harbour", doing: "watch", wander: 3 },
    { from: 19, at: "aldermouth/gate", doing: "watch", wander: 2, acts: ["talk"] },
  ],
  asleep: ["...all's well..."],
  gifts: { love: ["herb_roast_meat", "jug_of_ale"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "an ale for the night watch, and herb-roast meat." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Peter, the watch. The night watch. All's well. Mostly." }, "All's well."], options: [{ text: "Farewell." }] } } },
};
