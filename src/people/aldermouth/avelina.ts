// Avelina, Fulk and Petronel's daughter, serving at the Anchor (int_ald_inn) of an evening and all
// night, when she lets the spare bed; she sleeps the morning. Wants to sail.

import type { PersonDef } from "../../talk";
import { nightNodes, nightOptions, type NightTerms } from "../inn";
import { INN } from "./fulk";

const NIGHT: NightTerms = {
  at: "serving", ale: INN.ale, bed: INN.bed,
  say: {
    ale: ["Here. The last of the crews left me some, for once."],
    bed: [{ if: { opinion: 40 }, text: "The bed by the window, and nothing to pay. Father's fond of you." }, "The spare by the window, upstairs. Pay once and it's yours, any night you're in port."],
    let: ["Up the stair in the corner, by the window. You can see the masts from it, when there's a moon."],
    abed: ["By the window, up the stair. Kept for you."],
  },
};

export const avelina: PersonDef = {
  name: "Avelina",
  title: "serving at the Anchor",
  ties: [{ who: "fulk", is: "father" }, { who: "petronel", is: "mother" }, { who: "jocelyn", is: "walks out with him" }],
  looks: { kind: "village_maid", variant: "woad_fair" },
  day: [
    { from: 7, at: "int_ald_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 8, at: "int_ald_inn_chambers/avelina_bed", sleep: true },
    { from: 14, at: "aldermouth/harbour", doing: "harbour", wander: 3, acts: ["talk"] },
    { from: 16, at: "int_ald_inn/serving", wander: 2, acts: ["work", "talk"] },
    { from: 23, at: "int_ald_inn/bar", doing: "serving", wander: 0.8, acts: ["work", "talk"] },
  ],
  lets: "int_ald_inn_chambers/spare_bed",
  asleep: ["...sails... south..."],
  gifts: { love: ["bramble_jelly", "knotwork_ring"], like: ["@trinkets", "@flowers"], dislike: ["@fish"], hint: "a trinket, or bramble jelly." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Avelina. I serve, but I watch the ships. One day I'll be on one.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "harbour" }, text: "That's the Kittiwake, in from Gullhaven. Isn't she lovely?" }, { if: { hour: [23, 7], at: "serving" }, text: "Ships come in on the tide, not by the bell, so somebody sits up. What'll it be? Ale, or a bed?" }, "What'll it be?"], options: [...nightOptions(NIGHT), { text: "Farewell." }] },
      ...nightNodes(NIGHT),
    },
  },
};
