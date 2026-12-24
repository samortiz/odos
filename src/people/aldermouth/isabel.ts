// Dame Isabel, a sea captain's widow on Quay Street (int_ald_isabel): her husband's ship went
// down off Gull Point; she keeps his sea-chest and his charts, and talks to them. Sells his counting-house, Heron
// House, at the end of the High Street.

import type { PersonDef } from "../../talk";

export const isabel: PersonDef = {
  name: "Isabel",
  title: "a sea captain's widow",
  ties: [{ who: "orabel", is: "her maid" }, { who: "hildegard", is: "friend" }, { who: "aelfwine", is: "sailed with her husband (the old fisherman, in Gullhaven)" }],
  looks: { kind: "market_woman", variant: "tawny_woad" },
  day: [
    { from: 8, at: "int_ald_isabel/hearth", doing: "home", sit: true },
    { from: 11, at: "aldermouth/quay_b", doing: "quay", wander: 2, acts: ["talk"] },
    { from: 13, at: "int_ald_isabel/supper", doing: "home", wander: 0.5 },
    { from: 14, at: "int_ald_isabel/hearth", doing: "home", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ald_isabel/isabel_bed", sleep: true },
  ],
  asleep: ["...Geoffrey... mind the Point..."],
  gifts: { love: ["sea_pinks"], like: ["@flowers", "@trinkets"], dislike: ["@weapons"], hint: "sea pinks, the sailors' wives' flower." },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: "Dame Isabel. My Geoffrey was master of the Heron, until the current off Gull Point took her. I keep his chest. I talk to it, if you must know. It doesn't answer back, which is more than Geoffrey managed.", options: [{ text: "I'm sorry.", do: { opinion: 4 }, goto: "hub" }] },
      hub: { say: [{ if: { quest: ["heron_pinks", "done"] }, text: "There are sea pinks on my sill, dear. Orabel says they must have blown in. Yes?" }, "Yes, dear?"], options: [{ text: "Gull Point?", goto: "point" }, { text: "What is the big empty house on the High Street?", if: { owns: ["ald_heron", false] }, goto: "heron" }, { text: "About Heron House...", if: { owns: ["ald_heron", true] }, goto: "heron_kept" }, { text: "Farewell." }] },
      heron: {
        say: "Heron House. Geoffrey's counting-house, dear, named for the ship. He kept his crew there between voyages: {sleeps:ald_heron} bunks, and a bed for himself when I was cross with him. I've not set foot in it since. It ought to have people in it. I'd want {price:ald_heron}, and not a copper less; he'd never forgive me.",
        options: [{ text: "I'll buy it, and fill it.", do: { building: "ald_heron", opinion: 10 }, goto: "heron_sold" }, { text: "It's a great deal of money. Not today.", goto: "hub" }],
      },
      heron_sold: {
        say: "Then here's the key. He wore it round his neck, you know, all but that last time. Keep the name over the door, won't you?",
        options: [{ text: "I will, my lady.", do: { opinion: 4 }, goto: "hub" }, { text: "Farewell." }],
      },
      heron_kept: {
        say: "Orabel says there's a lamp in the window of an evening. I told Geoffrey. I think he's pleased.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      point: { say: "Off Gullhaven, on the south coast. Old Aelfwine there sailed with Geoffrey as a boy. The wives keep sea pinks on the sill to bring the men home. I kept them. They came home without him.", do: { tastes: { love: ["sea_pinks"] } }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
