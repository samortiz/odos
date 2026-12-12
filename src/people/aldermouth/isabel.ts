// Dame Isabel, a sea captain's widow on Quay Street (int_ald_isabel): her husband's ship went
// down off Gull Point; she keeps his sea-chest and his charts, and talks to them.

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
      hub: { say: "Yes, dear?", options: [{ text: "Gull Point?", goto: "point" }, { text: "Farewell." }] },
      point: { say: "Off Gullhaven, on the south coast. Old Aelfwine there sailed with Geoffrey as a boy. The wives keep sea pinks on the sill to bring the men home. I kept them. They came home without him.", do: { tastes: { love: ["sea_pinks"] } }, options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
