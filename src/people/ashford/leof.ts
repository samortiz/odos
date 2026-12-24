// Leof, eel-catcher (int_ash_eel): sets willow traps in the reeds where the Wend River runs into
// Wend Lake, sells his eels to Gytha, and keeps to himself.
// Leofgar of Aldermouth sends to ask him about bait (quest "eel_bait").

import type { PersonDef } from "../../talk";

export const leof: PersonDef = {
  name: "Leof",
  title: "eel-catcher",
  ties: [{ who: "gytha", is: "sells her his eels" }, { who: "alnoth", is: "says the eels are his, not Alnoth's" }],
  looks: { kind: "farmer", variant: "grey_black" },
  day: [
    { from: 5, at: "ashford/eel_traps", doing: "traps", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ash_eel/home", doing: "home", wander: 0.5 },
    { from: 14, at: "ashford/eel_traps", doing: "traps", wander: 2, acts: ["work"] },
    { from: 18, at: "int_ash_inn/door_table_b", doing: "inn", sit: true },
    { from: 21, at: "int_ash_eel/leof_bed", sleep: true },
  ],
  asleep: ["...mine... the eels are mine..."],
  gifts: { love: ["eel"], like: ["@drink"], dislike: ["@clothes"], hint: "an eel. He won't say no to an eel." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      eel_food: {
        say: "Smoked. On bread. Every day.",
        options: [{ text: "Show me.", if: { opinion: 10, recipe: ["smoked_eel_on_toast", false] }, do: { recipe: "smoked_eel_on_toast" }, goto: "leof_taught" }, { text: "Every day?", if: { opinion: 25, recipe: ["eel_with_wood_ears", false] }, do: { recipe: "eel_with_wood_ears" }, goto: "leof_wood" }, { text: "Something else.", goto: "hub" }],
      },
      leof_taught: { say: "Smoke it. Toast the bread. Eat it. That's all.", options: [{ text: "Something else.", goto: "hub" }] },
      leof_wood: { say: "...Fresh, sometimes. Stewed with the wood-ears off the old willows by the traps. Slippery as the eel. Don't tell Gytha.", options: [{ text: "Something else.", goto: "hub" }] },
      cold: { say: "..." },
      bait: {
        say: "Him. ...Neither. Never said bread. Said it once, to a carter, so he'd go away. Dead eel. Cut small. They can't leave it alone. Tell him that. He won't like it.",
        do: { quest: ["eel_bait", "leofgar"] },
        options: [{ text: "I'll tell him.", goto: "hub" }],
      },
      first: { say: "Leof. Eels. Don't touch the traps.", options: [{ text: "I won't.", do: { opinion: 3 }, goto: "hub" }] },
      hub: { say: [{ if: { opinion: 20 }, text: "Oh. You. Sit, if you like. Quiet, mind." }, "What?"], options: [{ text: "Leofgar of Aldermouth asks: worms, or bread?", if: { quest: ["eel_bait", "leof"] }, goto: "bait" }, { text: "Any eels?", goto: "eels" }, { text: "Ever set a trap in Cold Tarn?", goto: "tarn" }, { text: "Do you know the empty hut by the Wend River?", goto: "tovi" }, { text: "How do you eat your eels?", if: { opinion: 10 }, goto: "eel_food" }, { text: "Farewell." }] },
      // The empty hut in wend_valley (int_peat_hut).
      tovi: { say: "Tovi's. Cut peat. The empty hut below Rushmere Fen, north-west of here, before you get to the reeds. Good neighbour. Never said a word.", options: [{ text: "What became of him?", goto: "tovi_gone" }, { text: "Something else.", goto: "hub" }] },
      tovi_gone: { say: "Dug too well. Every year the hole's bigger. Every year the fen's nearer the door. One night there's a toad in his bed. Size of a dog. He looks at it. It looks at him. ...He walked to Ashford in his shirt. Sweeps the moot hall steps for his bread now, or did. Wouldn't go back for his chest. Says it's the toad's.", options: [{ text: "Something else.", goto: "hub" }] },
      tarn: { say: [{ if: { world: "kraken_slain" }, text: "Dead, is it? Hm. Might, then. ...Might not." }, "Once. Up over the fen. Came back for the trap in the morning. Willow, that thick. Crushed flat. There was a ring on it." ], options: [{ text: "A ring?", goto: "tarn_ring" }, { text: "Something else.", goto: "hub" }] },
      tarn_ring: { say: "A mark. Round. Like a cup leaves. But big. I don't go there.", options: [{ text: "Something else.", goto: "hub" }] },
      eels: { say: "Some. Where the Wend River runs into the lake, in the reeds, at night. Alnoth says they're his. They're not. They're mine. Gytha pays the same either way.", options: [{ text: "Something else.", goto: "hub" }] },
    },
  },
};
