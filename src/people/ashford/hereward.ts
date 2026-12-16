// Hereward, the boatman (int_ash_boatman): rows folk and goods across Wend Lake from the dock.
// His brother Ulf fishes out of Gullhaven. His son Edwy rows with him.

import type { PersonDef } from "../../talk";

export const hereward: PersonDef = {
  name: "Hereward",
  title: "boatman",
  ties: [{ who: "edwy", is: "son" }, { who: "ulf", is: "brother (a fisherman in Gullhaven)" }, { who: "alnoth", is: "friend" }],
  looks: { kind: "labourer", variant: "murrey_grey" },
  day: [
    { from: 6, at: "ashford/dock_b", doing: "boat", wander: 1, acts: ["work"] },
    { from: 12, at: "int_ash_boatman/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "ashford/dock_b", doing: "boat", wander: 1, acts: ["work"] },
    { from: 19, at: "int_ash_inn/long_table_c", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_ash_boatman/hereward_bed", sleep: true },
  ],
  asleep: ["...pull... pull..."],
  gifts: { love: ["sound_timber"], like: ["@fish", "@drink", "@wood"], dislike: ["@flowers"], hint: "sound timber; there's always a strake to mend." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "You'll not set foot in my boat." },
      first: {
        say: "Hereward. I row the boat on Wend Lake: across to the Sallows shore, up to the Wend mouth, wherever folk pay. My brother Ulf fishes out of Gullhaven, on the sea. Proper water, he calls it.",
        options: [{ text: "Tell me about Gullhaven.", goto: "gullhaven" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "boat" }, text: "Mind the bilge. What is it?" }, "Yes?"],
        options: [{ text: "Tell me about Gullhaven.", goto: "gullhaven" }, { text: "What's Edwy like?", goto: "edwy" }, { text: "Farewell." }],
      },
      gullhaven: {
        say: "A fishing village in a cove, at the end of the Salt Road south-west of here. Ulf's got a boat three times mine and a wife who could row it alone. The merchants go round to Aldermouth by sea from there, now the Pass is shut.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      edwy: {
        say: [{ if: { hired: "edwy" }, text: "He was a good lad with an oar. Now he's a good lad with your wages. He's saving for a ring, for Leofric's Wenna. He thinks I don't know. Everyone knows." }, "A good lad with an oar. Mooning after Leofric's Wenna. He thinks I don't know. Everyone knows. I've told Leofric he could do worse."],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
