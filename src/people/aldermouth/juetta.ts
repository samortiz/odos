// Juetta, Ermengarde the barber-surgeon's daughter (int_ald_healer): learning the knife and the needle.

import type { PersonDef } from "../../talk";

export const juetta: PersonDef = {
  name: "Juetta",
  title: "the surgeon's daughter",
  ties: [{ who: "ermengarde", is: "mother" }, { who: "rohese", is: "friend" }],
  looks: { kind: "village_maid", variant: "sanguine_fair" },
  day: [
    { from: 7, at: "int_ald_healer/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "aldermouth/market_c", doing: "market", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_ald_healer/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_ald_healer/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 22, at: "int_ald_healer/juetta_bed", sleep: true },
  ],
  asleep: ["...over, under, pull..."],
  gifts: { love: ["@flowers"], like: ["@herbs"], dislike: ["@trophies"], hint: "flowers." },
  work: {
    level: 2, skills: { dagger: 3, brewing: 3, skinning: 3, butchery: 4 }, kin: "ermengarde", mourned: { ermengarde: 30, rohese: 15 },
    say: {
      ask: "Do your people get hurt much? ...Good. Not good. You know what I mean. {pay} a day, and any interesting cuts, I'm to be fetched. {wergild} to Mother if I'm past stitching. She'll want to look at the work.",
      cool: "Mother says never put a needle in anyone you've not shared a meal with. I think it goes for employers.",
      sore: "You left a bill unpaid to a surgeon's daughter. Think about that, next time you're lying down.",
      hired: "I'll get my knives. And the good thread. Mother can have the pig.",
      home: "Any wounds? Anything going green? No? Well. The day's young.",
      glad: "Nine stitches on Tuesday! You could hardly see them. He could hardly sit. But nine!",
      owed: "{owed}, outstanding. It's the word Mother uses. It means I'm still standing here.",
      paid: "Clean and closed. That's how we like them.",
      lot: "They queue for me. Mother never had a queue, they all ran.",
      low: "They go to the healer up the road. I can do it. I only need them to hold still.",
      other: "Is it a lump? People never say straight out when it's a lump.",
      out: "{errand}. I've the bandages, so nobody's to worry. They should worry a little.",
      pack: "{have} {pack}. Sorted by what it does to you.",
      recalled: "Home? But they've nearly all got blisters.",
      gone: "Ah. Well, I've a better hand than I came with. Mother'll see that. She won't say it.",
    },
    family: {
      hired: "Do they hold still for her? Make them hold still. She pulls a shade tight on the last stitch. She'll say she doesn't. Look at a scar for me, when you can, and tell me.",
      owed: "I've told a hundred people what I've now been told. There isn't a good way. {fallen}. The sum is {wergild}. Please don't say she didn't suffer; I know how it goes, I know all of it.",
      paid: "Thank you. There's a girl two streets over with steady hands, and no mother. I'll see it's spent on her.",
    },
  },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Juetta. I'm learning surgery. I practise stitches on pig skin. Want to see? No? Fair." }, "Hullo."], options: [{ text: "Farewell." }] } } },
};
