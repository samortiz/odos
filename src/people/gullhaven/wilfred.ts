// Wilfred, shepherd of the Gullhaven downs (int_gull_wilfred): his flock grazes the salt downs
// above the village. A pair of wolves has been at it (quest "downs_wolves"). Widower; his
// daughter Rose keeps house.

import type { PersonDef } from "../../talk";

export const wilfred: PersonDef = {
  name: "Wilfred",
  title: "shepherd",
  ties: [{ who: "rose", is: "daughter" }, { who: "cola", is: "brother shepherd (in Ashford)" }],
  looks: { kind: "labourer", variant: "madder_red" },
  day: [
    { from: 5, at: "gullhaven/downs", doing: "flock", wander: 6, acts: ["work"] },
    { from: 18, at: "int_gull_tavern/side_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_gull_wilfred/wilfred_bed", sleep: true },
  ],
  asleep: ["...come by... come by..."],
  gifts: { love: ["wolf_pelt", "prime_wolf_pelt"], like: ["@drink", "@food"], dislike: ["@meat"], hint: "the pelt of a wolf that's had his sheep." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Keep off my downs." },
      first: { say: [{ if: { at: "flock" }, text: "Mind the ewes. Wilfred. These are my downs, from the cliffs to the Salt Road." }, "Wilfred; shepherd."], options: [{ text: "Any trouble on the downs?", goto: "wolves" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: [{ if: { at: "flock" }, text: "Counted them. Still two short." }, "What is it?"],
        options: [
          { text: "Any trouble on the downs?", if: { noQuest: "downs_wolves" }, goto: "wolves" },
          { text: "The wolf pair is dead.", if: { quest: ["downs_wolves", "kill"], questReady: "downs_wolves" }, goto: "wolves_done" },
          { text: "About the wolves...", if: { quest: ["downs_wolves", "kill"] }, goto: "wolves_remind" },
          { text: "Is it only wolves?", goto: "hole" },
          { text: "Farewell." },
        ],
      },
      hole: {  // the cave in gullhaven_downs_west (int_downs_cave)
        say: "No. There's a hole. The cave in the north-west of Gullhaven Downs, a day's grazing from here, in a heap of stones. I had a tup go in there after the shade, and I stood outside and called him, and something else came to the call. Eight legs. I went home. Rose says I ran. I'd call it brisk.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      wolves: {
        say: "A pair of wolves, on the downs between here and Gull Point. Two ewes this month, and they're getting bolder. Kill them both. My brother shepherd Cola, over at Ashford, says he's the same trouble.",
        options: [{ text: "I'll hunt them.", do: { quest: ["downs_wolves", "kill"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }],
      },
      wolves_remind: { say: "The downs toward Gull Point. Two of them.", options: [{ text: "Something else.", goto: "hub" }] },
      wolves_done: {
        say: [{ if: { hired: "rose" }, text: "Both! I must tell Rose. ...She left these, when she went to you: sea pinks, for luck. She'd want you to have them. And forty copper from me, and how we roast mutton here: with samphire off the marsh, where the sheep graze. Salted on the hoof, our mutton." }, "Both! Rose, come here! ...She's made you something. Sea pinks, for luck. And forty copper from me, and how we roast mutton here: with samphire off the marsh, where the sheep graze. Salted on the hoof, our mutton."],
        do: { quest: ["downs_wolves", "done"], world: "downs_wolves_killed", give: ["sea_pinks", 2], coins: 40, opinion: 20, xp: 30, recipe: "salt_marsh_mutton" },
        options: [{ text: "Thank you both.", goto: "hub" }],
      },
    },
  },
};
