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
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Peter, the watch. The night watch. All's well. Mostly." }, "All's well."], options: [{ text: "What's under the grate by the river?", goto: "sewers" }, { text: "Farewell." }] },
    sewers: { say: [{ if: { world: "old_works_read" }, text: "A lock, Aldwin says. Somebody built it to keep something in. I'm the night watch, and I'd sooner he'd kept that to himself." }, { if: { sewer: 25 }, text: "You'd know better than me, by all accounts. Five-and-twenty down! I only stand on it." }, { if: { sewer: 10 }, text: "Ten levels, they say you've been. I've heard it at night, you know, when it's quiet. Grinding. That's not water." }, "The sewers. It's my job to see nobody falls in. It's a curse, they say: the old earl walled a man up down there, and he goes round moving the walls to find the way out. Nothing's ever where it was. I've not looked."], options: [{ text: "Something else.", goto: "hub" }] }, } },
};
