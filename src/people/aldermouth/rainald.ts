// Rainald, tailor, Amice the clothier's husband (int_ald_clothier). Makes
// clothes up out of cloth the player brings (data/tailoring.ts).

import type { PersonDef } from "../../talk";
import { TAILORED } from "../../data/tailoring";
import { tailoring } from "../tailor";

export const rainald: PersonDef = {
  name: "Rainald",
  title: "tailor",
  ties: [{ who: "amice", is: "wife" }],
  looks: { kind: "townsman", variant: "sky_chestnut" },
  day: [
    { from: 7, at: "int_ald_clothier/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 12, at: "int_ald_clothier/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_clothier/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 18, at: "aldermouth/quay", doing: "quay", wander: 3 },
    { from: 21, at: "int_ald_clothier_upper/rainald_bed", sleep: true },
  ],
  asleep: ["...a span and a half at the shoulder..."],
  gifts: { love: ["madder_hose"], like: ["@clothes"], dislike: ["@hides"], hint: "fine hose." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { goto: "hub" }],
    nodes: {
      ...tailoring(TAILORED, {
        which: "Amice sells what's on the shelf. I make what isn't. Bring me the cloth yourself and it costs you less than hers, and it'll fit. What's it to be?",
        done: "There. Turn round. Lift your arm. ...Well, that's annoying. I can't find anything wrong with it.",
      }),
      cold: { say: "I've no thread your colour." },
      hub: {
        say: [{ if: { met: false }, text: "Rainald, tailor. Hold still. No, I'm only measuring you with my eye. Professional habit." }, "Hm?"],
        options: [
          { text: "Can you make me something?", if: { at: "home" }, goto: "tailor" },
          { text: "Can you make me something?", if: { at: "quay" }, goto: "shut" },
          { text: "Farewell." },
        ],
      },
      shut: { say: "Out here, in this wind, with no chalk? Come to Amice's shop by day. I'm at the back of it, being useful.", options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }] },
    },
  },
};
