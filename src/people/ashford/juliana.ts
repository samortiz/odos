// Juliana, Godwin the armourer's wife (int_ash_armourer): sews the padding under the mail, and
// keeps the accounts, which is why the shop makes money.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const juliana: PersonDef = {
  name: "Juliana",
  title: "the armourer's wife",
  ties: [{ who: "godwin", is: "husband" }, { who: "aldith", is: "friend" }],
  looks: { kind: "goodwife", variant: "sky_red" },
  day: [
    { from: 6, at: "int_ash_armourer/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "ashford/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ash_armourer/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 12, at: "int_ash_armourer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_armourer/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ash_armourer_upper/juliana_bed", sleep: true },
  ],
  asleep: ["...four shillings and... the Hillcrest order..."],
  gifts: { love: ["linen_bandage"], like: ["@clothes", "@flowers"], dislike: ["@trophies"], hint: "good linen and cloth, for the padding she sews." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Godwin won't serve you, and I won't either." },
      first: {
        say: "Juliana. I'm Godwin's wife; I sew the padding and keep the books. If he quotes you a price, come and ask me what it really is.",
        options: [{ text: "Good to know.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "market" }, text: "Linen's dear this week. What is it?" }, "Yes?"],
        options: [{ text: "Does the shop do well?", goto: "trade" }, { text: "Do you know anything about smelting?", goto: "lessons" }, { text: "Farewell." }],
      },
      ...lessons("lessons", [{ if: { knows: ["smelting", true] }, text: "You've been at a fire. Good. Do you write down what goes in? You should." }, "I weigh every ounce that goes in Godwin's furnace, and every ounce that comes out. The difference is money. I can show you how to keep it small."], [
        { skill: "smelting", ask: "Teach me to smelt", price: 60, fixture: { item: "house_furnace", ask: "Sell me a furnace for a house of my own", done: "It goes together like a barrel, and the bands hold it. Set it up in a house that's yours, away from the door, and keep charcoal by it." }, done: "Break the ore small, layer it with charcoal, and keep the bellows even. Weigh it first. Weigh it after. What's missing is in the slag, and it's your own fault." },
        { skill: "smelting", to: 6, from: 2, ask: "Show me how to lose less of it", price: 110, if: { opinion: 5 }, done: "See the slag? It's still heavy. That's metal you're throwing out. Hotter, and slower. ...There. That's a page I'd be pleased to add up." },
      ]),
      trade: {
        say: [{ if: { world: "pass_open" }, text: "Well enough. Hillcrest orders mail every spring, when the Hill Road's open. And now the Pass is open we may hear from Aldermouth again. Godwin said it would open. Godwin says a lot of things; one was bound to be right." }, "Well enough. Hillcrest orders mail every spring, when the Hill Road's open. Nobody's ordered from Aldermouth since the Pass closed. Godwin says it'll open again. Godwin says a lot of things."],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
