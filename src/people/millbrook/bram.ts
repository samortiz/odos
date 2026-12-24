// Bram, a farmer in Millbrook, out with his pigs below the barn all day, home for his dinner at
// noon, at the Arms of an evening, and abed by nine (int_cottage_b) with his son Hob, the
// groom, in the other bed. Buys wolf pelts, and wants the rats at the midden killed (the
// quest "rats"). Owns up to moving the boundary stone (the quest "stone", for Hedda) only
// once he likes you well enough.

import type { PersonDef } from "../../talk";

export const bram: PersonDef = {
  name: "Bram",
  title: "farmer",
  ties: [{ who: "hedda", is: "neighbour (the boundary stone between them)" }, { who: "hob", is: "son" }],
  looks: { kind: "farmer", variant: "weld" },
  day: [
    { from: 5, at: "vale_03/pigs", wander: 3, acts: ["work"] },
    { from: 12, at: "int_cottage_b/home", doing: "home", wander: 1 },
    { from: 13, at: "vale_03/pigs", wander: 3, acts: ["work"] },
    { from: 18, at: "int_hall/middle_table", doing: "arms", sit: true, acts: ["talk"] },
    { from: 21, at: "int_cottage_b/bram_bed", sleep: true },
  ],
  asleep: ["Gerroff my pigs! ...Zzz.", "Hob? That you?"],
  gifts: {
    love: ["hunters_stew", "wolf_pelt", "prime_wolf_pelt"],
    like: ["@drink", "@meat", "@food"],
    dislike: ["@trinkets", "pork", "prime_pork"],
    say: {
      love: "A wolf's pelt! Maybe the very one that took my pig. I'll hang it on the door. Thank you!",
      dislike: "{item}? What would I want with that? ...And if it's pork: I keep pigs. I'm sick of the sight of it.",
    },
    hint: "a wolf's pelt above all; a wolf took his pig. Ale, too, and a hunter's stew. He's sick of pork plain.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: "Get out of my house before I set the dog on you." },
      first: {
        say: [
          { if: { at: "home" }, text: "Eh? Who let you in? ... Oh, you're the traveller. Bram. I farm the strip by the paddock and keep the pigs. What do you want?" },
          { if: { at: "arms" }, text: "You're the traveller! Bram. I farm the strip by the paddock and keep the pigs. You'll stand me one, I expect, now we're friends." },
          "Mind where you put your feet, that's not mud. Bram. I farm the strip by the paddock and keep the pigs. What do you want?",
        ],
        options: [
          { text: "Only to say good day.", do: { opinion: 3 }, goto: "hub" },
          { text: "Those are fine pigs you have.", do: { opinion: 8 }, goto: "pigs" },
          { text: "Your house smells of pig.", do: { opinion: -8 }, goto: "smell" },
        ],
      },
      smell: {
        say: "It's a farm. Pigs smell of pig. You smell of road, and I'm too polite to say so.",
        options: [{ text: "Fair.", goto: "hub" }, { text: "Farewell." }],
      },
      pigs: {
        say: "Fine! They're the finest pigs this side of the Ash River. Wolves had one last winter, mind. If you're ever in the Pines and see a grey with a torn ear, that's him. I'd give good money for his hide, or any wolf's.",
        do: { set: "pelts_told", quest: ["pelts", "open"] },
        options: [{ text: "I'll keep an eye out.", goto: "hub" }],
      },
      hub: {
        say: [
          { if: { armed: true }, text: "Put that away, you'll have someone's eye out." },
          { if: { at: "arms", opinion: 20 }, text: "Here, sit by me! Maud, another for my friend. They're paying." },
          { if: { at: "pigs" }, text: "Mind the sow, she's in a mood." },
          { if: { opinion: 40 }, text: "Friend! Sit. Mind the dog, she's soft but she leans." },
          { if: { below: -15 }, text: "What?" },
          { if: { met: true }, text: "You again. Well, sit if you're sitting." },
          "Well?",
        ],
        options: [
          { text: "I've wolf pelts.", if: { has: "wolf_pelt" }, sell: { item: "wolf_pelt", each: 20 }, do: { opinion: 3 }, goto: "pelts" },
          { text: "About the boundary stone...", if: { quest: ["stone", "bram"] }, goto: "stone" },
          { text: "Is there any work about the farm?", if: { noQuest: "rats" }, goto: "rats" },
          { text: "The rats at the midden are dead.", if: { quest: ["rats", "kill"], questReady: "rats" }, goto: "rats_done" },
          { text: "About your rats...", if: { quest: ["rats", "kill"] }, goto: "rats_remind" },
          { text: "Tell me about Hedda.", goto: "hedda" },
          { text: "Does nobody live out west, by the sea?", goto: "fowler" },
          { text: "Farewell." },
        ],
      },
      fowler: {  // the empty hut in saltwood_west (int_fowler_hut)
        say: "Snell did. The wildfowler. You'll find his place yet, the empty hut west of the Saltwood: south-west of here, a way short of the shore. He'd come in Saturdays with a string of duck round his neck like a mayor's chain. Then one spring a pair of geese came down on his pond, and he'd got his net over them, and he let them go. Just sat and watched them, he said, and next thing it was dark.",
        options: [{ text: "And then?", goto: "fowler_gone" }, { text: "Something else.", goto: "hub" }],
      },
      fowler_gone: {
        say: "Never netted another bird. What's a fowler to live on, that won't take fowl? Hick met him since, up north somewhere, keeping geese. Keeping them! He left his chest behind him, and told Hick whoever wants it can have it. I'd go myself, only there's the pigs.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      pelts: {
        say: [
          { if: { flag: "pelts_told" }, text: "Wolf! Good. That's one less at my pigs. The tanner in Ashford will take these off me." },
          "Wolf? I'll have those. One less at my pigs.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      hedda: {
        say: [
          { if: { world: "stone_moved" }, text: "Hedda's a fine woman, I always said so. Fine weaver. We're square now, her and me." },
          "Hedda's a fine weaver and a terrible neighbour. Her cat gets in my hen house, and she thinks I don't know.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      stone: {
        say: [
          { if: { opinion: 20 }, text: "Oh, she's set you on me, has she. ... All right. All right! It might have moved. A yard. Two foot, maybe. The plough caught it." },
          "That woman. The stone's where the stone's always been, and you can tell her I said so. And who are you, to come into a man's house asking?",
        ],
        options: [
          { text: "Then you'll move it back?", if: { opinion: 20 }, goto: "stone_yes" },
          { text: "Be fair, Bram. A yard is a yard.", if: { below: 20 }, do: { opinion: -6 }, goto: "stone_no" },
          { text: "Forget I asked.", goto: "hub" },
        ],
      },
      rats: {
        say: "Rats. Out past the horse paddock, as big as cats, and bold with it: they're into the pig-feed and they've had two of the Carters' hens. The dog won't go near them since one had her by the nose. Kill me three, and I'll pay. Mind they don't bite you: a rat-bite festers.",
        options: [
          { text: "I'll see to your rats.", do: { quest: ["rats", "kill"] }, goto: "rats_accept" },
          { text: "Rats? Find a cat.", goto: "hub" },
        ],
      },
      rats_accept: {
        say: "They're in two lots. Some at the midden, north-east of the paddock, and some in the grass to the south-east of it. Take one lot and then the other, not both at once. Go after dark: by day they're down their holes, and you'll not see a whisker. If one bites you and you go hot and shivery, see Maud: she's a potion for it.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      rats_remind: {
        say: "Three of them: some at the midden north-east of the paddock, some in the grass south-east of it. They've had another hen since.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      rats_done: {
        say: "Three! The sow'll thank you, if I don't. Here: twenty copper, and a bit of meat off my own rafters, and my old mother's way with a joint, since you'll be eating better than rats now. You've a strong stomach, I'll say that.",
        do: { quest: ["rats", "done"], world: "midden_rats_killed", coins: 20, opinion: 12, xp: 15, give: ["dried_meat", 2], recipe: "farm_roast_with_leaves" },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      stone_yes: {
        say: [
          { if: { at: "arms" }, text: "Keep your voice down! ...I'll move it Sunday after mass. And don't you tell her I said two foot. Tell her... tell her the plough caught it." },
          "I'll move it Sunday after mass. And don't you tell her I said two foot. Tell her... tell her the plough caught it.",
        ],
        do: { world: "stone_moved", quest: ["stone", "hedda"], opinion: 5, xp: 15 },
        options: [{ text: "Your secret's safe.", goto: "hub" }],
      },
      stone_no: {
        say: "A yard is a yard, he says. Out. Come back when you've learned some manners. Or brought me a wolf.",
      },
    },
  },
};
