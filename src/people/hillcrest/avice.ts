// Avice, Roger the butcher's wife (int_hill_butcher): makes the pies and sausages, and keeps an
// eye on every coming and going on the square.

import type { PersonDef } from "../../talk";

export const avice: PersonDef = {
  name: "Avice",
  title: "the butcher's wife",
  ties: [{ who: "roger", is: "husband" }, { who: "hal", is: "son" }, { who: "joan", is: "friend" }],
  looks: { kind: "market_woman", variant: "weld_sable" },
  day: [
    { from: 6, at: "int_hill_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "hillcrest/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 12, at: "int_hill_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_hill_butcher_upper/avice_bed", sleep: true },
  ],
  asleep: ["...sage and onion..."],
  gifts: { love: ["wedge_of_cheese"], like: ["@herbs", "@food"], dislike: ["@trophies"], hint: "a good cheese; herbs for her sausages." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Go away." },
      first: { say: "Avice; Roger's wife. I make the sausages, so if you've had one at the Rest, you've had mine.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "What's the news?", goto: "news" }, { text: "How's trade?", if: { noQuest: "mock_fowl" }, goto: "fowl" }, { text: "I've brought chicken-of-the-woods.", if: { quest: ["mock_fowl", "bring"], has: ["chicken_of_the_woods", 3] }, goto: "fowl_done" }, { text: "Farewell." }] },
      news: { say: [{ if: { world: "crown_bandits_broken" }, text: "They say you broke the Crown bandits under the Crowns! Edric's been buying drinks. Edric never buys drinks." }, "The Crown bandits killed two of the watch on the North Road. Edric's only got Lambert now, and a boy at the inn who wants to join."], options: [{ text: "Something else.", goto: "hub" }] },
      fowl: { say: "Fine, but for the fasting days, when Roger can't sell a scrap. My grandmother sold mock fowl on fasting days: chicken-of-the-woods, the yellow shelf off a dead oak, fried with herbs. Tastes like a hen; the priest can't object. Dead oaks in Hollin Wood, a few. Three shelves.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 5] }, do: { quest: ["mock_fowl", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 5] }, goto: "fowl_later" }, { text: "Not now.", goto: "hub" }] },
      fowl_later: { say: "You'll bring me a sulphur tuft and kill half the town. Learn your mushrooms first.", options: [{ text: "Something else.", goto: "hub" }] },
      fowl_done: { say: "Good thick shelves. Here's how it goes: torn, not cut, fried with a herb. Mock fowl. And a pie for you, a real one.", do: { take: ["chicken_of_the_woods", 3], quest: ["mock_fowl", "done"], recipe: "mock_fowl", give: ["mutton_pie", 1], opinion: 20, xp: 25 }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
