// Ebba, an old widow on Ford Lane (int_ash_ebba): hedge-wise, gives cures away for a pot of honey
// (to Elfric's irritation), and knows the old lore of what grows: tells two brewing hints.
// Knows which stones hold a charm, and teaches Enchanting.
// Raises her grandson Tobin.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const ebba: PersonDef = {
  name: "Ebba",
  title: "a wise old widow",
  fights: { arm: "magic" },
  ties: [{ who: "tobin", is: "grandson" }, { who: "agatha", is: "old friend and rival (the herbwife, in Gullhaven)" }, { who: "elfric", is: "rival (he says her cures are moonshine)" }],
  looks: { kind: "market_woman", variant: "weld_sable" },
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
          { text: "Can you put a charm on a thing?", goto: "charms" },
          { text: "What do you think of Elfric?", goto: "elfric" },
          { text: "Farewell." },
        ],
      },
      charms: {
        say: "I can. My mother put one on a cradle once and not a child in it ever coughed. It's the stones that do it, dear. A stone wants something. Red ones want fire, green ones want you well. You only have to ask one for what it already wants.",
        options: [{ text: "Would you show me how?", goto: "lessons" }, { text: "Something else.", goto: "hub" }],
      },
      ...lessons("lessons", "It must be a thing you made yourself. A bought one's been asked already by somebody, and said no.", [
        { skill: "enchanting", ask: "Teach me to lay a charm", price: 80, done: "Set the stone in while the thing's being made, not after. Then put it on the table and tell it, once, what you want. Only once. Things are like boys: ask twice and they stop hearing.",
          fixture: { item: "enchanting_table", ask: "I want a table of my own for it", done: "It was my mother's. Keep the candles lit and the cat off it. I've done my asking, and Tobin only wants to eat his supper off it." } },
        { skill: "enchanting", to: 6, from: 2, ask: "Show me how to do it better", price: 120, if: { opinion: 5 }, done: "Two stones of a sort pull together. Two that don't agree pull apart, and you in the middle. And a small charm that takes is worth ten great ones that don't. There. Put the kettle on." },
      ]),
      lore_ask: {
        say: "Lore's not given to strangers. Sit with me a while, bring me something sweet, and we'll see.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      lore: {
        say: "Some. Against a burning, my mother said, what grows by water quenches fire: put it with something red, and fire can't take you. And what grows on dead wood drinks from the living; brew it, and your blows drink for you. That's two you didn't know. The rest you'll pay Elfric for.",
        do: { lore: ["water_quenches", "deadwood_drinks"] },
        options: [{ text: "Something else.", goto: "hub" }],
      },
      elfric: {
        say: "Elfric's a clever man with no feel for it. He writes it all down and sells the writing. I just know. Half my cures work, he says. Half of his kill you slower.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
