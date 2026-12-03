// Odo, Rowena's nephew (int_hill_store): fetches and carries, and wants to be a drover like Cuthred.

import type { PersonDef } from "../../talk";

export const odo: PersonDef = {
  name: "Odo",
  title: "Rowena's nephew",
  ties: [{ who: "rowena", is: "aunt" }, { who: "cuthred", is: "wants to drove with him" }],
  looks: { kind: "farmer", variant: "green_chestnut" },
  day: [
    { from: 7, at: "int_hill_store/home", doing: "home", wander: 1.5, acts: ["work"] },
    { from: 10, at: "hillcrest/market_b", doing: "errands", wander: 4 },
    { from: 12, at: "int_hill_store/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/drove_yard", doing: "drovers", wander: 3, acts: ["talk"] },
    { from: 17, at: "int_hill_store/home", doing: "home", wander: 1.5 },
    { from: 21, at: "int_hill_store_upper/odo_bed", sleep: true },
  ],
  asleep: ["...hup, hup, on you go..."],
  gifts: { love: ["riding_boots"], like: ["@food", "@drink"], dislike: ["@flowers"], hint: "good boots for the road." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Odo. Rowena's my aunt. I carry things. When I'm older I'll drove sheep to Ashford with Cuthred and see the world. Well, Ashford.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "What?", options: [{ text: "What's Ashford like?", goto: "ashford" }, { text: "Farewell." }] },
      ashford: { say: "Cuthred says it's all mud and fish and the ale's thin. I want to see it anyway.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
