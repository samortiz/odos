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
  gifts: { love: ["dish_mushroom_fry", "chanterelle"], like: ["@mushrooms", "@herbs"], dislike: ["@weapons"], hint: "chanterelles, and a mushroom fry." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Wynflaed; Huna's mother. Sit. I've lived in this wood seventy years and I've seen one king and two dragons, or so I tell people." }, "Sit, sit."], options: [{ text: "Farewell." }] } } },
};
