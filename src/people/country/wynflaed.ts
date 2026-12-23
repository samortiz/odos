// Wynflaed, Huna the swineherd's old mother (int_swineherd): knows the wood's plants, and tells a
// friend which are good.

import type { PersonDef } from "../../talk";

export const wynflaed: PersonDef = {
  name: "Wynflaed",
  title: "the swineherd's mother",
  ties: [{ who: "huna", is: "son" }, { who: "agatha", is: "an old friend (in Gullhaven)" }],
  looks: { kind: "village_elder", variant: "tawny_grey" },
  day: [
    { from: 7, at: "int_swineherd/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 10, at: "saltwood/path", doing: "gathering", wander: 4, acts: ["work", "talk"] },
    { from: 12, at: "int_swineherd/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_swineherd/home", doing: "home", wander: 1, acts: ["work", "talk"] },
    { from: 20, at: "int_swineherd/wynflaed_bed", sleep: true },
  ],
  asleep: ["...the mushrooms by the oak... not those..."],
  gifts: { love: ["mushroom_fry", "chanterelles"], like: ["@mushrooms", "@herbs"], dislike: ["@weapons"], hint: "chanterelles, and a mushroom fry." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Wynflaed; Huna's mother. Sit. I've lived in this wood seventy years and I've seen one king and two dragons, or so I tell people." }, "Sit, sit."],
        options: [
          { text: "Can I do anything for you?", if: { noQuest: "saltcaps" }, goto: "caps" },
          { text: "I've brought saltcaps.", if: { quest: ["saltcaps", "bring"], has: ["saltcap", 4] }, goto: "caps_done" },
          { text: "Farewell." },
        ],
      },
      caps: {
        say: "My legs won't take me deep in the wood now, and the winter crock's empty. Saltcaps: little brown things, salty as the sea, that grow in the Saltwood and nowhere else in the world. Thickest in the east of it, toward Gullhaven Downs. Four, if your eyes are good. Most folk walk past them.",
        options: [
          { text: "I'll find you four.", if: { skill: ["foraging", 4] }, do: { quest: ["saltcaps", "bring"] }, goto: "hub" },
          { text: "I'll find you four.", if: { skillUnder: ["foraging", 4] }, goto: "caps_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      caps_later: { say: "You'd walk past them too, dear. Learn the wood a little first: what grows on what. Then come back and I'll send you.", options: [{ text: "Something else.", goto: "hub" }] },
      caps_done: {
        say: "Saltcaps! Good firm ones. Here, take some of Huna's pork; he won't miss it. And something for the pot. Hard brown fungi turn a point, my mother said; white ones turn a spell. This is how she brewed it, full strength.",
        do: { take: ["saltcap", 4], quest: ["saltcaps", "done"], give: ["pork", 2], recipe: "potion_spellward_regular", lore: "hard_fungi", opinion: 20, xp: 20 },
        options: [{ text: "Thank you, mother.", goto: "hub" }],
      },
    },
  },
};
