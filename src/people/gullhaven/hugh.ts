// Hugh, the salter (int_gull_hugh): salts and smokes the catch at his racks below the square, so
// Gullhaven's fish keep for the inland markets. Sells to Gytha in Ashford.

import type { PersonDef } from "../../talk";

export const hugh: PersonDef = {
  name: "Hugh",
  title: "salter",
  ties: [{ who: "gytha", is: "sells her smoked fish (in Ashford)" }, { who: "ulf", is: "salts his catch" }],
  looks: { kind: "farmer", variant: "grey_black" },
  day: [
    { from: 6, at: "gullhaven/salting", doing: "racks", wander: 2, acts: ["work"] },
    { from: 12, at: "int_gull_hugh/home", doing: "home", wander: 0.5 },
    { from: 13, at: "gullhaven/salting", doing: "racks", wander: 2, acts: ["work"] },
    { from: 18, at: "int_gull_tavern/bar_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_gull_hugh/hugh_bed", sleep: true },
  ],
  asleep: ["...more oak... the smoke wants oak..."],
  gifts: { love: ["herb_roast_meat", "firewood"], like: ["@wood", "@drink"], dislike: ["@flowers"], hint: "oak for his smoke-fires; firewood, always. And herb-roast meat off the fire." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "..." },
      first: { say: "Hugh. Salter. I salt it and smoke it so it'll keep as far as Ashford. Gytha up there sells my eels as her own. Don't tell her I know.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { at: "racks" }, text: "Smoke in your eyes? It does that." }, "What?"], options: [{ text: "How do you smoke fish?", goto: "smoke" }, { text: "Farewell." }] },
      smoke: { say: "Split it, salt it a night, hang it over oak smoke two days. Oak's the thing; you can't get it on the coast, so I burn what I'm brought. Firewood's always welcome here.", do: { tastes: { love: ["firewood"] } }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
