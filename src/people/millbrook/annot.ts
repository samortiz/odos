// Annot, Maud's daughter, who serves in the Millbrook Arms (int_hall) from eight until late,
// draws the water at the well first thing, and sleeps in the chambers upstairs. Sells drink
// from the tap like her mother (at the Arms), and has a secret: her brother Tom lost their dead father's horn in the
// cave under the Greyfells (the quest "horn"; the horn is in the old camp's chest there).
// She tells you only once she trusts you a little.

import type { PersonDef } from "../../talk";

export const annot: PersonDef = {
  name: "Annot",
  title: "serving at the Arms",
  ties: [{ who: "maud", is: "mother" }, { who: "tom", is: "brother" }, { who: "Wat, her late father", is: "father (dead)" }, { who: "edwin", is: "grandfather" }],
  looks: { kind: "village_maid", variant: "fair" },
  day: [
    { from: 6, at: "vale_03/well", wander: 1.5, acts: ["work", "talk"] },
    { from: 8, at: "int_hall/serving", wander: 2.5, acts: ["talk", "work"] },
    { from: 23, at: "int_hall_chambers/annot_bed", sleep: true },
  ],
  asleep: ["Mmh... Mam, I did the cups...", "Zzz... don't tell..."],
  opinion: 5,
  shop: {
    name: "The Tap",
    kinds: ["inn"],
    say: ["Ale, cider, or the mead if you're flush. Mam brews the ale; the cider's the Carters'."],
    sells: [
      { item: "jug_of_ale", price: 1 },
      { item: "jug_of_cider", price: 2 },
      { item: "flask_of_mead", price: 6 },
    ],
  },
  gifts: {
    love: ["bramble_jelly", "knotwork_ring", "wedge_of_cheese"],
    like: ["@food", "@clothes"],
    dislike: ["@drink"],
    refuse: ["goblin_ear", "@hides", "@meat"],
    say: {
      love: "{item}? For me? Nobody gives me things. ...Don't tell Mam.",
      dislike: "I pour that all day. It's the last thing I want.",
      refuse: "Ugh, no! It's all bloody. Take it away.",
    },
    hint: "pretty things, cheese, and bramble jelly. She sees enough ale.",
  },
  talk: {
    start: [
      { if: { below: -30 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: "Mam! Mam, it's that one again." },
      first: {
        say: "Mind the step, everyone trips on it. I'm Annot; Maud's my mam. If you want ale I can draw it, and if you want her you'll have to shout.",
        options: [
          { text: "Pleased to meet you, Annot.", do: { opinion: 4 }, goto: "hub" },
          { text: "You look worried.", goto: "worried" },
          { text: "Just ale.", goto: "hub" },
        ],
      },
      hub: {
        say: [
          { if: { armed: true }, text: "Mam doesn't like blades out in here. Nor do I." },
          { if: { at: "well", quest: ["horn", "find"] }, text: "Any luck with the horn? Not here, people listen at the well." },
          { if: { at: "well" }, text: "Morning! Can't stop, the buckets won't carry themselves. Come by the Arms later." },
          { if: { quest: ["horn", "done"], opinion: 30 }, text: "There's my hero! Sit anywhere. Mam still doesn't know." },
          { if: { quest: ["horn", "find"] }, text: "Any luck? Mam keeps looking at the shelf where it was." },
          { if: { opinion: 30 }, text: "Oh, it's you! What can I get you?" },
          { if: { met: true }, text: "Back again? What'll it be?" },
          "What'll it be?",
        ],
        options: [
          { text: "I found your father's horn.", if: { quest: ["horn", "find"], questReady: "horn" }, goto: "horn_back" },
          { text: "Draw me an ale.", if: { coins: 1, at: "serving" }, do: { coins: -1, heal: 6, opinion: 2 }, goto: "jug_of_ale" },
          { text: "A jug to take with me. (Trade)", shop: true },
          { text: "You look worried.", if: { noQuest: "horn" }, goto: "worried" },
          { text: "Who are all these people?", goto: "regulars" },
          { text: "Farewell." },
        ],
      },
      jug_of_ale: {
        say: [
          { if: { quest: ["horn", "done"] }, text: "There. I've filled it past the line; don't tell." },
          "There you are. Mind the froth.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      worried: {
        say: [
          { if: { opinion: 10 }, text: "Can you keep a secret? ... Our Tom went poaching up the lane and slept in the cave, the fool, and the spiders ran him out. He'd taken Da's horn to drink from. Da's silver horn, that Mam keeps on the shelf. It's still up there." },
          "Worried? No. It's just busy. ...Ask me another time.",
        ],
        options: [
          { text: "I'll fetch it back for you.", if: { opinion: 10 }, do: { quest: ["horn", "find"], opinion: 3 }, goto: "horn_yes" },
          { text: "Spiders? Not for a horn.", if: { opinion: 10 }, goto: "hub" },
          { text: "All right.", if: { below: 10 }, goto: "hub" },
        ],
      },
      horn_yes: {
        say: [
          { if: { hour: [8, 12] }, text: "Would you? Oh, you would! He said he left his things by the old camp, near the back. A chest, or a box. Tom's down at the paddock fence, mooning over Hob's horses; he'll want to go with you, if you'll have him. Please don't tell Mam." },
          { if: { hour: [12, 23] }, text: "Would you? Oh, you would! He said he left his things by the old camp, near the back. A chest, or a box. Tom's over in the corner, sulking; he'll want to go with you, if you'll have him. Please don't tell Mam." },
          "Would you? Oh, you would! He said he left his things by the old camp, near the back. A chest, or a box. Tom's abed still, the lump; he'll want to go with you, if you'll have him. Please don't tell Mam.",
        ],
        options: [{ text: "Not a word.", goto: "hub" }],
      },
      horn_back: {
        say: "That's it! That's Da's! Look, the W he scratched on it. ...I'll put it back before she's down. Here: it's not much, it's what I've put by. And your ale's on me, ever after. Well. Mostly. And I'll tell you how I do the Sunday roast; Mam thinks it's hers.",
        do: { take: "silver_rimmed_horn", quest: ["horn", "done"], coins: 25, give: ["flask_of_mead", 2], recipe: "herb_roast_meat", opinion: 25, xp: 25 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      regulars: {
        say: [
          { if: { hour: [17, 23] }, text: "Old Wystan by the fire, he was a soldier, and he'll tell you about it if you buy him a drink. Gilbert's the pedlar, lodging upstairs; he sells anything to anyone. The mayor and Osric at the long table, Bram at the middle one, in for their ale like every night." },
          "Old Wystan comes in after noon and sits by the fire till we shut; he was a soldier. Gilbert the pedlar lodges with us, and has his pack out in the square by day. Rafe sleeps till nine and drinks the rest. Grandad Edwin brings the fish up of an afternoon. The village comes in of an evening.",
        ],
        options: [{ text: "Thanks.", goto: "hub" }, { text: "Farewell." }],
      },
    },
  },
};
