// Oswin, Gisela's old father (int_hill_apothecary): learned the craft in Aldermouth alongside
// Elfric of Ashford, fifty years ago; nearly blind now. Sits in the back and corrects his daughter.
// His winter cough is the quest "iceland_moss".

import type { PersonDef } from "../../talk";

export const oswin: PersonDef = {
  name: "Oswin",
  title: "old apothecary",
  fights: { arm: "magic" },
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
      hub: { say: [{ if: { quest: ["brood_mothers_eye", "done"] }, text: "I can see you now! Some of you. You've a kind face, or a blur that looks like one." }, "Eh? Who's there?"], options: [{ text: "Do you know Elfric of Ashford?", goto: "elfric" }, { text: "That's a bad cough.", if: { noQuest: "iceland_moss" }, goto: "cough" }, { text: "I've brought Iceland moss.", if: { quest: ["iceland_moss", "bring"], has: ["iceland_moss", 4] }, goto: "cough_done" }, { text: "Farewell." }] },
      cough: {
        say: "Since the first snow. Gisela gives me honey. Honey! It wants Iceland moss, that you steep till the bitter's gone and boil to a jelly. It grows on the Greyspine's stony foot and nowhere else: round Cold Tarn, above Rushmere Fen, and by the Pass. Brown, crisp, looks like something swept off a floor. Four pieces. She won't go, she says I'm not dying.",
        options: [
          { text: "I'll find you four.", if: { skill: ["foraging", 4] }, do: { quest: ["iceland_moss", "bring"] }, goto: "hub" },
          { text: "I'll find you four.", if: { skillUnder: ["foraging", 4] }, goto: "cough_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      cough_later: { say: "You? You'd bring me something swept off a floor. Learn your hedges first, and come back. I'll still be coughing.", options: [{ text: "Something else.", goto: "hub" }] },
      cough_done: {
        say: "Give it here. Yes. Smell that? No, nor can anyone, that's how you know it. Gisela, put the pot on! Now, you: with something else off the stone, and any green herb, this breaks a fever as nothing else will. Aelred's own way. Write it down, I shan't say it twice.",
        do: { take: ["iceland_moss", 4], quest: ["iceland_moss", "done"], recipe: "potion_cooling_regular_2", coins: 25, opinion: 20, xp: 30 },
        options: [{ text: "Get well, Oswin.", goto: "hub" }],
      },
      elfric: { say: "Elfric! We learned together under old Master Aelred in Aldermouth. He was the clever one and I was the careful one. I've outlived three of his rivals. Tell him I said his hand's still too heavy with the poppy.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
