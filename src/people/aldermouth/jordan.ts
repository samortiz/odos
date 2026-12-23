// Jordan, the miller's boy (int_ald_miller): always somewhere he shouldn't be.

import type { PersonDef } from "../../talk";

export const jordan: PersonDef = {
  name: "Jordan",
  title: "the miller's boy",
  ties: [{ who: "ansel", is: "father" }, { who: "cecilia", is: "mother" }, { who: "robin", is: "follows him about" }],
  looks: { kind: "village_child", variant: "weld_flaxen" },
  day: [
    { from: 7, at: "int_ald_miller/home", doing: "home", wander: 1 },
    { from: 9, at: "aldermouth/harbour", doing: "harbour", wander: 4, acts: ["talk"] },
    { from: 12, at: "int_ald_miller/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/wash", doing: "playing", wander: 4 },
    { from: 17, at: "int_ald_miller/home", doing: "home", wander: 1 },
    { from: 20, at: "int_ald_miller/jordan_bed", sleep: true },
  ],
  asleep: ["...a dragon... a real one..."],
  gifts: { love: ["dragon_scale"], like: ["@trinkets", "@berries"], dislike: ["@herbs"], hint: "anything from a monster." },
  work: {
    level: 1, skills: { trading: 3, foraging: 1 }, ask: 0.5, child: true, kin: "cecilia",
    say: {
      ask: "Will I see a monster? I want to see ONE. From a long way off. I'm good at shops, I know who waters the milk. {pay} a day.",
      cool: "Have you got anything off a monster? A tooth? No? Then no.",
      sore: "You still never paid me. I bet you never killed anything, either.",
      hired: "Yes! Robin can't come. Robin follows me. If you see Robin, I went the other way.",
      home: "Did you kill something? You've got something on your boot.",
      glad: "You're back! What was it? How many legs?",
      owed: "{owed}! That's what you owe. I told them you'd be good for it 'cause you fight monsters.",
      paid: "Ha! I knew it.",
      lot: "I've told them all about the dragon. I do the wings with a blanket.",
      low: "Nothing ever happens. At home there's rats.",
      other: "Is it a monster? Say it's a monster.",
      out: "{errand}. Is there a cave? Nobody'll say if there's a cave.",
      pack: "{pack}. The man wanted more for it, and I looked sad at him.",
      recalled: "But we haven't seen ANYTHING.",
      gone: "All right. I'll say I left to fight a wyvern.",
    },
    family: {
      hired: "He's yours by day, is he? We've had no one in the millrace, no one on the sails and no one bringing a live eel to the table. Ansel keeps looking round. So do I.",
    },
  },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { world: "dragon_slain" }, text: "You killed the DRAGON! Is it true? Was it big? Was it bigger than the mill?" }, { if: { met: false }, text: "Jordan. Have you killed anything big? How big?" }, "Tell me about a monster!"], options: [{ text: "What's under the grate by the river?", goto: "sewers" }, { text: "Farewell." }] },
    sewers: { say: [{ if: { sewer: 50 }, text: "You went to the BOTTOM! Is there a bottom? Is there a bigger one under the bottom?" }, { if: { sewer: 10 }, text: "You've been to TEN! Did you see the rat with the crown? I dropped my knife down there once. And Father's hat. You didn't see a hat?" }, "Monsters! I dropped a stone down and it never landed. And I dropped my knife, and Father's hat, but he doesn't know about the hat. Dodda says it's different every time you look. I looked nine times and it was the same, but that's only the top."], options: [{ text: "Something else.", goto: "hub" }] }, } },
};
