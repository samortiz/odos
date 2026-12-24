// Godric, a woodcutter, Osric the smith's brother. Fells at the edge of the clearing in
// Greystone Pines (vale_02) from dawn to dusk, and lives in the hut there (int_godric). At
// work he sells a felling axe and teaches woodcutting (the Woodcutting trade, level 1), and
// buys firewood, timber and yew. Knows a woodsman's brewing hints: brown roots for strength, bark for
// a hard skin.

import type { PersonDef } from "../../talk";
import { buys } from "../trade";

export const godric: PersonDef = {
  name: "Godric",
  title: "woodcutter",
  ties: [{ who: "osric", is: "brother" }, { who: "kit", is: "nephew" }, { who: "wybert", is: "a fellow woodsman (in Hillcrest)" }, { who: "osmund", is: "sells him timber (in Gullhaven)" }, { who: "cynric", is: "fells their cordwood (the charcoal burners)" }],
  looks: { kind: "labourer", variant: "sable_fair" },
  day: [
    { from: 5, at: "vale_02/felling", wander: 1.5, acts: ["work"] },
    { from: 12, at: "int_godric/home", doing: "home", wander: 0.8 },
    { from: 13, at: "vale_02/felling", wander: 1.5, acts: ["work"] },
    { from: 20, at: "int_godric/home", doing: "home", wander: 0.8 },
    { from: 21, at: "int_godric/godric_bed", sleep: true },
  ],
  asleep: ["Timber! ...Zzz.", "Goblins? ...No. Zzz."],
  shop: {
    name: "Godric's Woodpile",
    kinds: ["timber"],
    say: [
      { if: { skill: ["woodcutting", 12] }, text: "Yew's what I want. The bowyer pays well, and so do I." },
      "Firewood, timber, yew. I'll take what you cut, and sell you an axe that won't bounce off a trunk.",
    ],
    // The axe comes with a lesson first (the "offer" node).
    sells: [{ item: "felling_axe", price: 150, if: { knows: ["woodcutting", true] } }],
    buys: buys(["firewood", "sound_timber", "yew_stave"]),
  },
  gifts: {
    love: ["herb_roast_meat", "flask_of_mead", "mutton_pie", "beef", "prime_beef"],
    like: ["@food", "@drink", "@meat"],
    dislike: ["@wood"],
    say: {
      love: "{item}! That's better than another week of pottage. Thank you!",
      dislike: "Wood? To a woodcutter? You've a sense of humour.",
    },
    hint: "a pie, a joint of beef, mead; herb-roast meat best of all. Not wood; he's up to his neck in it.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      lore: {
        say: "My grandad said a woodsman's strength comes from brown roots and nuts, boiled down, and he could fell an oak before breakfast. And bark, he said, hardens the skin: bark, and whatever else the trees give. He never cut himself in fifty years. I have. Often.",
        do: { lore: ["brown_roots", "bark_skin"] },
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      cold: { say: "I've an axe in my hand and no wish to use it on you. Walk on." },
      first: {
        say: [
          { if: { at: "home" }, text: "Who's at my door? ...A traveller. Godric. I cut wood at the clearing, dawn to dusk; come by there if you want anything of me." },
          "Ho there. Stand clear of that ash, she's coming down by noon. Godric. I cut for the Millbrook folk, and the charcoal burners, and the bowyer in Hillcrest when I find him a yew. My brother's the smith in Millbrook.",
        ],
        options: [
          { text: "Good to meet you, Godric.", do: { opinion: 3 }, goto: "hub" },
          { text: "Could you teach me the trade?", if: { knows: ["woodcutting", false], at: "felling" }, goto: "offer" },
          { text: "Are there goblins in these woods?", goto: "goblins" },
        ],
      },
      goblins: {
        say: "There are. They come for my wood pile in winter, and for me if I'm slow. Keep to the clearing and you'll mostly be all right.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      hub: {
        say: [
          { if: { at: "home", hour: [12, 13] }, text: "Dinner. Bread and cheese and a quiet hour. Trade at the woodpile after." },
          { if: { at: "home" }, text: "Light's gone; so's my arm. The woodpile in the morning, if it's axes." },
          { if: { opinion: 40 }, text: "Friend! Grab a haft and make yourself useful." },
          { if: { skill: ["woodcutting", 12] }, text: "There's a proper woodsman. Find me yew, if you see it: the bowyer pays well." },
          { if: { met: true }, text: "Back for more, are you?" },
          "Hm?",
        ],
        options: [
          { text: "Teach me to cut wood.", if: { knows: ["woodcutting", false], at: "felling" }, goto: "offer" },
          { text: "How's your brother?", once: true, goto: "brother" },

          { text: "Any advice?", if: { knows: ["woodcutting", true] }, goto: "tips" },
          { text: "Let's trade. (Wood and axes)", shop: true },
          { text: "Any fishing hereabouts?", goto: "fishing" },
          { text: "Any woodsmen's lore?", if: { opinion: 10 }, goto: "lore" },
          { text: "Farewell." },
        ],
      },
      brother: {
        say: "Osric? Grumpy, I expect; he always was. I cut his charcoal wood, he mends my axes, and we don't talk about our father's will. His boy Kit's a good lad. Tell him his uncle says to mind the bellows.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      fishing: {
        say: "The Ash runs right through the Pines, clear and cold: trout at dawn and dusk, and grayling by day if you can keep still, which you can't, by the look of you. The creek's only good for gudgeon and minnows. And down where it spreads into the marsh, eels and tench, after dark, if you don't mind the midges.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      offer: {
        say: [
          { if: { tool: "axe" }, text: "You've an axe, so that's half of it. Fifteen copper and I'll show you the other half, so you don't take your own foot off." },
          "Can't cut wood with a sword, whatever the songs say. I've a felling axe here, a silver and a half, and I'll show you how to use it into the bargain.",
        ],
        options: [
          { text: "Buy the felling axe and learn", buy: { item: "felling_axe", price: 150 }, do: { teach: "woodcutting", opinion: 4 }, goto: "lesson" },
          { text: "Teach me with my own axe", if: { tool: "axe", coins: 15 }, do: { coins: -15, teach: "woodcutting", opinion: 2 }, goto: "lesson" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      lesson: {
        say: "Axe in your hand, not hung on your belt: with empty hands you'll only be picking at the bark like a forager. Pick your tree, stand square to it, and let the axe do the work. You'll get firewood at first and not much else. When you know your trees you'll find sound timber in them, and a yew, if you're good, will give you staves for bows. Each tree gives a few loads before you should leave it be.",
        options: [{ text: "My thanks.", do: { opinion: 3 }, goto: "hub" }],
      },
      tips: {
        say: [
          { if: { skill: ["woodcutting", 12] }, text: "Yew. Dark needles, red bark. Find one and take your time over it." },
          "Keep at it. The more you cut, the quicker you are, and the better the wood you find. Fallen trunks are good for firewood, but timber comes from standing trees.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
