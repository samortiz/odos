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
  work: {
    level: 1, skills: { foraging: 5, cooking: 4, staff: 2 }, kin: "wilfred", mourned: { wilfred: 30, ysolde: 15 },
    say: {
      ask: "Me? I can pick, and I can cook, and I can make a fire in the wind. Father can boil an egg. He'll have to. {pay} a day, and {wergild} to him if the cliff has me. It won't. I look where I put my feet.",
      cool: "That's kind. But I don't know you, and Father's supper is at six.",
      sore: "I came back with empty hands and Father never said a word. He's never said so much.",
      hired: "Then I'll show him where the pan is, and come straight on.",
      home: "There's a pot on. There's generally a pot on.",
      glad: "Oh, good, you're back. I put some thrift in a cup on the sill. It's only a cup, but it's ours.",
      owed: "There's {owed} owing. I'd let it be, only I send it home.",
      paid: "Thank you. He'll say he doesn't need it. Then he'll count it.",
      lot: "I'd never cooked for more than two. They ask for seconds! Out loud!",
      low: "I can't hear the sea from my bunk. I thought I'd like that.",
      other: "Yes? Mind the pot.",
      out: "{errand}. Nobody's trodden on anything rare yet. I've been watching their feet.",
      pack: "{have} {pack}. I left the roots in, where it'll come again.",
      recalled: "Home, then. I'll walk behind and pick as I go.",
      gone: "I see. Well, he'll be glad. He's been living on eggs.",
    },
    family: {
      hired: "I've learned to cook. I've learned one thing to cook. She sends the money and I put it in the jug, for her, and don't you tell her.",
      owed: "She's dead, then. {fallen}. I count sheep all day, and I had one girl, and I couldn't keep count of her. {wergild}. Put it down there. I'll not hold my hand out for it.",
      paid: "I'll buy a stone for the cliff top, where the pinks are. She'd want it low, out of the wind.",
    },
  },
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
