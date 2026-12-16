// Ivetta, Mildred's daughter (int_ash_bakery): sells at the bakery window of a morning, goes
// about the market after, and knows every piece of gossip on Market Street by noon.

import type { PersonDef } from "../../talk";

export const ivetta: PersonDef = {
  name: "Ivetta",
  title: "the baker's daughter",
  ties: [{ who: "mildred", is: "mother" }, { who: "wenna", is: "friend" }],
  looks: { kind: "village_maid", variant: "russet_red" },
  day: [
    { from: 5, at: "int_ash_bakery/home", doing: "home", wander: 1.5, acts: ["work"] },
    { from: 10, at: "ashford/market", doing: "market", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ash_bakery/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 16, at: "int_ash_bakery/home", doing: "home", wander: 1.5 },
    { from: 21, at: "int_ash_bakery/ivetta_bed", sleep: true },
  ],
  asleep: ["...and then she said... and I said..."],
  gifts: { love: ["bone_charm"], like: ["@flowers", "@trinkets"], dislike: ["@meat", "@fish"], hint: "flowers and trinkets. Nothing raw." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "I'm not talking to you. Everyone knows what you did." },
      first: {
        say: "Oh, you're the stranger! Ivetta, the baker's daughter. You'll want to know everything about everyone, and I'm the one who knows it.",
        options: [{ text: "Tell me, then.", goto: "gossip" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "well", hired: "edwy" }, text: "Wenna was here, looking down the road. There's nobody on the road. That's who she was looking for." }, { if: { at: "well" }, text: "Wenna was here, and guess who walked past? Edwy." }, "Yes?"],
        options: [{ text: "What's the gossip?", goto: "gossip" }, { text: "Farewell." }],
      },
      gossip: {
        say: [
          { if: { world: "toll_road_clear" }, text: "They say you killed the brigands on the Old Road! Wulfstan's been nearly cheerful. Nearly." },
          { if: { opinion: 15 }, text: "Wenna's sweet on Edwy, and Edwy's sweet on Wenna, and neither'll say. Sigeric's journeyman Ralf owes Hamo money. And old Ebba says there's a storm coming, but she always says that." },
          "Everyone knows Wenna's sweet on Edwy. Everyone except Edwy.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
