// Edda, Aylmer the farmer's daughter (int_ald_farm_b): keeps the house since her mother died.

import type { PersonDef } from "../../talk";

export const edda: PersonDef = {
  name: "Edda",
  title: "the farmer's daughter",
  ties: [{ who: "aylmer", is: "father" }, { who: "cerdic", is: "brother" }, { who: "wulfwynn", is: "neighbour" }],
  looks: { kind: "village_maid", variant: "weld_black" },
  day: [
    { from: 5, at: "int_ald_farm_b/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "aldermouth_fields_east/aylmer_yard", doing: "yard", wander: 3, acts: ["work", "talk"] },
    { from: 12, at: "int_ald_farm_b/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_farm_b/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_farm_b/edda_bed", sleep: true },
  ],
  asleep: ["...the door... is it barred..."],
  gifts: { love: ["@flowers"], like: ["@trinkets", "@food"], dislike: ["@trophies"], hint: "flowers." },
  work: {
    level: 2, skills: { cooking: 5, butchery: 4, foraging: 3, axe: 3 }, kin: "aylmer", mourned: { aylmer: 30, cerdic: 25, wulfwynn: 10 }, ready: { quest: ["fields_bear", "done"] },
    say: {
      ask: "I've barred one door every night since Mother died. With the bear gone, Father can bar it himself. I cook, I joint, I can swing an axe if I'm cross. {pay} a day. And if I don't come back, {wergild} to him, and somebody tell Cerdic kindly.",
      cool: "You killed the bear, and I'm grateful. But I'd be leaving them, and I'd want to be sure who to.",
      notYet: "With that bear about? I sit up till the door's barred, and then I sit up anyway. Ask me when it's dead.",
      sore: "Father had the door barred against you, when he heard. I'd told him not to bother. He bothered.",
      hired: "I'll leave them a pie. Two pies. ...They'll have eaten both by noon.",
      home: "Wipe your feet. Sorry. Habit. It's your floor.",
      glad: "I slept till the sun was up. I didn't know you could do that and the house would still be there.",
      owed: "There's {owed}. I'm used to going without. I'd just got out of the way of it.",
      paid: "Thank you. That's a new blade for Father's scythe.",
      lot: "When something wants doing, somebody else does it. I keep standing up and it's done.",
      low: "It's a house full of people who can't find their own spoons. I had one of those.",
      other: "Yes? Sit, if you're stopping.",
      out: "{errand}. They'd have forgotten the bread. I brought the bread.",
      pack: "{pack}, all wrapped, and the wet kept from the dry.",
      recalled: "Home. Good. I left beans in water.",
      gone: "Well. I've had a bed I didn't have to make for anyone. I'll remember it.",
    },
    family: {
      hired: "I burned the porridge, then I burned the pan. I never knew it was her that was the farm. You look after her. I should've said it to her, and I said it to a pan.",
      owed: "First their mother. Now {fallen}. They say it's {wergild}, as if I'd sold you a heifer. Give it here. I'll not be rude. I've not the strength.",
      paid: "It'll go to Cerdic. It'll get him out of farming. She'd want him out of reach of bears.",
    },
  },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { quest: ["fields_bear", "done"] }, text: "You're the one who killed the bear. I sleep now. Thank you." }, { if: { met: false }, text: "Edda. I keep house for Father and Cerdic. Mind the yard; the bear's been in it." }, "Yes?"], options: [{ text: "Farewell." }] } } },
};
