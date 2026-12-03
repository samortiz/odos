// Hilda, a spinner on Ford Lane (int_ash_hilda): spins Cola's wool for the town. Sister of Hedda
// the weaver in Millbrook; they quarrelled over their mother's loom three years ago and haven't
// spoken since. Sends a letter by the player (quest "hildas_letter"; Hedda answers it).

import type { PersonDef } from "../../talk";

export const hilda: PersonDef = {
  name: "Hilda",
  title: "spinner",
  ties: [{ who: "hedda", is: "sister (the weaver in Millbrook; they quarrelled)" }, { who: "cola", is: "spins his wool" }, { who: "aldith", is: "friend" }, { who: "wulfrun", is: "buys her yarn (the clothier, in Hillcrest)" }],
  looks: { kind: "goodwife", variant: "sable_flaxen" },
  day: [
    { from: 6, at: "int_ash_hilda/wheel", doing: "spinning", sit: true, acts: ["work"] },
    { from: 9, at: "ashford/market_d", doing: "market", wander: 3, acts: ["talk"] },
    { from: 11, at: "int_ash_hilda/wheel", doing: "spinning", sit: true, acts: ["work"] },
    { from: 15, at: "ashford/hilda_door", doing: "visiting", wander: 1.5, acts: ["talk"] },
    { from: 17, at: "int_ash_hilda/wheel", doing: "spinning", sit: true, acts: ["work"] },
    { from: 21, at: "int_ash_hilda/hilda_bed", sleep: true },
  ],
  asleep: ["...Hedda, it was Mother's... it was..."],
  gifts: { love: ["sheepskin", "prime_sheepskin"], like: ["@flowers", "@clothes"], dislike: ["@meat"], hint: "good fleece to spin, and flowers." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Leave me be." },
      first: {
        say: [
          { if: { at: "spinning" }, text: "Mind the yarn. Hilda. I spin; Cola brings me the wool, I spin it, the weavers in Hillcrest buy it. A quiet life." },
          "Hilda. I spin, on Ford Lane.",
        ],
        options: [{ text: "Do you have family here?", goto: "family" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "visiting" }, text: "Aldith and I are setting the world to rights. What is it?" }, { if: { quest: ["hildas_letter", "done"] }, text: "Oh, it's you. Sit, sit. I've been so much happier, since." }, "Yes?"],
        options: [
          { text: "Do you have family here?", if: { noQuest: "hildas_letter" }, goto: "family" },
          { text: "Hedda read your letter. She sends word back.", if: { quest: ["hildas_letter", "hilda"] }, goto: "letter_done" },
          { text: "About your letter...", if: { quest: ["hildas_letter", "hedda"] }, goto: "letter_remind" },
          { text: "Farewell." },
        ],
      },
      family: {
        say: [
          { if: { opinion: 15 }, text: "A sister. Hedda, in Millbrook. She weaves. We quarrelled over Mother's loom when she died, three years ago: who should have it. She took it. I haven't written. I... I have written, actually. I just never sent it. Would you take it to her? You're going that way, surely, sometime." },
          "A sister, in Millbrook. We don't speak.",
        ],
        options: [
          { text: "I'll take it to her.", if: { opinion: 15 }, do: { give: "hildas_letter", quest: ["hildas_letter", "hedda"], opinion: 5 }, goto: "letter_given" },
          { text: "I'm sorry to hear it.", goto: "hub" },
        ],
      },
      letter_given: {
        say: "Thank you. Don't read it. ...You can read it, if she won't. Hedda, the weaver, in the cottage east of Millbrook square. Tell her... no. The letter says it.",
        options: [{ text: "I'll see she gets it.", goto: "hub" }],
      },
      letter_remind: { say: "Hedda, in Millbrook. The weaver, east of the square. Has she... no, you'd have said.", options: [{ text: "Something else.", goto: "hub" }] },
      letter_done: {
        say: "She... she wants me to come at Martinmas? And she's kept the loom oiled, for me to use when I come? Oh, Hedda. Oh, the fool. Here, take this; it's the best I've spun this year. No, take it.",
        do: { quest: ["hildas_letter", "done"], world: "sisters_reconciled", give: "madder_hose", opinion: 25, xp: 30 },
        options: [{ text: "I'm glad.", goto: "hub" }],
      },
    },
  },
};
