// Lambert, the last watchman of Hillcrest (int_hill_tower): keeps the night watch at the north
// gate, sleeps by day.

import type { PersonDef } from "../../talk";

export const lambert: PersonDef = {
  name: "Lambert",
  title: "watchman",
  fights: { rank: "fighter" },
  ties: [{ who: "edric", is: "his captain" }],
  looks: { kind: "townsman", variant: "green_black" },
  day: [
    { from: 2, at: "int_hill_tower/lambert_bed", sleep: true },
    { from: 11, at: "int_hill_tower/guardroom", doing: "home", wander: 1 },
    { from: 14, at: "hillcrest/crest", doing: "watch", wander: 2 },
    { from: 18, at: "hillcrest/gate", doing: "watch", wander: 2, acts: ["talk"] },
  ],
  asleep: ["...who goes... who..."],
  gifts: { love: ["herb_roast_meat", "jug_of_ale"], like: ["@drink", "@food"], dislike: ["@flowers"], hint: "an ale for the cold watch, and herb-roast meat." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Who goes... oh. Lambert, the watch. The night watch, mostly, since there's only two of us. Don't mind me if I yawn.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "All quiet. What is it?", options: [{ text: "What do you see from the gate?", goto: "see" }, { text: "All quiet?", if: { noQuest: "poppy_milk" }, goto: "poppy" }, { text: "I've brought poppy milk.", if: { quest: ["poppy_milk", "bring"], has: ["poppy_milk", 2] }, goto: "poppy_done" }, { text: "Farewell." }] },
      see: { say: "Downs. Sheep. Hobgoblins' fires on the north downs some nights, which means the sheep'll be fewer in the morning. Leofwine will tell you.", options: [{ text: "Something else.", goto: "hub" }] },
      poppy: { say: "Quiet. It's my shoulder that isn't: a hobgoblin arrow, ten years back, and it aches all night on the gate. Gisela says milk of the poppy, a drop, but she's none, and it's to be drawn from the heads between evening and early morning, by someone who knows how. The meadows are red with poppies. Two would do me the winter.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 9] }, do: { quest: ["poppy_milk", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 9] }, goto: "poppy_later" }, { text: "Not now.", goto: "hub" }] },
      poppy_later: { say: "You'd bleed the poppy dry and get nothing. That's a forager's trick, a good forager's.", options: [{ text: "Something else.", goto: "hub" }] },
      poppy_done: { say: "That's the stuff. Just a drop, Gisela says, and I'll mind her. Forty copper, and a jug for your trouble; I'm not allowed it on watch.", do: { take: ["poppy_milk", 2], quest: ["poppy_milk", "done"], coins: 40, give: ["jug_of_ale", 1], opinion: 20, xp: 37 }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
