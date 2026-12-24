// Lucy, Merewyn the dairywoman's daughter (int_hill_dairy): churns, and dreams of Aldermouth.

import type { PersonDef } from "../../talk";

export const lucy: PersonDef = {
  name: "Lucy",
  title: "the dairywoman's daughter",
  ties: [{ who: "merewyn", is: "mother" }, { who: "alric", is: "friend" }],
  looks: { kind: "village_maid", variant: "fair" },
  day: [
    { from: 6, at: "int_hill_dairy/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 11, at: "hillcrest/well", doing: "well", wander: 2, acts: ["talk"] },
    { from: 12, at: "int_hill_dairy/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "int_hill_dairy/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_hill_dairy/lucy_bed", sleep: true },
  ],
  asleep: ["...the city... ships..."],
  gifts: { love: ["bramble_jelly", "knotwork_ring"], like: ["@trinkets", "@flowers"], dislike: ["@meat"], hint: "a trinket from somewhere far, or bramble jelly." },
  work: {
    level: 1, skills: { cooking: 4, trading: 3, staff: 1 }, kin: "merewyn", mourned: { merewyn: 30, alric: 10 },
    say: {
      ask: "Away from here? Is there a window? Does it look at anything? ...{pay} a day. Mother will want to know about the {wergild}, if I die, so I'll tell her it's a very large sum and that I won't. Yes. Please. Yes.",
      cool: "I'd go with nearly anybody. That's how I know to be careful.",
      sore: "I went all that way to be cheated. I could've been cheated here, with butter.",
      hired: "I'm leaving the churn just where it stands. Mid-stroke.",
      home: "Tell me where you've been. You needn't make it interesting.",
      glad: "I've met a man with a parrot's feather! He hadn't the parrot. But still!",
      owed: "It's {owed}. I sold butter for nine years. I know what I'm owed to the crumb.",
      paid: "That's right to the copper. I'd have said if it wasn't.",
      lot: "Every morning I wake up, and there's no churn. I lie there and listen to there not being one.",
      low: "I thought it'd be further.",
      other: "Yes? Is it about somewhere?",
      out: "{errand}! I've never been on this road. I've never been on most roads.",
      pack: "{have} {pack}. I'd have got a better price for half of it.",
      recalled: "Must we? I could see right over the hill, from that hill.",
      gone: "Back to the churn. Well. It'll be a shock to the churn.",
    },
    family: {
      hired: "My arm's twice the size of the other. I'd no notion how much she churned. Has she seen a ship yet? She's not to get on one. Tell her I said so, and then she'll write to me, if it's only to argue.",
      owed: "She wanted to see the sea, and I told her the butter wouldn't wait. {fallen}. {wergild}. I'd have let the butter go. I'd have let all of it go.",
      paid: "I'll not spend it here. I'm going down to look at a ship. Somebody ought to.",
    },
  },
  talk: {
    start: [{ if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      first: { say: [{ if: { world: "pass_open" }, text: "Lucy. I churn. Every day. Have you been to Aldermouth? The Pass is open, they say, and I'm still here churning. I want to see a ship." }, "Lucy. I churn. Every day. Have you been to Aldermouth? Nobody here has, since the Pass closed. I want to see a ship."], options: [{ text: "Not yet.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: "Yes?", options: [{ text: "Farewell." }] },
    },
  },
};
