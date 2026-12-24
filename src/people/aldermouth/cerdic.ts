// Cerdic, Aylmer the farmer's son (int_ald_farm_b): minds the pigs, and wants to fight the bear himself.

import type { PersonDef } from "../../talk";

export const cerdic: PersonDef = {
  name: "Cerdic",
  title: "the farmer's son",
  ties: [{ who: "aylmer", is: "father" }, { who: "edda", is: "sister" }],
  looks: { kind: "village_child", variant: "tawny_chestnut" },
  day: [
    { from: 6, at: "aldermouth_fields_east/barn", doing: "pigs", wander: 3, acts: ["work"] },
    { from: 12, at: "int_ald_farm_b/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth_fields_east/aylmer_yard", doing: "yard", wander: 3, acts: ["talk"] },
    { from: 18, at: "int_ald_farm_b/home", doing: "home", wander: 1 },
    { from: 20, at: "int_ald_farm_b/cerdic_bed", sleep: true },
  ],
  asleep: ["...I'll get you, bear..."],
  gifts: { love: ["bear_claw"], like: ["@trophies", "@berries"], dislike: ["@flowers"], hint: "a bear's claw." },
  work: {
    level: 1, skills: { foraging: 2, trading: 1 }, ask: 0.5, child: true, kin: "aylmer",
    say: {
      ask: "Can I have an axe? ...A little axe? ...{pay} a day and no axe. All right. But I'm saying it's a bad idea.",
      cool: "I only work for people who've let me hold their sword.",
      sore: "You owe me from before, and I'd have fought you for it, only Father hid the axe.",
      hired: "The pigs can mind themselves. They mostly do. I only shout.",
      home: "I've been guarding the store. With a ladle.",
      glad: "I beat four goblins today! They were sacks. But they were big sacks.",
      owed: "It's {owed}. I've got a ladle.",
      paid: "Good. You're lucky. I was going to use the ladle.",
      lot: "It doesn't smell of pigs. It smells of feet. It's better.",
      low: "Edda always did my egg. They don't do my egg.",
      other: "Can I hold it this time? Just the handle?",
      out: "{errand}. If a bear comes they say I've to run. I'll run AT it. ...No. I'll run.",
      pack: "{have} {pack}. None of it's a bear.",
      recalled: "I wasn't tired, you know.",
      gone: "Fine. The pigs'll have missed me. Pigs do.",
    },
    family: {
      hired: "Aye, he's told the pigs. You'll not let him near an axe. He'll ask. He'll ask in such a way you'll think it was your own idea.",
    },
  },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { quest: ["fields_bear", "done"] }, text: "You killed the bear! I'd have done it, if Father'd let me have the axe. Can I hold your sword?" }, { if: { met: false }, text: "Cerdic. I'd kill the bear myself if Father'd let me have the axe." }, "Got a sword? Can I hold it?"], options: [{ text: "Farewell." }] } } },
};
