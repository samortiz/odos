// Old Tilda, the oldest woman in Hillcrest (int_hill_tilda): remembers when the Pass was open and
// the merchants of Aldermouth came over it every week.

import type { PersonDef } from "../../talk";

export const tilda: PersonDef = {
  name: "Tilda",
  title: "the oldest woman in Hillcrest",
  ties: [{ who: "elgiva", is: "friend" }],
  looks: { kind: "goodwife", variant: "green_black" },
  day: [
    { from: 8, at: "int_hill_tilda/hearth", doing: "home", sit: true },
    { from: 11, at: "hillcrest/tilda_door", doing: "door", wander: 0.5, acts: ["talk"] },
    { from: 13, at: "int_hill_tilda/supper", doing: "home", wander: 0.5 },
    { from: 15, at: "int_hill_tilda/hearth", doing: "home", sit: true },
    { from: 20, at: "int_hill_tilda/tilda_bed", sleep: true },
  ],
  asleep: ["...the Aldermouth carts... every Tuesday..."],
  gifts: { love: ["flask_of_mead"], like: ["@food", "@flowers"], dislike: ["@weapons"], hint: "a drop of mead." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: [{ if: { world: "pass_open" }, text: "Eh? Come here, my eyes aren't what they were. Tilda. Eighty-three. I said I'd live to see the Pass open again, and I have." }, "Eh? Come here, my eyes aren't what they were. Tilda. Eighty-three. I remember when the Pass was open."], options: [{ text: "Tell me about it.", goto: "pass" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Eh?", options: [{ text: "Tell me about the Pass.", goto: "pass" }, { text: "Are you keeping well, Tilda?", if: { noQuest: "winter_root" }, goto: "root" }, { text: "I've brought winter-berry root.", if: { quest: ["winter_root", "bring"], has: ["winter_berry_root", 2] }, goto: "root_done" }, { text: "Farewell." }] },
      pass: { say: [{ if: { world: "pass_open" }, text: "Every Tuesday the Aldermouth carts came along the North Road past the wood: silk, spice, glass, wine. We had a market then! Then it was goblins, and bandits, and a troll under the bridge. And now it's open. Someone did it. I said it wanted someone." }, "Every Tuesday the Aldermouth carts came along the North Road past the wood: silk, spice, glass, wine. We had a market then! Then the goblins came on the Pass, and the bandits on the road, and a troll under the bridge. And now nothing. Someone ought to open it again. You look like someone."], options: [{ text: "Something else.", goto: "hub" }] },
      root: { say: "Eighty-three winters and every one on my chest. My mother dug winter-berry root for it: the white root off an old holly. You dig it so, and so, and the tree never knows. Nobody does it right now. There's holly in Hollin Wood, down the North Road. Two roots and I'll see another spring.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 12] }, do: { quest: ["winter_root", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 12] }, goto: "root_later" }, { text: "Not now.", goto: "hub" }] },
      root_later: { say: "Eh? You'd kill the tree, and then where would I be? Learn your plants, child. A lot more of them.", options: [{ text: "Something else.", goto: "hub" }] },
      root_done: { say: "White as milk. You did it right. Here, seventy copper; I've no one to leave it to, and I'll not need it if this works.", do: { take: ["winter_berry_root", 2], quest: ["winter_root", "done"], coins: 70, opinion: 20, xp: 46 }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
