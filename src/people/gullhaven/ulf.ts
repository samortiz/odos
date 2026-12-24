// Ulf, fisherman (int_gull_ulf): the best boat in Gullhaven, and a new one on Osmund's stocks.
// Brother of Hereward the boatman in Ashford. Married to Thora, father of Ketil, who met giant
// spiders in the Saltwood (quest "saltwood_webs").

import type { PersonDef } from "../../talk";
import type { Stop } from "../../schedule";

/** His own day, fishing out of Gullhaven; five days of his six. */
const HOME: Stop[] = [
    { from: 5, at: "gullhaven/dock_b", doing: "boats", wander: 2, acts: ["work"] },
    { from: 12, at: "int_gull_ulf/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "gullhaven/dock_c", doing: "boats", wander: 2, acts: ["work"] },
    { from: 18, at: "int_gull_tavern/long_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_gull_ulf/ulf_bed", sleep: true },
];

export const ulf: PersonDef = {
  name: "Ulf",
  title: "fisherman",
  ties: [{ who: "thora", is: "wife" }, { who: "ketil", is: "son" }, { who: "hereward", is: "brother (the boatman, in Ashford)" }, { who: "aelfwine", is: "learned the sea from him" }],
  looks: { kind: "labourer", variant: "woad_dark" },
  round: [
    HOME, HOME, HOME, HOME, HOME,
    [
      { from: 6, at: "ashford/dock", doing: "visiting", wander: 3, acts: ["talk"] },
      { from: 12, at: "int_ash_boatman/supper", doing: "visiting", wander: 0.5 },
      { from: 13, at: "ashford/dock_b", doing: "visiting", wander: 3, acts: ["work", "talk"] },
      { from: 18, at: "int_ash_inn/corner", doing: "inn", wander: 0.6, acts: ["talk"] },
      { from: 21, at: "int_ash_boatman/ulf_bed", sleep: true },
    ],
  ],
  asleep: ["...pull, lads... pull..."],
  gifts: { love: ["baked_fish_with_herbs", "sea_bass", "flask_of_mead"], like: ["@fish", "@drink"], dislike: ["@flowers"], hint: "a good sea bass, fish baked with herbs, a cup of mead." },
  work: {
    level: 4, skills: { fishing: 8, axe: 5, toughness: 5, cooking: 2, butchery: 3 }, kin: "thora", mourned: { thora: 35, hereward: 15, aelfwine: 10 }, ready: { quest: ["saltwood_webs", "done"] },
    say: {
      ask: "For the one who gave Ketil his sleep back? The boat can have a rest. It's {pay} a day, the same as I'd clear on a fair week, and {wergild} to Thora if I'm lost. Put a rod in my hand by the water and an axe by my bed, and I'll give no trouble.",
      cool: "You did right by my boy. Still, I've a boat and a name here. Sit down and drink with me some evening, and ask me again.",
      notYet: "And leave my Ketil, the way he is? Awake half the night, with his mother sat by him? No. Not while there's webs in that wood.",
      sore: "You had good work out of me, and I went home to Thora with my hands empty. I don't go twice to a ground like that.",
      hired: "Good! I'll tell Thora. And somebody tell Hereward I've gone to fish for money on dry land. No, don't. I'll tell him.",
      home: "Is there water in it? I'm no use without water in it.",
      glad: "My friend! Sit. It's your own bench, I know. Sit anyway.",
      owed: "{owed}. I don't like to ask it of you, so don't make me ask twice.",
      paid: "That's well done. I'd have waited. Not cheerfully.",
      lot: "A bed that doesn't roll, and somebody else to curse the weather. A man could get fat.",
      low: "A fisherman indoors is only a wet man drying.",
      other: "Ask. I've time. It's an odd thing to have.",
      out: "{errand}. Stand where your shadow's behind you.",
      pack: "{have} {pack}. Hereward'd call that a year's work.",
      recalled: "Home, then. Never leave fish to find fish, my father said. He drowned, mind.",
      gone: "No hard words. The boat's been giving me looks every time I pass the quay. I'll take her out in the morning.",
    },
    family: {
      hired: "He put his head round the door on market day, smelling of somebody else's soap. Is he eating? He'll say he's eating. He tells me the bench is hard, and then he tells me again, so I know he's happy.",
      owed: "Twelve winters I've stood at that well and counted the boats in. And he goes on land. {fallen}. {wergild}, is it? Say it again. No, don't say it again.",
      paid: "Ketil will have the boat. Not yet. When he's done asking me where his father is.",
    },
  },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "Stay away from my family." },
      first: {
        say: "Ulf. I fish the sea from here to Gull Point. My brother Hereward rows a little boat on a little lake up at Ashford and calls it fishing. Don't tell him I said so. Tell him exactly that.",
        options: [{ text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "boats" }, text: "Tide's turning. What is it?" }, { if: { opinion: 40 }, text: "My friend! Sit, have a drink." }, "What is it?"],
        options: [
          { text: "You look troubled.", if: { noQuest: "saltwood_webs" }, goto: "webs" },
          { text: "The spiders in the Saltwood are dead.", if: { quest: ["saltwood_webs", "kill"], questReady: "saltwood_webs" }, goto: "webs_done" },
          { text: "About the spiders...", if: { quest: ["saltwood_webs", "kill"] }, goto: "webs_remind" },
          { text: "Tell me about the sea.", goto: "sea" },
          { text: "Farewell." },
        ],
      },
      webs: {
        say: "My Ketil. He followed a stray dog into the Saltwood, north-west of here, deep in where the pines are thickest, and came out white and shaking. Spiders, he says, big as a calf, with webs between the pines. He's not slept right since. Kill three of them and I'll show him they can die.",
        options: [{ text: "I'll go into the Saltwood.", do: { quest: ["saltwood_webs", "kill"] }, goto: "webs_accept" }, { text: "Not now.", goto: "hub" }],
      },
      webs_accept: { say: "North-west, deep in, where the pines are thickest. Take an antidote; Agatha has them. And take fire. Huna says they go up like dry bracken. Give me your map; I'll draw you the wood.", do: { foe: { spider: ["fire"] }, chart: ["saltwood", "saltwood_east", "saltwood_south"] }, options: [{ text: "Something else.", goto: "hub" }] },
      webs_remind: { say: "The deep Saltwood, north-west, where the pines are thickest. Three.", options: [{ text: "Something else.", goto: "hub" }] },
      webs_done: {
        say: "Three! I'll tell Ketil tonight. Here: the best of today's catch, and fifty copper. You've given the boy his sleep back.",
        do: { quest: ["saltwood_webs", "done"], world: "saltwood_webs_cleared", give: ["sea_bass", 2], coins: 50, opinion: 25, xp: 40 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      sea: {
        say: "Flounder and dabs in the bay, at any hour. Mackerel and sprats off the shingle by day, sea bass in the surf at dawn and dusk if you can land one, and cod out in the deep whenever they please. The deep water off Gull Point has fish the size of a man, turbot by daylight, and a current that'll take you to Aldermouth if you let it.",
        options: [{ text: "And at night?", goto: "sea_night" }, { text: "Something else.", goto: "hub" }],
      },
      sea_night: {
        say: "Night's when the herring come in, shoals so thick the water boils; that's when the boats go out. Pollack come up from the rocks under the docks at dusk and dawn, when the light's low. And after dark the congers come out of their holes under the jetty. Mind your fingers: Ketil nearly lost one.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
