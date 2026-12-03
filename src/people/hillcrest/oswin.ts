// Oswin, Gisela's old father (int_hill_apothecary): learned the craft in Aldermouth alongside
// Elfric of Ashford, fifty years ago; nearly blind now. Sits in the back and corrects his daughter.

import type { PersonDef } from "../../talk";

export const oswin: PersonDef = {
  name: "Oswin",
  title: "old apothecary",
  ties: [{ who: "gisela", is: "daughter" }, { who: "elfric", is: "fellow-pupil in Aldermouth, long ago" }],
  looks: { kind: "village_elder", variant: "tawny_grey" },
  day: [
    { from: 8, at: "int_hill_apothecary/home", doing: "home", wander: 0.5 },
    { from: 12, at: "int_hill_apothecary/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "int_hill_apothecary/home", doing: "home", wander: 0.5 },
    { from: 17, at: "int_hill_inn/long_table_c", doing: "inn", sit: true, acts: ["talk"] },
    { from: 20, at: "int_hill_apothecary_upper/oswin_bed", sleep: true },
  ],
  asleep: ["...Elfric, you've measured it wrong again..."],
  gifts: { love: ["brood_mothers_eye"], like: ["@herbs"], dislike: ["@weapons"], hint: "what might mend his eyes." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Who's that? Come closer. Oswin. I was the apothecary here before my girl. I can't see you, but I can smell rue on you. You've been in the hedges.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { quest: ["brood_mothers_eye", "done"] }, text: "I can see you now! Some of you. You've a kind face, or a blur that looks like one." }, "Eh? Who's there?"], options: [{ text: "Do you know Elfric of Ashford?", goto: "elfric" }, { text: "Farewell." }] },
      elfric: { say: "Elfric! We learned together under old Master Aelred in Aldermouth. He was the clever one and I was the careful one. I've outlived three of his rivals. Tell him I said his hand's still too heavy with the poppy.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
