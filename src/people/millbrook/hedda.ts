// Hedda, a weaver in Millbrook. Weaves at home (int_cottage) morning and afternoon, goes to the
// well at midday for water and talk, and is abed by nine; she never sets foot in the Arms. Her
// husband drank himself to death and her son Rob is away soldiering. Buys spider silk. Her quarrel with Bram over
// the boundary stone is the quest "stone": talk Bram round (world flag stone_moved) and she is
// grateful. Gives bread, and at last her son's tunic, as she comes to like you. A dyer as well
// as a weaver: at home she buys dye plants and nettle fibre (her shop), and teaches the dye
// plants to those who already know their weeds (Foraging up to level 9). Her mother dyed and
// brewed both: Hedda knows what three colours are good for in the pot (brewing hints).

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

/** What a dyer and weaver wants from the hedgerows (forage.ts). */
const DYES = [
  "yellow_dock_root", "cornflower_petals", "gorse_flowers", "alder_bark", "flag_iris_root", "oak_gall", "spindle_berries",
  "elderberries", "bilberries", "heather_tips", "kingcup_petals", "nettle_fibre", "birch_bark", "crottle",
];

export const hedda: PersonDef = {
  name: "Hedda",
  title: "weaver",
  ties: [
    { who: "bram", is: "neighbour (the boundary stone between them)" }, { who: "aldous", is: "neighbour" },
    { who: "Rob, her son, with the earl's men", is: "son (away soldiering)" },
    { who: "hilda", is: "sister (a spinner in Ashford; they quarrelled over their mother's loom)" },
  ],
  looks: { kind: "market_woman", variant: "sable_madder" },
  day: [
    { from: 6, at: "int_cottage/loom", doing: "home", sit: true },
    { from: 12, at: "vale_03/well", wander: 1.5, acts: ["talk"] },
    { from: 14, at: "int_cottage/loom", doing: "home", sit: true },
    { from: 21, at: "int_cottage/hedda_bed", sleep: true },
  ],
  asleep: ["Who's there? Rob? ...Rob?", "Get out of my house! ...Zzz."],
  shop: {
    name: "Hedda's Dye Pots",
    kinds: ["herbs"],
    say: [
      { if: { opinion: 30 }, text: "Let's see your basket. You've a better eye for colour than you used to." },
      "Dye stuff, and fibre. Roots, barks, flowers that give a colour. Not your posies, mind: I can't dye with a daisy.",
    ],
    sells: [],
    buys: buys(DYES),
  },
  gifts: {
    love: ["spider_silk", "sheepskin", "prime_sheepskin", "wild_rose_petals"],
    like: ["@food", "@hides", "@clothes", "@flowers"],
    dislike: ["@drink"],
    refuse: ["goblin_ear"],
    say: {
      love: "{item}! Oh, that's lovely. Thank you, truly.",
      dislike: "I don't touch drink. Not since my husband. ...But I'll find a use for it.",
      refuse: "Ugh! Take that away. What sort of a gift is that?",
    },
    hint: "spider silk and good fleece for the loom, and flowers; wild roses most of all (her mother's). She doesn't drink.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: "Out of my house. Out!" },
      first: {
        say: [
          { if: { at: "well" }, text: "You'd be the one walking about with a sword. I'm Hedda; I weave, in the cottage behind the mayor's. Did you want something, or only the water?" },
          "Oh! The door was open, I suppose. You'd be the one walking about with a sword. I'm Hedda. Did you want something, or did you only come to drip on my floor?",
        ],
        options: [
          { text: "Sorry to intrude. I'm new to Millbrook.", do: { opinion: 5 }, goto: "hub" },
          { text: "What's that on the loom?", goto: "loom" },
          { text: "I go where I like.", do: { opinion: -10 }, goto: "hub" },
        ],
      },
      hub: {
        say: [
          { if: { armed: true, at: "home" }, text: "Put that away in my house. I'll not have steel out by the hearth." },
          { if: { at: "well", world: "stone_moved" }, text: "Lovely day for it. Everything's lovelier with the stone where it should be." },
          { if: { at: "well" }, text: "Don't mind me, I'm only drawing water. And listening. Mostly listening." },
          { if: { hour: [19, 24] }, text: "It's late to be calling. Say what you want; I'm for my bed." },
          { if: { quest: ["stone", "hedda"] }, text: "You! Come here. Is it true? Bram's moving the stone?" },
          { if: { opinion: 50 }, text: "Sit down, sit down. I've a pot on." },
          { if: { below: -15 }, text: "What now?" },
          { if: { met: true }, text: "Back again? Mind the loom." },
          "Well?",
        ],
        options: [
          { text: "It's true. He'll move it back.", if: { quest: ["stone", "hedda"] }, goto: "stone_thanks" },
          { text: "I've a letter for you, from your sister Hilda.", if: { quest: ["hildas_letter", "hedda"], has: "hildas_letter" }, goto: "hildas_letter" },
          { text: "What's on the loom?", if: { not: "silk_told" }, goto: "loom" },
          {
            text: "I've brought spider silk.",
            if: { flag: "silk_told", has: "spider_silk" },
            sell: { item: "spider_silk", each: 30 },
            do: { opinion: 4 },
            goto: "silk_paid",
          },
          { text: "Tell me about Bram.", if: { notWorld: "stone_moved" }, goto: "bram" },
          { text: "Do you buy dye plants? (Trade)", shop: true },
          { text: "Which plants give a colour?", if: { at: "home" }, goto: "dyes" },
          { text: "Does a colour mean anything, besides the dye?", if: { opinion: 10 }, goto: "colours" },
          { text: "Could you spare a bite to eat?", if: { opinion: 20 }, once: true, goto: "loaf_of_bread" },
          { text: "Who is the tunic on the peg for?", if: { opinion: 45 }, once: true, goto: "tunic" },
          { text: "Farewell." },
        ],
      },
      hildas_letter: {
        say: "From Hilda? Give it here. ...Three years. Three years, over a loom, and she writes that she's sorry first, the wretch, so I can't be. ...Tell her: come at Martinmas. Tell her I've kept the loom oiled, and it's hers to use while she's here. And tell her she spins too tight. No, don't tell her that.",
        do: { take: "hildas_letter", quest: ["hildas_letter", "hilda"], opinion: 10, xp: 15 },
        options: [{ text: "I'll tell her.", goto: "hub" }],
      },
      loom: {
        say: "Linen, for Maud's tables. I'd do finer work if I had the thread for it. Spider silk, now, that's thread. The city weavers pay a fortune for it, and here's me with a cave full of it under the Greyfells, just west of the village, and nobody with the nerve to fetch it.",
        do: { set: "silk_told", quest: ["silk", "open"] },
        options: [
          { text: "I might fetch some.", goto: "hub" },
          { text: "Spiders? No, thank you.", goto: "hub" },
        ],
      },
      colours: {
        say: "My mother said so. She dyed and she brewed, and she said the colour of a thing tells you what's in it. Yellow things hold the lightning. Red fruit keeps the winter out of your bones. And white roots keep goblins off, and robbers too: she hung ramsons over the door. That's all I had from her; the rest she took with her.",
        do: { lore: ["yellow_lightning", "red_fruit_warms", "white_roots"] },
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      silk_paid: {
        say: "Look at it. Look at it! Strong as wire and fine as hair. Here, and don't spend it all at the Arms.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      bram: {
        say: [
          { if: { quest: ["stone", "bram"] }, text: "Have you talked to him yet? He'll say it was always there. It was not always there." },
          "Bram? Bram moved the boundary stone a full yard into my garden, two winters ago, and swears it was always there. It was not always there. My mother planted that rose and now it's on his side.",
        ],
        options: [
          { text: "I'll have a word with him.", if: { noQuest: "stone" }, do: { quest: ["stone", "bram"], opinion: 3 }, goto: "hub" },
          { text: "I'd rather stay out of it.", goto: "hub" },
        ],
      },
      stone_thanks: {
        say: "He never! Two years I've been at him. Here, I baked this morning; take them, and come by whenever you like. And sit a moment: I'll show you my mother's draught against goblins. There's goblins in the Pines again; better you know it than nobody.",
        do: { quest: ["stone", "done"], give: ["loaf_of_bread", 3], recipe: "potion_goblin_ward", opinion: 20, xp: 15 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      dyes: {
        say: [
          { if: { skill: ["foraging", 9] }, text: "You know them as well as I do. Better, I'd wager: you're out in the hedges and I'm in here. Bring me what you find." },
          { if: { skillUnder: ["foraging", 4] }, text: "Every one of them, if you know which part to take, and you don't yet. Learn your weeds first: Ailith will show you, out by her racks. Then come back to me." },
          { if: { below: 10 }, text: "My mother's lore, and her mother's. I don't hand it out to every stranger that drips on my floor." },
          "My mother's lore, and her mother's. Woad and madder you buy from the merchants, but the hedges give the rest, if you know which root and which bark. Thirty copper, and I'll tell you what I know.",
        ],
        options: [
          { text: "Teach me", if: { skill: ["foraging", 4], skillUnder: ["foraging", 9], opinion: 10, coins: 30 }, do: { coins: -30, boost: ["foraging", 9], opinion: 3 }, goto: "lesson_dyes" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      lesson_dyes: {
        say: "Dock root and gorse for yellow; alder bark and iris root, boiled with a rusty nail, for black. Cornflowers for a blue that won't last, bilberries and elder for purple, heather for a green-gold. Oak galls make ink. Take the root in autumn, the bark in spring, and never more than the plant can spare. Bring me what you find.",
        options: [{ text: "Thank you, Hedda.", do: { opinion: 3 }, goto: "hub" }],
      },
      loaf_of_bread: {
        say: "Thin as a rake, you are. Here, take two. Don't tell Maud, she'd want paying.",
        do: { give: ["loaf_of_bread", 2] },
        options: [{ text: "Thank you, Hedda.", do: { opinion: 2 }, goto: "hub" }],
      },
      tunic: {
        say: "My boy's. Rob. He went for a soldier with the earl's men, four years at Michaelmas. I made it for when he came home. ... It will fit you better than it'll ever fit him now. Take it. No, take it, before I change my mind.",
        do: { give: "madder_tunic", opinion: 5 },
        options: [{ text: "I'll look after it.", goto: "hub" }],
      },
    },
  },
};
