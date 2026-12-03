// Ebba, an old widow on Ford Lane (int_ash_ebba): hedge-wise, gives cures away for a pot of honey
// (to Elfric's irritation), and knows the old lore of what grows: tells the signs of two virtues.
// Raises her grandson Tobin.

import type { PersonDef } from "../../talk";

export const ebba: PersonDef = {
  name: "Ebba",
  title: "a wise old widow",
  ties: [{ who: "tobin", is: "grandson" }, { who: "agatha", is: "old friend and rival (the herbwife, in Gullhaven)" }, { who: "elfric", is: "rival (he says her cures are moonshine)" }],
  looks: { kind: "goodwife", variant: "murrey_grey" },
  day: [
    { from: 7, at: "int_ash_ebba/hearth", doing: "home", sit: true },
    { from: 10, at: "ashford/ebba_door", doing: "door", wander: 1 },
    { from: 12, at: "int_ash_ebba/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "ashford/square", wander: 3, acts: ["talk"] },
    { from: 16, at: "int_ash_ebba/hearth", doing: "home", sit: true },
    { from: 20, at: "int_ash_ebba/ebba_bed", sleep: true },
  ],
  asleep: ["...a storm coming... I said..."],
  gifts: { love: ["@berries", "honey_fungus"], like: ["@herbs", "@flowers", "flask_of_mead"], dislike: ["@weapons"], hint: "something sweet, berries above all, and herbs." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I see what you are. Go." },
      first: {
        say: "Come here, let me look at you. Mm. You've walked a long way and you'll walk further. I'm Ebba. They say I'm wise. They say a lot of things.",
        options: [{ text: "Do you know the old lore?", goto: "lore_ask" }, { text: "Good to meet you, mother.", do: { opinion: 4 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { opinion: 30 }, text: "My dear. Sit with me." }, "Well?"],
        options: [
          { text: "Do you know the old lore?", if: { opinion: 10 }, goto: "lore" },
          { text: "Do you know the old lore?", if: { below: 10 }, goto: "lore_ask" },
          { text: "What do you think of Elfric?", goto: "elfric" },
          { text: "Farewell." },
        ],
      },
      lore_ask: {
        say: "Lore's not given to strangers. Sit with me a while, bring me something sweet, and we'll see.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      lore: {
        say: "Some. For a burning, my mother said, the cure's in {hue:frost}. And for a cold that's got in your bones, look to {nature:fire}. That's two you didn't know. The rest you'll pay Elfric for.",
        do: { lore: [["frost", "hue"], ["fire", "nature"]] },
        options: [{ text: "Something else.", goto: "hub" }],
      },
      elfric: {
        say: "Elfric's a clever man with no feel for it. He writes it all down and sells the writing. I just know. Half my cures work, he says. Half of his kill you slower.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
