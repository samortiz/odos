// Rose, Wilfred the shepherd's daughter (int_gull_wilfred): keeps house, picks sea pinks on the
// cliffs, and is friends with Ysolde at the boatyard.

import type { PersonDef } from "../../talk";

export const rose: PersonDef = {
  name: "Rose",
  title: "the shepherd's daughter",
  ties: [{ who: "wilfred", is: "father" }, { who: "ysolde", is: "friend" }],
  looks: { kind: "village_maid", variant: "fair" },
  day: [
    { from: 6, at: "int_gull_wilfred/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "gullhaven/cliffs", doing: "cliffs", wander: 4, acts: ["work"] },
    { from: 12, at: "int_gull_wilfred/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "gullhaven/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 16, at: "int_gull_wilfred/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_gull_wilfred/rose_bed", sleep: true },
  ],
  asleep: ["...thrift... pink as a shell..."],
  gifts: { love: ["hedgerow_pudding", "@flowers"], like: ["@berries", "@trinkets"], dislike: ["@meat"], hint: "flowers; any at all. Hedgerow pudding." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Go away." },
      first: { say: "Rose. Wilfred's girl. I keep house for him, and pick thrift on the cliffs for the wives.", options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Where do sea pinks grow?", goto: "pinks" }, { text: "Farewell." }] },
      pinks: { say: "On the downs above the village, near the cliffs, where the salt wind is. Nowhere else on the whole island, Mother Agatha says. Pick them gently; leave the roots.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
