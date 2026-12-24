// Orabel, Dame Isabel's maid (int_ald_isabel). Wants sea pinks for her mistress's sill (quest
// "heron_pinks").

import type { PersonDef } from "../../talk";

export const orabel: PersonDef = {
  name: "Orabel",
  title: "Dame Isabel's maid",
  ties: [{ who: "isabel", is: "mistress" }],
  looks: { kind: "village_maid", variant: "fair" },
  day: [
    { from: 6, at: "int_ald_isabel/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 9, at: "aldermouth/market_b", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ald_isabel/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_ald_isabel/orabel_bed", sleep: true },
  ],
  asleep: ["...yes, my lady..."],
  gifts: { love: ["@flowers"], like: ["@trinkets"], dislike: ["@hides"], hint: "flowers." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Orabel. I serve Dame Isabel. She's kind. A bit sad. Very particular about her linen." }, "Yes?"],
        options: [
          { text: "Why is she sad?", if: { noQuest: "heron_pinks" }, goto: "heron_pinks" },
          { text: "I've brought the sea pinks.", if: { quest: ["heron_pinks", "bring"], questReady: "heron_pinks" }, goto: "heron_pinks_done" },
          { text: "About the sea pinks...", if: { quest: ["heron_pinks", "bring"] }, goto: "heron_pinks_remind" },
          { text: "Farewell." },
        ],
      },
      heron_pinks: {
        say: "It's the Heron, her husband's ship. It'll be the day she went down, soon. My lady kept sea pinks on the sill to bring him home, and when he didn't come she threw them out, and there's been none in the house since. But I hear her tell his chest about them. I'd like to put four on the sill that morning, and say nothing. They grow on Gullhaven Downs, the salt downs north-east of Gullhaven. It's a long way for flowers.",
        options: [{ text: "It isn't too far.", do: { quest: ["heron_pinks", "bring"] }, goto: "heron_pinks_remind" }, { text: "Not now.", goto: "hub" }],
      },
      heron_pinks_remind: { say: "Four sea pinks, from Gullhaven Downs, on the south coast. And please, not a word to my lady.", options: [{ text: "Something else.", goto: "hub" }] },
      heron_pinks_done: {
        say: "Oh, they've kept their colour. I'll set them where the light comes in. She won't say anything. She'll just stand there a while, and then ask for the good linen. Thank you. This is from my wages, so you're to take it.",
        do: { take: ["sea_pinks", 4], quest: ["heron_pinks", "done"], coins: 60, opinion: 20, xp: 60 },
        options: [{ text: "I'll say nothing.", goto: "hub" }],
      },
    },
  },
};
