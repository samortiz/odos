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
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Mariot; Gerard's wife. He doesn't talk; I do it for both of us." }, "Yes?"], options: [{ text: "Gerard's not talking again?", if: { noQuest: "witchwood" }, goto: "witch" }, { text: "I've brought a witchwood twig.", if: { quest: ["witchwood", "bring"], has: ["witchwood_twig", 1] }, goto: "witch_done" }, { text: "Farewell." }] },
    witch: { say: "Gerard's never talking. It's the boat: two men off the quay drowned this year, and he's put out every day in a boat with nothing on her bow. My mother nailed witchwood on my father's: a rowan twig, but not any twig; the old wood, the one with the red heart. Rowans grow about the fields and along the rivers. I can't tell one twig from another. Can you?", options: [{ text: "I'll find one.", if: { skill: ["foraging", 8] }, do: { quest: ["witchwood", "bring"] }, goto: "hub" }, { text: "I'll find one.", if: { skillUnder: ["foraging", 8] }, goto: "witch_later" }, { text: "Not now.", goto: "hub" }] },
    witch_later: { say: "Not yet, you can't. You'd bring me any old stick and the sea would know. Learn the woods.", options: [{ text: "Something else.", goto: "hub" }] },
    witch_done: { say: "That's it, red to the heart. Gerard'll grumble and nail it up all the same. Forty copper, and two of the smoked eels from the rack.", do: { take: ["witchwood_twig", 1], quest: ["witchwood", "done"], coins: 40, give: ["smoked_eel", 2], opinion: 20, xp: 34 }, options: [{ text: "Something else.", goto: "hub" }] },
  } },
};
