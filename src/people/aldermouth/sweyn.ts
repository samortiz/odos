// Sweyn, fisherman (int_ald_fishmonger): fished the north coast until an ogre began smashing the
// boats drawn up there (quest "north_ogre"). Bertrade's husband.

import type { PersonDef } from "../../talk";

export const sweyn: PersonDef = {
  name: "Sweyn",
  title: "fisherman",
  ties: [{ who: "bertrade", is: "wife" }, { who: "ulf", is: "fishes the same sea (in Gullhaven)" }],
  looks: { kind: "labourer", variant: "madder_red" },
  day: [
    { from: 5, at: "aldermouth/dock_a", doing: "boats", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ald_fishmonger/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/dock_b", doing: "boats", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ald_inn/door_table_b", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_fishmonger/sweyn_bed", sleep: true },
  ],
  asleep: ["...the ogre... my boat..."],
  gifts: { love: ["flask_of_mead"], like: ["@drink", "@fish"], dislike: ["@flowers"], hint: "mead." },
  work: {
    level: 5, skills: { fishing: 9, axe: 5, toughness: 5, cooking: 2, butchery: 4 }, kin: "bertrade", mourned: { bertrade: 35, ulf: 10 }, ready: { quest: ["north_ogre", "done"] },
    say: {
      ask: "There's men in the north grounds now that'd still be ashore but for you, and they can have my berth a while. {pay} a day. I've an arm for an axe, too; you want one, out there. {wergild} to Bertrade if the sea gets me, and she'll haggle it up.",
      cool: "You did us a turn, and I paid you for it. A man's working days are another thing. I'd want to know you better.",
      notYet: "I've a wife and half a boat, and an ogre sat on the only grounds worth the rowing. I'm going nowhere till that's dead. Nor's anyone on this quay.",
      sore: "I've been cheated by the sea all my life. It never shook my hand first.",
      hired: "I'll tell Bertrade. If you hear shouting, that's her agreeing.",
      home: "Wind's gone round. Not that you'd know, in here.",
      glad: "Sit down. I'll tell you about the ogre. You were there, aye, but you tell it badly.",
      owed: "{owed}. I've stood on a quay and asked fish-buyers for less, and liked it more.",
      paid: "Square. Good.",
      lot: "Dry feet. Forty years, and I'd no notion they were meant to be that colour.",
      low: "I've been in better holds. With the catch.",
      other: "Say it, then. Tide won't wait. Habit.",
      out: "{errand}. Quiet, now, or you'll be explaining it to the fish.",
      pack: "{pack}. I've had worse days. I've had worse winters.",
      recalled: "Lines in, then. They'll be there tomorrow. It's all they do.",
      gone: "Fair enough. The boat'll have forgotten me. I'll have to be firm with it.",
    },
    family: {
      hired: "He's yours till you're sick of him. It's a funny thing. Twenty years I've complained of the smell, and now I've fish all day in the shop, and it isn't the same.",
      owed: "I always thought it'd be the water. I'd got ready for the water. {fallen}. It's {wergild}, and I'm too tired to argue it up.",
      paid: "Go on, take a mackerel. I don't know. Take it. He'd have made you.",
    },
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Clear off." },
      first: { say: "Sweyn. I fished the north coast, best grounds on the island. Then the ogre came.", options: [{ text: "Ogre?", goto: "ogre" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: "What is it?",
        options: [
          { text: "Tell me about the ogre.", if: { noQuest: "north_ogre" }, goto: "ogre" },
          { text: "The ogre on the north coast is dead.", if: { quest: ["north_ogre", "kill"], questReady: "north_ogre" }, goto: "ogre_done" },
          { text: "About the ogre...", if: { quest: ["north_ogre", "kill"] }, goto: "ogre_remind" },
          { text: "Farewell." },
        ],
      },
      ogre: {
        say: [
          { if: { level: 6 }, text: "On the north coast, east past the Crowns. Smashed three boats drawn up on the shingle, and the men in one. There's a great wolf pack there too. Kill it, and the north grounds are ours again." },
          "Big as a hut and it eats men. It's no job for you, not yet. Get some scars first.",
        ],
        options: [{ text: "I'll kill it.", if: { level: 6 }, do: { quest: ["north_ogre", "kill"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      ogre_remind: { say: "The north coast, east past the Crowns. Mind the wolves.", options: [{ text: "Something else.", goto: "hub" }] },
      ogre_done: {
        say: "Dead? We'll fish the north grounds by the week's end. Here: three silver, from every boat in the harbour, and a salmon from the first catch.",
        do: { quest: ["north_ogre", "done"], world: "north_ogre_slain", coins: 300, give: "salmon", opinion: 30, xp: 180 },
        options: [{ text: "Good fishing.", goto: "hub" }],
      },
    },
  },
};
