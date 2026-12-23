// Sweyn, fisherman (int_ald_fishmonger): fished the north coast until an ogre began smashing the
// boats drawn up there (quest "north_ogre"). From his boat he has seen the gap in the Crowns, where the
// wreckers who took his father's boat went (quest "crowns_gap"). Bertrade's husband.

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
          { text: "What do you see of the Crowns, from the boat?", if: { noQuest: "crowns_gap" }, goto: "gap" },
          { text: "I've brought the Gannet's bell.", if: { quest: ["crowns_gap", "find"], has: ["gannets_bell", 1] }, goto: "gap_done" },
          { text: "About that gap in the Crowns...", if: { quest: ["crowns_gap", "find"] }, goto: "gap_remind" },
          { text: "Do you ever fish the mountain lakes?", goto: "tarn" },
          { text: "Farewell." },
        ],
      },
      tarn: { say: [{ if: { world: "kraken_slain" }, text: "Cold Tarn? I might, now. Tostig's mending nets for it, and whistling. I never heard him whistle before. It's not a good noise." }, "Cold Tarn? No. Nobody does. There were three crews up there once, and good catches of char, and they came down one spring with one man short and sold their boats. Ask Tostig, if he'll say. It was his brother."], options: [{ text: "Something else.", goto: "hub" }] },
      gap: {
        say: [
          { if: { level: 7 }, text: "A way in. You'd never see it from the land. Where the Crowns meet the sea, at their north-west end, there's a gorge comes down to the beach, and mountains either side. My father's boat went on the rocks off there, fifty years back. The Gannet. There was a lantern where no lantern should be. Black Orm's men, wreckers; they went up that gap with everything she had, and nobody ever found where they slept. There's fires up there again now. I'd not ask for much. She had a bell." },
          "Rocks. Snow. And one thing more, that I'll keep to myself, for you'd go and look, and you're not the size for it yet. Come back when you've some more scars.",
        ],
        options: [{ text: "I'll find her bell.", if: { level: 7 }, do: { quest: ["crowns_gap", "find"] }, goto: "hub" }, { text: "Something else.", goto: "hub" }],
      },
      gap_remind: { say: "East along the beach from the fields, till the mountains come down to the water. The gap's at that end, the north-west. After that I can't help you: they hid their door, and hid it well. Look behind things.", options: [{ text: "Something else.", goto: "hub" }] },
      gap_done: {
        say: "Give it here. ...That's her. He used to let me ring it, coming in. Behind a mountain, was it? Fifty years we've looked at the front of that mountain. Take this. It came up in a net, the year he drowned, and I never liked to sell it. And hear that? That's the Gannet, home.",
        do: { take: "gannets_bell", quest: ["crowns_gap", "done"], world: "orms_hold_found", give: "storm_amulet", coins: 300, opinion: 30, xp: 240 },
        options: [{ text: "She rings well.", goto: "hub" }],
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
