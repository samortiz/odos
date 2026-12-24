// Wulfstan, who keeps the toll at the bridge where the Old Road crosses the Wend River into Ashford,
// and lives in the toll-house on Ford Lane (int_ash_toll). Wants the brigands off the Old Road
// (quest "toll_brigands"): they rob the carts before they reach his bridge, and his toll.

import type { PersonDef } from "../../talk";

export const wulfstan: PersonDef = {
  name: "Wulfstan",
  title: "toll-keeper of the Ashford bridge",
  ties: [{ who: "ealdred", is: "answers to him" }, { who: "oswy", is: "pays toll every day, and complains" }, { who: "gilbert", is: "argues about the toll (the pedlar)" }],
  looks: { kind: "townsman", variant: "weld_brown" },
  day: [
    { from: 6, at: "int_ash_toll/home", doing: "home", wander: 1 },
    { from: 7, at: "ashford/toll", doing: "toll", wander: 1.5, acts: ["talk"] },
    { from: 12, at: "int_ash_toll/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/toll", doing: "toll", wander: 1.5, acts: ["talk"] },
    { from: 19, at: "int_ash_inn/window_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 22, at: "int_ash_toll/wulfstan_bed", sleep: true },
  ],
  asleep: ["...a penny a wheel... a penny..."],
  gifts: { love: ["gold_chalice"], like: ["@trinkets", "@drink"], dislike: ["@flowers"], hint: "anything gold. He counts coins all day and loves the shine." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "The toll for you is everything in your purse. Go round." },
      first: {
        say: [
          { if: { at: "toll" }, text: "Halt there. Wulfstan, toll-keeper of the Ashford bridge, by the mayor's warrant. Folk on foot cross free; carts pay a penny a wheel. You're on foot. You may pass." },
          "Wulfstan. I keep the toll at the bridge.",
        ],
        options: [{ text: "Is the road safe?", goto: "brigands" }, { text: "Good day to you.", do: { opinion: 2 }, goto: "hub" }],
      },
      hub: {
        say: [
          { if: { at: "inn" }, text: "The bridge is shut for the night. What is it?" },
          { if: { world: "toll_road_clear" }, text: "My friend who cleared the Old Road! Pass, pass, any hour." },
          "State your business.",
        ],
        options: [
          { text: "Is the road safe?", if: { noQuest: "toll_brigands" }, goto: "brigands" },
          { text: "The brigands on the Old Road are dead.", if: { quest: ["toll_brigands", "kill"], questReady: "toll_brigands" }, goto: "brigands_done" },
          { text: "About the brigands...", if: { quest: ["toll_brigands", "kill"] }, goto: "brigands_remind" },
          { text: "Does Gilbert the pedlar pay toll?", goto: "gilbert" },
          { text: "Farewell." },
        ],
      },
      brigands: {
        say: "Safe? There's a camp of brigands off the Old Road in Greystone Pines, west of here, and they've robbed every cart this month. Oswy came in short a barrel last week. No carts, no toll; no toll, and the mayor asks me why. Kill three of them and the rest'll find another road.",
        options: [{ text: "I'll deal with them.", do: { quest: ["toll_brigands", "kill"] }, goto: "brigands_accept" }, { text: "Not my concern.", goto: "hub" }],
      },
      brigands_accept: {
        say: "West over the bridge, along the Old Road into the Pines. They've a camp either side of the road, close by it, where it bends. Take one lot at a time, and don't let them get round you.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      brigands_remind: { say: "Three of them, in the Pines off the Old Road. West.", options: [{ text: "Something else.", goto: "hub" }] },
      brigands_done: {
        say: "Three of them! The carts'll come in whole. Here: sixty copper, from the toll-box, and the bridge is free to you for life, whatever you're carrying. I'll tell the mayor it was my idea.",
        do: { quest: ["toll_brigands", "done"], world: "toll_road_clear", coins: 60, opinion: 25, xp: 40 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      gilbert: {
        say: "Gilbert! Every time, he swears his pack's got no wheels, so he owes nothing, and every time I tell him it's a penny for the pack, and every time he pays me in a button. I've a jar of his buttons.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
