// Ivo, Leofwine and Gunhild's boy (int_hill_shepherd): plays dead watchmen on the square.

import type { PersonDef } from "../../talk";

export const ivo: PersonDef = {
  name: "Ivo",
  title: "the shepherd's boy",
  ties: [{ who: "leofwine", is: "father" }, { who: "gunhild", is: "mother" }, { who: "hal", is: "friend" }],
  looks: { kind: "village_child", variant: "weld_flaxen" },
  day: [
    { from: 7, at: "int_hill_shepherd/home", doing: "home", wander: 1.5 },
    { from: 9, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_hill_shepherd/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "hillcrest/play", doing: "play", wander: 4, acts: ["talk"] },
    { from: 17, at: "int_hill_shepherd/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_hill_shepherd/ivo_bed", sleep: true },
  ],
  asleep: ["...I'm dead... I'm still dead..."],
  gifts: { love: ["hedgerow_pudding", "@berries"], like: ["loaf_of_bread"], dislike: ["@herbs"], hint: "berries, and hedgerow pudding." },
  work: {
    level: 1, skills: { foraging: 2, trading: 1 }, ask: 0.5, child: true, kin: "gunhild",
    say: {
      ask: "I'd have to stop being dead. ...All right. {pay} a day. Hal only gives me the good sword.",
      cool: "You can't hire me. I'm dead. And I don't know you.",
      sore: "I got up for you. I was alive for a whole job. And you didn't pay!",
      hired: "I'm ALIVE! Hal! Hal, I'm alive, I've got work!",
      home: "Shh. I'm guarding. From down here.",
      glad: "I told Hal you fight real ones. He said prove it. Will you come and prove it?",
      owed: "You owe me {owed}. I died for less.",
      paid: "I'm rich! I'm a rich dead watchman!",
      lot: "You can do a really good death on those stairs.",
      low: "Nobody here'll play.",
      other: "You've got to whisper. I'm on watch.",
      out: "{errand}. If there's bandits I'm to run, and I'm really good at it. I practise.",
      pack: "{have} {pack}. I was the scout.",
      recalled: "Fall back! Everyone fall back!",
      gone: "Then I'm dead again. Tell Hal it was bandits.",
    },
    family: {
      hired: "Every night of his life that child has died on my clean floor. It's been spotless since he went. Send him back for a Sunday, would you, and I'll not even mop first.",
    },
  },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "I'm Ivo. I'm dead. I'm the watchmen the bandits shot. I have to lie here till Hal says.", options: [{ text: "Rest easy.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Shh, I'm dead.", options: [{ text: "Farewell." }] },
    },
  },
};
