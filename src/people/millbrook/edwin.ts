// Edwin, an old fisherman, Maud's father. Fishes off the dock on Millbrook Lake (vale_01) from
// dawn, carries his catch up to the Arms in Millbrook of an afternoon (and sits an hour by the
// fire), back to the dock for the evening rise, and sleeps in his hut above it (int_edwin).
// On the dock he sells a rod and teaches fishing with it (10 copper for both, the first time;
// the Fishing trade, level 1), sells rods at full price to anyone, and buys fish. Has his father's brewing hints: cold things, and roots against lightning.

import type { PersonDef } from "../../talk";
import { FISH } from "../../data/fish";
import { buys } from "../trade";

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
      { if: { knows: ["fishing", false] }, text: "A rod, is it? Buy it with a lesson and I'll let it go cheap; ask me." },
      "Fish, is it? Let's see what you've caught. And a rod, if you've broken yours.",
    ],
    // Full price here; cheap with a lesson (the "offer" node).
    sells: [{ item: "fishing_rod", price: 40 }],
    buys: buys(FISH.map((f) => f.id)),
  },
  gifts: {
    love: ["fishermans_stew", "flask_of_mead", "wedge_of_cheese", "mutton_pie"],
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
        say: "My father swore blue and white things hold a cold that would stop a pike mid-bite, if you boiled them down right. Never saw it myself. And roots from wet ground, he'd say, draw the lightning down away from you; he'd chew a bulrush root through every thunderstorm. He was struck twice, my father, so make of that what you will.",
        do: { lore: ["blue_cold", "wet_roots"] },
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      cold: { say: "Go and frighten someone else's fish." },
      first: {
        say: [
          { if: { at: "arms" }, text: "Edwin. Maud's my girl; I bring her the fish. You'll want the dock on Millbrook Lake, if it's fishing; I'm only here for my hour by the fire." },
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
          "Roach, roach and a perch. Lake fish. The trout keep to running water, up the Ash River and the brooks, and there's a pike out in the deep middle as long as your leg. I've had him on the hook three times.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      family: {
        say: [{ if: { owns: ["player_home", true] }, text: "My sister Ragna keeps the Gull in Gullhaven; she was always the clever one. My nephew Alnoth in Ashford, who I taught to fish; his wife Gytha sells the catch. Old Thurkil fished Grey Lake, under the Greyfells, till his knees went and he took his family to Ashford; and now you have his cottage. Mind the jetty, it was always loose." }, "My sister Ragna keeps the Gull in Gullhaven; she was always the clever one. My nephew Alnoth in Ashford, who I taught to fish; his wife Gytha sells the catch. Old Thurkil fished Grey Lake, under the Greyfells, till his knees went and he took his family to Ashford; his cottage stands empty up there yet, locked, for want of a buyer."],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      hub: {
        say: [
          { if: { fell: "tom", below: 0 }, text: "That was my grandson you took up the road. Say what you want, and let me fish." },
          { if: { fell: "tom" }, text: "I'd have taught him to fish, if he'd ever sat still. ...Well. The line's in the water. What is it?" },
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
          { text: "How do you cook what you catch?", if: { knows: ["fishing", true], recipe: ["fishermans_stew", false] }, do: { recipe: "fishermans_stew" }, goto: "stew" },
          { text: "Let's trade. (Fish and rods)", shop: true },
          { text: "Where should I fish?", goto: "where" },
          { text: "Does it matter where on the water I cast?", if: { knows: ["fishing", true] }, goto: "spots" },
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
          { text: "And the Ash River?", goto: "w_river" },
          { text: "The brooks?", goto: "w_brook" },
          { text: "Where would I find eels?", goto: "w_eels" },
          { text: "Where are the salmon?", goto: "w_salmon" },
          { text: "What about the sea?", goto: "w_sea" },
          { text: "Does the hour matter?", goto: "w_when" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      w_lake: {
        say: "This lake? Roach and perch, that any fool can catch, and bleak and rudd at the top on a sunny day. Bream once you've a bit of patience, from dusk on; tench at dawn or in the dark; a carp, if you'll sit up from midnight to sunrise. The pike lie out in the deep middle, of a morning or by day: cast long off the end of my dock. You'll want years at it before one stays on. And down in the deepest water on a black night, burbot.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_river: {
        say: "The Ash runs fast and cold. Gudgeon and chub in the slack water at any hour, dace and bleak by day, trout in the runs at dawn and dusk. Up in the Pines where it's clear, grayling by day, if you're good. Barbel grub along the fast bottom from dusk into the night, and lampreys come up out of the sea in the dark. No pike in moving water, and no bream.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_brook: {
        say: "Millbrook Creek by the village and the creek up in the Pines are too small for much. Gudgeon by the handful at any hour, minnows by day, and stone loach out from under the stones after dark. Dace in the runs, and little trout at dawn and dusk, if you keep your shadow off the water. Good for learning on.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_eels: {
        say: "Eels like mud, and the dark: from dusk through the night, and by day you'll catch none. The marsh up in the Pines, where the creek spreads out before it meets the Ash River: eels, tench as fat as piglets, rudd by day and crucian carp at dawn and dusk. Or the mouth of the Grey River, west of Grey Lake past the Greyfells, where the salt comes in. A few in the lake, but not many.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_salmon: {
        say: [
          { if: { skill: ["fishing", 20] }, text: "You're ready to try. Go up to Grey Lake and follow the Grey River west out of it, through the Greyfells, to where it meets the sea. They run in at dawn and through the day; after dark it's the sea trout come up instead. One or two salmon get up the rivers themselves, but that's luck." },
          "Salmon? Ha. Down at the mouth of the Grey River, west past Grey Lake, where they run in from the sea at dawn and by day. But you'll want a lifetime at it before one stays on your hook. Catch me a pike first.",
        ],
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_sea: {
        say: "I'm a lake man; never fished salt. Flatfish in the mud at the river mouth at any hour, they say, smelt there at dusk, mackerel off the shingle by day, and sea bass in the surf at dawn and dusk for them as can land 'em. Gilbert's been down the coast; ask him, or Ulf in Gullhaven.",
        options: [{ text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_when: {
        say: "More than anything but the water. Roach and gudgeon and chub will take at any hour; most won't. The little ones like the sun: minnows, bleak, rudd, and grayling up in the Pines. Trout and perch feed at the edges of the day, dawn and dusk. And some only come out in the dark: eels, barbel, burbot. Fish the evening rise once and you'll see.",
        options: [
          { text: "Which bite in the dark?", goto: "w_night" },
          { text: "And at first light?", goto: "w_dawn" },
          { text: "And elsewhere?", goto: "where" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      w_night: {
        say: "Eels from dusk, and bream and tench go on till morning. Barbel in the river, burbot down deep in the lake, stone loach in the brooks. Lampreys and sea trout run up out of the salt in the dark, and the sea folk go out for herring and conger by night, they tell me. Take a lantern, and don't fall in.",
        options: [{ text: "And at first light?", goto: "w_dawn" }, { text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      w_dawn: {
        say: "First light's the best hour there is. Trout and perch and tench, carp if you sat up for them, pike after. The char come up out of the cold deep of a lake only then, Grey Lake for choice, and by full day they're gone. And at the Grey River's mouth they say a sturgeon will come up at dawn, once in a lifetime.",
        options: [{ text: "Which bite in the dark?", goto: "w_night" }, { text: "And elsewhere?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      offer: {
        say: [
          { if: { has: "fishing_rod" }, text: "You've a rod already, I see. Ten copper and I'll show you how to hold it so the fish don't laugh." },
          "Can't fish with your fingers. I make rods, hazel and horsehair. Ten copper and you'll have one, and the lesson with it. I'd rather see the lake fished than a rod on my wall.",
        ],
        options: [
          { text: "Buy a rod and learn", if: { lacks: "fishing_rod" }, buy: { item: "fishing_rod", price: 10 }, do: { teach: "fishing", opinion: 4 }, goto: "lesson" },
          { text: "Teach me with my own rod", if: { has: "fishing_rod", coins: 10 }, do: { coins: -10, teach: "fishing", opinion: 2 }, goto: "lesson" },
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
      spots: {
        say: "Matters more than the rod. Cast long, past the shallows: the fish are shy of the bank, and the big ones shyer. Perch and chub lie in the shade under a bridge, or under my dock here. Trout and grayling in the fast water down the middle of a river, roach and tench in the slack. And where two waters meet, a brook into the Ash River or the Ash River into the lake, everything gathers for what the current brings. Best of all for a big fish. Only don't sit on one spot all day: take a dozen out of it and the rest go quiet. Move along and come back.",
        options: [{ text: "And which water for which fish?", goto: "where" }, { text: "Something else.", goto: "hub" }],
      },
      stew: {
        say: "Cook it? Gut it, into the pot with a root, any root, and leave it be while you mend your line. Forty years I've eaten that, and our Maud says it's spite keeps me going. It's the stew.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      tips: {
        say: [
          { if: { skill: ["fishing", 18] }, text: "Nothing I can teach you now. Go after the old pike in the deep middle of the lake, and the salmon at the Grey River's mouth when they run in from the sea." },
          { if: { skill: ["fishing", 5] }, text: "You're getting the way of it. Now learn your waters: every one has its own fish, and every spot on a water its own, too. Ask me, if you like. The more you fish, the sooner they bite, and the better fish come." },
          "Patience. The more you fish, the sooner they bite, and the fewer you lose. There's no other trick to it.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
