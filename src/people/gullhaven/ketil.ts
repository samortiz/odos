// Ketil, Ulf and Thora's boy (int_gull_ulf): met giant spiders in the Saltwood and won't stop
// talking about it, by day. By night he doesn't sleep.

import type { PersonDef } from "../../talk";

export const ketil: PersonDef = {
  name: "Ketil",
  title: "the fisherman's boy",
  ties: [{ who: "ulf", is: "father" }, { who: "thora", is: "mother" }],
  looks: { kind: "village_child", variant: "sanguine_brown" },
  day: [
    { from: 7, at: "int_gull_ulf/home", doing: "home", wander: 1.5 },
    { from: 9, at: "gullhaven/green", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_gull_ulf/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "gullhaven/harbour", doing: "harbour", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_gull_ulf/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_gull_ulf/ketil_bed", sleep: true },
  ],
  asleep: ["...no... no, the webs..."],
  gifts: { love: ["spider_silk"], like: ["@trophies", "@berries"], dislike: ["@herbs"], hint: "a trophy of the spiders, to know they can die." },
  work: {
    level: 1, skills: { foraging: 3 }, ask: 0.5, child: true, kin: "thora",
    say: {
      ask: "Would there be spiders? ...You'd say if there were. I can find things. I found the spiders. {pay} a day, Mother says, and nothing north of the pines.",
      cool: "Father says I'm to stay where he can see me. He can see ever so far.",
      sore: "I worked and you didn't pay. Father went a funny colour.",
      hired: "I'm going! I'm really going! I'll tell the dog, if he comes back.",
      home: "I've looked under all the beds. It's all right. There's nothing.",
      glad: "Hello! I slept right through! Twice!",
      owed: "It's {owed}. I'm meant to say please. Please.",
      paid: "Thank you! I'm buying a net. A little one.",
      lot: "There's somebody in every bunk, so if anything came it'd have to choose.",
      low: "I don't like it here in the dark.",
      other: "Is it about the spiders? I can do the legs. Watch.",
      out: "{errand}. I'm keeping an eye on the trees.",
      pack: "{have} {pack}. I turned it all over first, with a stick, to be sure.",
      recalled: "Good. It gets shadowy.",
      gone: "Oh. ...I can tell everyone I had a job, though. That still counts.",
    },
    family: {
      hired: "He sleeps the night through, at yours. He never has at ours, since the wood. So I'll say nothing about his boots, and you'll say nothing to his father about me crying.",
    },
  },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "I'm Ketil. I saw spiders in the Saltwood as big as a calf. Bigger. Father doesn't believe me. He does a bit.", options: [{ text: "I believe you.", do: { opinion: 5 }, goto: "hub" }] },
      hub: {
        say: [{ if: { world: "saltwood_webs_cleared" }, text: "You killed the spiders! Father said. I sleep fine now. Mostly." }, "What?"],
        options: [{ text: "What were they like?", goto: "spiders" }, { text: "Farewell." }],
      },
      spiders: { say: "Black and hairy and they went sideways. There were webs between the trees like washing. The dog ran away. I ran away faster.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
