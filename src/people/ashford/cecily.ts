// Cecily, Hamo the butcher's wife (int_ash_butcher): salts and smokes the meat, raises Piers, and
// keeps Mildred next door from feuding with her husband.

import type { PersonDef } from "../../talk";

export const cecily: PersonDef = {
  name: "Cecily",
  title: "the butcher's wife",
  ties: [{ who: "hamo", is: "husband" }, { who: "piers", is: "son" }, { who: "mildred", is: "neighbour (peacekeeper between her and Hamo)" }],
  looks: { kind: "goodwife", variant: "weld_brown" },
  day: [
    { from: 6, at: "int_ash_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "ashford/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 11, at: "int_ash_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 12, at: "int_ash_butcher/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ash_butcher/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ash_butcher_upper/cecily_bed", sleep: true },
  ],
  asleep: ["...salt... more salt..."],
  gifts: { love: ["wedge_of_cheese"], like: ["@food", "@herbs"], dislike: ["@trophies"], hint: "good cheese, and herbs for the curing." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Hamo says you're not welcome. Nor are you." },
      first: {
        say: "Cecily; Hamo's wife. I salt what he cuts, and smoke what I can't salt, and keep the peace with Mildred next door. Mostly.",
        options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "well" }, text: "Water for the brine. What is it?" }, "Yes?"],
        options: [{ text: "Is Piers yours?", goto: "piers" }, { text: "Farewell." }],
      },
      piers: {
        say: "Our only one. He'll be a butcher like his father, or a soldier like Dunstan, if Dunstan has his way. I'd rather the butcher. Butchers come home.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
