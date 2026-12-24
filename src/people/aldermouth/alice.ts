// Alice, Hubert the carpenter's wife (int_ald_carpenter). Wants meadowsweet to strew on her floors, over the
// sawdust (quest "sweet_floors").

import type { PersonDef } from "../../talk";

export const alice: PersonDef = {
  name: "Alice",
  title: "the carpenter's wife",
  ties: [{ who: "hubert", is: "husband" }, { who: "cecilia", is: "friend" }],
  looks: { kind: "goodwife", variant: "weld_brown" },
  day: [
    { from: 6, at: "int_ald_carpenter/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market_b", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_carpenter/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "aldermouth/mill_lane", doing: "neighbours", wander: 3, acts: ["talk"] },
    { from: 17, at: "int_ald_carpenter/home", doing: "home", wander: 1 },
    { from: 21, at: "int_ald_carpenter/alice_bed", sleep: true },
  ],
  asleep: ["...sawdust in the bed again..."],
  gifts: { love: ["@flowers"], like: ["@food"], dislike: ["@wood"], hint: "flowers; anything but wood." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Alice; Hubert's wife. There's sawdust in everything I own." }, "Yes?"],
        options: [
          { text: "Sawdust?", if: { noQuest: "sweet_floors" }, goto: "sweet_floors" },
          { text: "I've brought your meadowsweet.", if: { quest: ["sweet_floors", "bring"], questReady: "sweet_floors" }, goto: "sweet_floors_done" },
          { text: "About the meadowsweet...", if: { quest: ["sweet_floors", "bring"] }, goto: "sweet_floors_remind" },
          { text: "Farewell." },
        ],
      },
      sweet_floors: {
        say: "In the bed. In the bread. In the baby's christening gown, and he's nineteen now. I sweep it out and Hubert walks it in. My mother strewed meadowsweet on her floors, and the whole house smelled of June. Would you bring me four good heads of it? It grows by the water: a little on the river here, and more along the streams under the Crowns.",
        options: [{ text: "I'll bring you four.", do: { quest: ["sweet_floors", "bring"] }, goto: "sweet_floors_remind" }, { text: "Not now.", goto: "hub" }],
      },
      sweet_floors_remind: { say: "Four heads of meadowsweet, love. Creamy white, by the water, and you'll smell it before you see it. It's slow to grow again, so don't look twice in one place.", options: [{ text: "Something else.", goto: "hub" }] },
      sweet_floors_done: {
        say: "Oh, smell that. That's my mother's kitchen. I'll have it down before he's home, and he can walk his sawdust over it, and I won't mind for a week. Take this, out of the housekeeping.",
        do: { take: ["meadowsweet", 4], quest: ["sweet_floors", "done"], coins: 45, opinion: 20, xp: 30 },
        options: [{ text: "Mind the sawdust.", goto: "hub" }],
      },
    },
  },
};
