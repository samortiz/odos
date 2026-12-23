// Tostig, net-mender (int_ald_tostig): mends the harbour's nets on the shore, and remembers every storm.
// His brother fished Cold Tarn until the kraken there took him (quest "cold_tarn").

import type { PersonDef } from "../../talk";

export const tostig: PersonDef = {
  name: "Tostig",
  title: "net-mender",
  ties: [{ who: "ysolde", is: "a fellow net-maker (in Gullhaven)" }],
  looks: { kind: "farmer", variant: "weld_brown" },
  day: [
    { from: 7, at: "aldermouth/harbour", doing: "nets", wander: 2, acts: ["work"] },
    { from: 12, at: "int_ald_tostig/home", doing: "home", wander: 0.5 },
    { from: 13, at: "aldermouth/harbour", doing: "nets", wander: 2, acts: ["work", "talk"] },
    { from: 18, at: "int_ald_tostig/home", doing: "home", wander: 0.5 },
    { from: 20, at: "int_ald_tostig/tostig_bed", sleep: true },
  ],
  asleep: ["...knot... the great storm..."],
  gifts: { love: ["loaded_trencher", "jug_of_ale"], like: ["@drink"], dislike: ["@flowers"], hint: "ale, and a loaded trencher." },
  talk: { start: [{ goto: "hub" }], nodes: { hub: { say: [{ if: { met: false }, text: "Tostig. Nets. I remember the great storm, the winter the quay went under; want to hear about it? No? Nobody does." }, "Eh?"], options: [{ text: "What are you mending?", if: { noQuest: "shore_crabs" }, goto: "crab" }, { text: "I've brought shore crabs.", if: { quest: ["shore_crabs", "bring"], has: ["shore_crab", 4] }, goto: "crab_done" },
      { text: "What made those marks?", if: { noQuest: "cold_tarn" }, goto: "marks" },
      { text: "The thing in Cold Tarn is dead.", if: { quest: ["cold_tarn", "kill"], questReady: "cold_tarn" }, goto: "tarn_done" },
      { text: "About Cold Tarn...", if: { quest: ["cold_tarn", "kill"] }, goto: "tarn_remind" },
      { text: "Farewell." }] },
    marks: {
      say: "On that one? You've good eyes. It hangs there because I'll not mend it. Rings, look, each as big as a trencher, and the cord bitten through inside them. That's off Cold Tarn, up in the Greyspine. Finest char on the island, and there's not been a boat on it in nine years.",
      options: [{ text: "Why not?", goto: "tarn" }, { text: "Something else.", goto: "hub" }],
    },
    tarn: {
      say: [
        { if: { level: 9 }, text: "My brother Osgar. Flat calm. A ripple came across the water with no wind to make it, and he stood up to look. Arms, they said, the ones who got ashore: long as a mainmast, and one took him by the middle. It didn't take him down. It put him in the shallows, and held him there, and came in after. A kraken. In a mountain tarn. The sea I can forgive, it's the sea. You look like you've met worse and walked home. Would you?" },
        "A thing that lives there. I've told that story to three brave lads, and I mended none of them. You'd make a fourth. Come and ask when you're somebody the mountains are afraid of.",
      ],
      options: [{ text: "I'll kill it.", if: { level: 9 }, do: { quest: ["cold_tarn", "kill"] }, goto: "tarn_how" }, { text: "Something else.", goto: "hub" }],
    },
    tarn_how: { say: "Down through the Pass, then east along the foot of the mountains, with them on your left hand, nearly to the fen. There's a gap in the rocks there. It won't come out of the deep and you can't go in, so you'll have to let it come to you. It only shows itself to strike. Hit it then. And see Ermengarde, on Back Lane, before you go. She sewed up the two who got away.", options: [{ text: "I'll see her.", goto: "hub" }] },
    tarn_remind: { say: "Cold Tarn. Through the Pass, and east along the foot of the mountains, nearly to the fen, to the gap. Watch for a ripple with no wind. And talk to Ermengarde.", options: [{ text: "Something else.", goto: "hub" }] },
    tarn_done: {
      say: "Dead. ...Give me a moment. ...The crews put this by, the year it happened, for whoever did it. I've had it in a net-float all this while. And this was Osgar's. Eel-skin. Nothing could get a grip on him in that, he said, and he left it on the shelf that morning, because it was a calm day. You wear it. And you, give me that net down. I'll mend it now.",
      do: { quest: ["cold_tarn", "done"], world: "kraken_slain", give: "ring_of_the_eel", coins: 700, opinion: 40, xp: 450 },
      options: [{ text: "He'd be glad of it.", goto: "hub" }],
    },
    crab: { say: "The nets. Always the nets. What I want is a crab. Shore crabs, green ones, from under the barnacled rocks up the coast north of the city. For bait. Mostly. Four. My knees won't take the rocks, not since the great storm. Want to hear about the great storm? No.", options: [{ text: "I'll find them.", if: { skill: ["foraging", 4] }, do: { quest: ["shore_crabs", "bring"] }, goto: "hub" }, { text: "I'll find them.", if: { skillUnder: ["foraging", 4] }, goto: "crab_later" }, { text: "Not now.", goto: "hub" }] },
    crab_later: { say: "You'll get your fingers nipped and come back with weed. Learn the shore first.", options: [{ text: "Something else.", goto: "hub" }] },
    crab_done: { say: "Four fine fellows. Bait, nothing. Here: crack it so, pick it so, bread under. That's dressed crab, and you'll eat it till you're sick. Fifteen copper. Sit; I'll tell you about the great storm.", do: { take: ["shore_crab", 4], quest: ["shore_crabs", "done"], recipe: "dressed_crab", coins: 15, opinion: 20, xp: 22 }, options: [{ text: "Something else.", goto: "hub" }] },
  } },
};
