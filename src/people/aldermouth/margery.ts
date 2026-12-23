// Margery, washerwoman on Mill Lane (int_ald_margery): washes for the quality of Quay Street at
// the Alder's mouth, and knows their secrets by their linen. Her mother's ring went down the drain (the
// quest "margerys_ring", in the sewers).

import type { PersonDef } from "../../talk";

export const margery: PersonDef = {
  name: "Margery",
  title: "washerwoman",
  ties: [{ who: "mariot", is: "friend" }, { who: "isabel", is: "washes for her" }],
  looks: { kind: "market_woman", variant: "murrey_cream" },
  day: [
    { from: 6, at: "aldermouth/wash", doing: "washing", wander: 2, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_margery/home", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/quay_b", doing: "delivering", wander: 3, acts: ["talk"] },
    { from: 16, at: "int_ald_margery/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_margery/margery_bed", sleep: true },
  ],
  asleep: ["...wine on the mayor's shirt... again..."],
  gifts: { love: ["@flowers"], like: ["@food", "@drink"], dislike: ["@hides"], hint: "flowers, to sweeten the wash." },
  talk: { start: [{ goto: "hub" }], nodes: {
    hub: {
      say: [{ if: { met: false }, text: "Margery. I wash for Quay Street. You'd be amazed what's on a rich man's shirt." }, { if: { quest: ["margerys_ring", "done"] }, text: "Mind the tub. Look: it's on, and I've soap to the elbow, and it's not coming off." }, "Mind the tub."],
      options: [
        { text: "You're looking down that drain as if it owed you money.", if: { noQuest: "margerys_ring" }, goto: "ring" },
        { text: "Is this your ring?", if: { quest: ["margerys_ring", "find"], has: ["margerys_ring", 1] }, goto: "ring_done" },
        { text: "About your ring...", if: { quest: ["margerys_ring", "find"], lacks: "margerys_ring" }, goto: "ring_remind" },
        { text: "Farewell." },
      ],
    },
    ring: {
      say: "It owes me a ring. My mother's, and her mother's: thin old silver with a heron on it. Off my finger with the soap and down the drain, a year ago this washday. Dodda looked for me, bless him, as far as he dares. He says what goes down that drain fetches up about the fifth level, where something hoards. He showed me with his hands how big. I said leave it, then.",
      options: [{ text: "I'll look for it.", do: { quest: ["margerys_ring", "find"] }, goto: "ring_remind" }, { text: "I'm sorry.", goto: "hub" }],
    },
    ring_remind: { say: "The fifth level down, he reckons, in a chest or some such; the things down there put what shines all in one place. The grate's by the river. It all shifts about, they say, but what's lost stays lost at the same depth. And if it's you or the ring, love, it's only a ring.", options: [{ text: "Something else.", goto: "hub" }] },
    ring_done: {
      say: "Oh. Oh, there's the heron. There's the bit where I bit it, when I was three. ...I told everyone it didn't matter. Here, it's not much, it's what I had put by to get one made like it. And this was Mother's as well, for luck. I've had mine.",
      do: { take: "margerys_ring", quest: ["margerys_ring", "done"], give: "hares_foot_charm", coins: 60, opinion: 40, xp: 90 },
      options: [{ text: "Something else.", goto: "hub" }],
    },
  } },
};
