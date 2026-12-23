// Dodda, ratcatcher (int_ald_dodda): keeps the city's cellars and granaries clear with traps and a
// ferret called Gristle, and drinks in the corner of the Anchor. Pays for rat tails (the standing offer
// "rat_tails"), and wants the Rat King in the sewers dead (the quest "rat_king").

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const dodda: PersonDef = {
  name: "Dodda",
  title: "ratcatcher",
  ties: [{ who: "ansel", is: "keeps his mill clear of rats" }],
  looks: { kind: "blacksmith", variant: "red" },
  day: [
    { from: 7, at: "aldermouth/back_lane", doing: "rats", wander: 4, acts: ["work"] },
    { from: 12, at: "int_ald_dodda/home", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/high_street", doing: "rats", wander: 4, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_inn/corner", doing: "inn", wander: 0.5, acts: ["talk"] },
    { from: 22, at: "int_ald_dodda/dodda_bed", sleep: true },
  ],
  asleep: ["...Gristle... get him, Gristle..."],
  gifts: { love: ["rat_tail"], like: ["@drink", "@trophies"], dislike: ["@flowers"], hint: "rat tails, strangely; he collects them." },
  talk: { start: [{ goto: "hub" }], nodes: {
      ...lessons("lessons", "Quiet? Gristle and me do nothing else. Rats hear a cat's whisker. Pay me, and I'll show you where to put your feet.", [
        { skill: "stealth", ask: "Teach me to stalk", price: 25, done: "Heel first, roll to the toe, and never where the light is. Stop when it looks up. Gristle knows. Now you do." },
        { skill: "stealth", to: 12, from: 5, ask: "Teach me your tricks", price: 100, if: { opinion: 15 }, done: "Downwind, low, and slow. Move when it moves; freeze when it freezes. A rat's harder to creep up on than any goblin." },
      ]),
      hub: {
        say: [
          { if: { met: false }, text: "Dodda. Rats. This is Gristle; he's a ferret, and a better man than most. Don't touch him." },
          { if: { sewer: 50 }, text: "Fifty down. Fifty! Gristle, look at this one. No, don't bite. Look." },
          { if: { sewer: 25 }, text: "Five-and-twenty levels, they're saying at the Anchor. I've never been past three. Wotcher." },
          { if: { sewer: 10 }, text: "Wotcher. You smell of my work. That's praise." },
          "Wotcher.",
        ],
        options: [
          { text: "Is there any work?", if: { not: "tails_told" }, goto: "work" },
          { text: "I've brought rat tails.", if: { flag: "tails_told", has: "rat_tail" }, sell: { item: "rat_tail", each: 3 }, do: { opinion: 2 }, goto: "paid" },
          { text: "The Rat King is dead.", if: { quest: ["rat_king", "kill"], questReady: "rat_king" }, goto: "king_done" },
          { text: "What's the worst you've seen down there?", if: { flag: "tails_told", noQuest: "rat_king" }, goto: "king" },
          { text: "About the Rat King...", if: { quest: ["rat_king", "kill"] }, goto: "king_remind" },
          { text: "What are the sewers like?", goto: "sewers" },
          { text: "Teach me to move quiet.", if: { at: "rats" }, goto: "lessons" },
          { text: "Farewell." },
        ],
      },
      work: {
        say: "Rats. There's always rats. I do cellars; what I don't do is where they come from. There's a grate at the bottom of the town, by the river, and it's all under there. Bring me tails, from below or anywhere, and I'll pay for every one. The mayor pays me, I pay you, Gristle gets the rest.",
        do: { set: "tails_told", quest: ["rat_tails", "open"] },
        options: [{ text: "What's it like down there?", goto: "sewers" }, { text: "Something else.", goto: "hub" }],
      },
      paid: { say: ["Lovely. Look at the length on that one.", "Gristle, count these."], options: [{ text: "Something else.", goto: "hub" }] },
      sewers: {
        say: "Never the same twice. I chalked a corner once, went up for my dinner, came down, and there was no corner. Folk'll tell you it's a curse. I say it's rats: they've been moving the bricks. Take food, take something for a poisoned bite, and don't look for the way you came in, because it won't be there. Find the well, and up you come by the grate again.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      king: {
        say: [
          { if: { any: [{ level: 5 }, { sewer: 5 }] }, text: "There's one with a crown on. You can laugh. Big as a pony, and quills on it where the filth's set hard, and the others bring it things. Ten levels down it sits, in a great wide place across the only way on. I saw it the once and I left my best trap. I want it dead. Gristle wants it dead. He's not eaten right since." },
          "Something I'll not tell you about till you've been down a few levels and come up with your colour still in. Five or so. Then ask me.",
        ],
        options: [{ text: "I'll kill your Rat King.", if: { any: [{ level: 5 }, { sewer: 5 }] }, do: { quest: ["rat_king", "kill"] }, goto: "king_remind" }, { text: "Something else.", goto: "hub" }],
      },
      king_remind: { say: "Level ten. It lowers its head and it runs at you, so don't be there. Then it's stood about seeing stars, and that's your turn. And its bite's filthy: have something by you for a fever.", options: [{ text: "Something else.", goto: "hub" }] },
      king_done: {
        say: "Dead. You're sure? ...Gristle. Gristle, it's dead. Oh, look at him, he's dancing. There'll be another; there's always another, somebody always finds a hat. But that one's done. Here. The city's money, and my second-best boots. You can't hear a man come in those. That's why I'm alive.",
        do: { quest: ["rat_king", "done"], give: "poachers_boots", coins: 180, opinion: 30, xp: 180 },
        options: [{ text: "Something else.", goto: "hub" }],
      },
    } },
};
