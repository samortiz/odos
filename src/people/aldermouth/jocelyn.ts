// Jocelyn, Eustace's journeyman shipwright (int_ald_boatyard): walks out with Avelina of the Anchor.
// Makes the player's buildings larger, and builds beds for them, to save up for a ship.

import type { PersonDef } from "../../talk";
import { WORK_OPTIONS, works } from "../works";

export const jocelyn: PersonDef = {
  name: "Jocelyn",
  title: "journeyman shipwright",
  ties: [{ who: "eustace", is: "master" }, { who: "avelina", is: "walks out with her" }],
  looks: { kind: "lad", variant: "woad_fair" },
  day: [
    { from: 6, at: "aldermouth/slip", doing: "slip", wander: 3, acts: ["work"] },
    { from: 12, at: "int_ald_boatyard/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/slip", doing: "slip", wander: 3, acts: ["work"] },
    { from: 18, at: "int_ald_inn/window_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_ald_boatyard/jocelyn_bed", sleep: true },
  ],
  asleep: ["...Avelina..."],
  gifts: { love: ["knotwork_ring"], like: ["@wood", "@drink"], dislike: ["@herbs"], hint: "a ring, for someone." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Jocelyn. Journeyman. One day I'll build a ship and sail Avelina from the Anchor to anywhere she likes. Until then I take on houses, for the money." }, "Yes?"],
        options: [...WORK_OPTIONS, { text: "Farewell." }],
      },
      ...works("jocelyn", {
        none: "Bigger rooms, and beds to go in them. A house is only a hull that stays put. Buy one, and come and find me.",
        which: [{ if: { at: "inn" }, text: "Now? Avelina's looking this way. Quickly, then: which house?" }, "It all goes toward the ship. Which house?"],
        what: "I can push the walls out at the back, where the street won't see, or build you a bunk. A ship's bunk, mind. Nobody falls out of mine.",
        larger: "Done, then. I'll need {days:larger}, and you out of the way. From the street you won't know I've been. Then you'll go in, and you will.",
        bed: "It'll be in place in {days:bed}. If it creaks, that's how you know it's alive.",
      }),
    },
  },
};
