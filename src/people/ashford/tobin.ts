// Tobin, old Ebba's grandson (int_ash_ebba): an orphan, sharp as a tack, plays with Cuthbert and
// Piers and knows one song, which is rude.

import type { PersonDef } from "../../talk";

export const tobin: PersonDef = {
  name: "Tobin",
  title: "Ebba's grandson",
  ties: [{ who: "ebba", is: "grandmother" }, { who: "cuthbert", is: "friend" }, { who: "piers", is: "friend" }],
  looks: { kind: "village_child", variant: "tawny_chestnut" },
  day: [
    { from: 7, at: "int_ash_ebba/home", doing: "home", wander: 1.5 },
    { from: 9, at: "ashford/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ash_ebba/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "ashford/dunstan_bench", doing: "stories", wander: 1.5, acts: ["talk"] },
    { from: 17, at: "int_ash_ebba/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_ash_ebba/tobin_bed", sleep: true },
  ],
  asleep: ["...hey nonny... nonny..."],
  gifts: { love: ["hedgerow_pudding", "@berries"], like: ["loaf_of_bread", "wedge_of_cheese"], dislike: ["@herbs"], hint: "berries and hedgerow pudding; Gran gives him herbs every day and he's sick of them." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "You're the stranger. Gran said you'd come. Gran says everyone'll come. I'm Tobin.", options: [{ text: "Hello, Tobin.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "Is your gran really wise?", goto: "gran" }, { text: "Farewell." }] },
      gran: { say: "She said it'd rain on Tuesday and it did. She also said it'd rain on Wednesday and Thursday and Friday. She's right a lot, if you count all the times.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
