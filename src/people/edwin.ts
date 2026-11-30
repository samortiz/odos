// Edwin, an old fisherman, Maud's father. Fishes off the dock on Ashford lake (vale_01) from
// dawn, carries his catch up to the Arms in Millbrook of an afternoon (and sits an hour by the
// fire), back to the dock for the evening rise, and sleeps in his hut above it (int_edwin).
// On the dock he sells a rod and teaches fishing with it (10 copper for both, the first time) (the Fishing trade, level 1), and
// buys fish. Has his father's lore of frost and of quick legs (the lore of the virtues).

import type { PersonDef } from "../talk";
import { FISH } from "../rpg";
import { buys } from "./trade";

export const edwin: PersonDef = {
  name: "Edwin",
  title: "old fisherman",
  opinion: 5,
  ties: [{ who: "maud", is: "daughter" }, { who: "annot", is: "granddaughter" }, { who: "tom", is: "grandson" },
    { who: "ragna", is: "sister (the alewife of the Gull, in Gullhaven)" }, { who: "alnoth", is: "nephew (the fisherman, in Ashford)" },
    { who: "gytha", is: "his nephew's wife (in Ashford)" },
  ],
  looks: { kind: "village_elder", variant: "woad" },
  day: [
    { from: 5, at: "vale_01/dock", wander: 0, acts: ["work"] },
    { from: 14, at: "int_hall/fire_b", doing: "arms", sit: true, acts: ["talk"] },
    { from: 17, at: "vale_01/dock", wander: 0, acts: ["work"] },
    { from: 20, at: "int_edwin/home", doing: "home", wander: 0.8 },
    { from: 21, at: "int_edwin/edwin_bed", sleep: true },
  ],
  asleep: ["Shh... he's biting... shh...", "The pike... three times..."],
  shop: {
    name: "Edwin's Dock",
    kinds: ["fish"],
    say: [
      { if: { knows: ["fishing", false] }, text: "I'll buy fish off anyone. Rods I sell to them as I've taught." },
      "Fish, is it? Let's see what you've caught. And a rod, if you've broken yours.",
    ],
    // A rod comes with a lesson first (the "offer" node).
    sells: [{ item: "fishing_rod", price: 40, if: { knows: ["fishing", true] } }],
    buys: buys(FISH.map((f) => f.id)),
  },
  gifts: {
    love: ["dish_fish_stew", "mead", "cheese", "meat_pie"],
    like: ["@food", "@drink", "@meat"],
    dislike: ["@fish"],
    say: {
      love: "{item}! Now that's a treat for an old man on a cold dock.",
      dislike: "Fish? To me? I've a basket of the things.",
    },
    hint: "anything that isn't raw fish. Cheese and mead, for choice, and a fisherman's stew, oddly.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      lore: {
        say: "My father swore there's a cold in {nature:frost} that would stop a pike mid-bite, if you boiled it down right. Never saw it myself. And for quick legs, he'd say, look to {hue:swiftness}. He was the slowest man on the lake, my father, so make of that what you will.",
        do: { lore: [["frost", "nature"], ["swiftness", "hue"]] },
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      cold: { say: "Go and frighten someone else's fish." },
      first: {
        say: [
          { if: { at: "arms" }, text: "Edwin. Maud's my girl; I bring her the fish. You'll want the dock on Ashford lake, if it's fishing; I'm only here for my hour by the fire." },
          { if: { at: "home" }, text: "Who's that? Edwin's my name, and this is my hut, and I'm off to my bed. The dock, in the morning." },
          "Shh. ... There, you've put him off. Big perch, he was. Edwin. I've fished this water since the old mill was new. Sit if you're sitting, but sit quiet.",
        ],
        options: [
          { text: "Sorry. Any luck today?", do: { opinion: 4 }, goto: "luck" },
          { text: "Could you teach me to fish?", if: { knows: ["fishing", false], at: "dock" }, goto: "offer" },
          { text: "Fishing's for idlers.", do: { opinion: -8 }, goto: "idlers" },
        ],
      },
      idlers: {
        say: "Is it now. You'll eat the idler's roach fast enough when the bread runs out.",
        options: [{ text: "Fair enough.", goto: "hub" }, { text: "Farewell." }],
      },
      luck: {
        say: [
          { if: { skill: ["fishing", 10] }, text: "Not as much as you, by the look of your basket. You've the knack now. Try the deep water for pike, if you've the patience." },
          "Roach, roach and a perch. Lake fish. The trout keep to running water, up the Ash and the brooks, and there's a pike out in the deep middle as long as your leg. I've had him on the hook three times.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      family: {
        say: "My sister Ragna keeps the Gull in Gullhaven; she was always the clever one. My nephew Alnoth in Ashford, who I taught to fish; his wife Gytha sells the catch. Old Thurkil fished the mere at Meresend, under the Greyfells, till his knees went and he took his family to Ashford; that's his cottage you've got.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      hub: {
        say: [
          { if: { at: "arms" }, text: "My hour by the fire. Rods and lessons are on the dock, not in my daughter's taproom." },
          { if: { at: "home" }, text: "I'm for my bed. The dock, in the morning." },
          { if: { armed: true }, text: "Put the blade away, you'll scare the water." },
          { if: { hour: [17, 21] }, text: "Evening rise. Best fishing of the day, if you'll keep quiet." },
          { if: { opinion: 40 }, text: "There's my fishing friend. They're biting today." },
          { if: { met: true }, text: "Back again? Quiet now." },
          "Mm?",
        ],
        options: [
          { text: "Teach me to fish.", if: { knows: ["fishing", false], at: "dock" }, goto: "offer" },
          { text: "I've lost my rod. Have you another?", if: { knows: ["fishing", true], lacks: "fishing_rod", at: "dock" }, goto: "rod" },
          { text: "How are they biting?", goto: "luck" },
          { text: "Any tips?", if: { knows: ["fishing", true] }, goto: "tips" },
          { text: "Let's trade. (Fish and rods)", shop: true },
          { text: "Where should I fish?", goto: "where" },
          { text: "Any old fishermen's lore?", if: { opinion: 10 }, goto: "lore" },
          { text: "Have you family beyond Millbrook?", goto: "family" },
          { text: "Farewell." },
        ],
      },
      where: {
        say: [
          { if: { knows: ["fishing", false] }, text: "Learn to hold a rod first. ...Oh, all right. Every water has its own fish, that's the whole secret. What do you want to know?" },
          "Depends what you're after. Every water has its own fish: lake, river, brook, marsh, and the salt at the river mouth. Ask.",
        ],
        options: [
          { text: "What's in the lake?", goto: "w_lake" },
          { text: "And the Ash?", goto: "w_river" },
          { text: "The brooks?", goto: "w_brook" },
          { text: "Where would I find eels?", goto: "w_eels" },
          { text: "Where are the salmon?", goto: "w_salmon" },
          { text: "What about the sea?", goto: "w_sea" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      w_lake: {
        say: "This lake? Roach and perch, that any fool can catch. Bream once you've a bit of patience, a tench now and then. And the pike lie out in the deep middle, where it's deepest: cast long off the end of my dock. You'll want years at it before one stays on.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_river: {
        say: "The Ash runs fast and cold. Gudgeon and chub in the slack water, trout in the runs, and up in the Pines where it's clear, grayling, if you're good. No pike in moving water, and no bream.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_brook: {
        say: "The Mill Brook by the village and the creek up in the Pines are too small for much. Gudgeon by the handful, and little trout, if you keep your shadow off the water. Good for learning on.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_eels: {
        say: "Eels like mud. The marsh up in the Pines, where the creek spreads out before it meets the Ash: eels, and tench as fat as piglets. Or the Ash mouth below the lake, where the salt comes in. A few in the lake, but not many.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_salmon: {
        say: [
          { if: { skill: ["fishing", 20] }, text: "You're ready to try. Go down the Ash, west out of the lake, to the mouth where the river meets the sea. They run in with the tide. One or two get up the Ash itself, but that's luck." },
          "Salmon? Ha. Down at the Ash mouth, west of the lake, where they run in from the sea. But you'll want a lifetime at it before one stays on your hook. Catch me a pike first.",
        ],
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_sea: {
        say: "I'm a lake man; never fished salt. Flatfish in the mud at the river mouth, they say, and mackerel off the shingle, and sea bass in the surf for them as can land 'em. Gilbert's been down the coast; ask him.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      offer: {
        say: [
          { if: { has: "fishing_rod" }, text: "You've a rod already, I see. Ten copper and I'll show you how to hold it so the fish don't laugh." },
          "Can't fish with your fingers. I make rods, hazel and horsehair. Ten copper and you'll have one, and the lesson with it. I'd rather see the lake fished than a rod on my wall.",
        ],
        options: [
          { text: "Buy a rod and learn (10 copper)", if: { lacks: "fishing_rod" }, buy: { item: "fishing_rod", price: 10 }, do: { teach: "fishing", opinion: 4 }, goto: "lesson" },
          { text: "Teach me with my own rod (10 copper)", if: { has: "fishing_rod", coins: 10 }, do: { coins: -10, teach: "fishing", opinion: 2 }, goto: "lesson" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      lesson: {
        say: "Right. Rod in your hand, not in your pack. Cast out into the deep water, not the shallows, and from close to the bank. Then wait. Watch the float: when it bobs, that's him nibbling. Leave it! Strike when it goes right under, or when it's drawn off across the water, and be quick about it. You'll lose plenty at first. Roach and perch to start with; the trout come to a patient hand, and the eels and the pike only to an old one like me.",
        options: [{ text: "Thank you, Edwin.", do: { opinion: 3 }, goto: "hub" }],
      },
      rod: {
        say: "Careless. A new one's forty copper: the cheap one was for learning on.",
        options: [
          { text: "Show me your rods. (Trade)", shop: true, goto: "hub" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      tips: {
        say: [
          { if: { skill: ["fishing", 18] }, text: "Nothing I can teach you now. Go after the old pike in the deep middle of the lake, and the salmon at the Ash mouth when they run in from the sea." },
          { if: { skill: ["fishing", 5] }, text: "You're getting the way of it. Now learn your waters: every one has its own fish. Ask me where, if you like. The more you fish, the sooner they bite, and the better fish come." },
          "Patience. The more you fish, the sooner they bite, and the fewer you lose. There's no other trick to it.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
