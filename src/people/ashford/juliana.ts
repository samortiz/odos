// Juliana, Godwin the armourer's wife (int_ash_armourer): sews the padding under the mail, and
// keeps the accounts, which is why the shop makes money.

import type { PersonDef } from "../../talk";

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
        options: [{ text: "Does the shop do well?", goto: "trade" }, { text: "Farewell." }],
      },
      trade: {
        say: "Well enough. Hillcrest orders mail every spring, when the Hill Road's open. Nobody's ordered from Aldermouth since the Pass closed. Godwin says it'll open again. Godwin says a lot of things.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
