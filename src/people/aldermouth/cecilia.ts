// Cecilia, Ansel the miller's wife (int_ald_miller).

import type { PersonDef } from "../../talk";

export const cecilia: PersonDef = {
  name: "Cecilia",
  title: "the miller's wife",
  ties: [{ who: "ansel", is: "husband" }, { who: "jordan", is: "son" }, { who: "alice", is: "friend" }],
  looks: { kind: "market_woman", variant: "green_russet" },
  day: [
    { from: 6, at: "int_ald_miller/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/mill_lane", doing: "neighbours", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_miller/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 16, at: "int_ald_miller/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_miller/cecilia_bed", sleep: true },
  ],
  asleep: ["...Jordan, come in..."],
  gifts: { love: ["blackberries"], like: ["@berries", "@flowers"], dislike: ["@fish"], hint: "berries." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false, hired: "jordan" }, text: "Cecilia; the miller's wife. And you're who my Jordan works for. Then I know where he is. It's the first time in nine years." }, { if: { met: false }, text: "Cecilia; the miller's wife. Have you seen my Jordan? He's always somewhere he shouldn't be." }, "Yes, dear?"], options: [{ text: "Farewell." }] } } },
};
