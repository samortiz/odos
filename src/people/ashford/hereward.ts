// Hereward, the boatman (int_ash_boatman): rows folk and goods across Wend Lake from the dock.
// Shapes his own oars and poles, and made bows for the lake's fowlers as a lad: he teaches Bowyery.
// His brother Ulf fishes out of Gullhaven. His son Edwy rows with him.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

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
        options: [{ text: "Tell me about Gullhaven.", goto: "gullhaven" }, { text: "What's Edwy like?", goto: "edwy" }, { text: "Did you make those oars?", goto: "oars" }, { text: "Farewell." }],
      },
      oars: {
        say: "Oars, poles, the thwarts, all of it. When I was a lad I made bows for the fowlers on the lake, for a duck apiece. It's the same thing, an oar and a bow. You take off everything that isn't one, and you stop in time.",
        options: [{ text: "Could you teach me?", goto: "lessons" }, { text: "Something else.", goto: "hub" }],
      },
      ...lessons("lessons", "I could. It's quiet work. Edwy never had the patience, he always wanted to be done.", [
        { skill: "bowyery", ask: "Teach me to work wood", price: 45, tool: { tool: "drawknife", item: "drawknife", with: 100, buy: "Buy a drawknife and learn to make bows" }, done: "Draw it toward you, long and slow, and go with the grain. When it chatters, you're going against it: turn the stave round. Make a staff first. Nobody ever drowned from a bad staff.",
          fixture: { item: "bowyers_bench", ask: "I want a bench of my own", done: "My father's bench. I've the other one in the boat shed, and I can't sit at two. Bend a stave round those pegs and you'll see where it's stiff." } },
        { skill: "bowyery", to: 6, from: 2, ask: "Show me how to make a better bow", price: 110, if: { opinion: 5 }, done: "Pull it, look at it, take a shaving off the stiff side, pull it again. That's tillering. You'll do it a hundred times and it's the hundred-and-first that breaks it. So stop at a hundred." },
      ]),
      gullhaven: {
        say: [{ if: { world: "pass_open" }, text: "A fishing village in a cove, at the end of the Salt Road south-west of here. Ulf's got a boat three times mine and a wife who could row it alone. The merchants went round to Aldermouth by sea from there, while the Pass was shut." }, "A fishing village in a cove, at the end of the Salt Road south-west of here. Ulf's got a boat three times mine and a wife who could row it alone. The merchants go round to Aldermouth by sea from there, now the Pass is shut."],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      edwy: {
        say: [{ if: { hired: "edwy" }, text: "He was a good lad with an oar. Now he's a good lad with your wages. He's saving for a ring, for Leofric's Wenna. He thinks I don't know. Everyone knows." }, "A good lad with an oar. Mooning after Leofric's Wenna. He thinks I don't know. Everyone knows. I've told Leofric he could do worse."],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
