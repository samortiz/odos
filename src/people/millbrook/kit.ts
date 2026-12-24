// Kit, Osric the smith's boy (vale_03; sleeps in int_smithy). Pumps the bellows of a
// morning, plays in the square of an afternoon. Knows his father better than anyone: he
// tells you what Osric likes (a meat pie after a day at the forge) and when he is in a good
// mood (in the Arms, of an evening), and he knows the cave, from the Carter boy.

import type { PersonDef } from "../../talk";

export const kit: PersonDef = {
  name: "Kit",
  title: "the smith's boy",
  ties: [{ who: "osric", is: "father" }, { who: "godric", is: "uncle" }, { who: "His mother, Elinor", is: "mother (dead)" }],
  opinion: 10,
  looks: { kind: "village_child", variant: "madder" },
  day: [
    { from: 7, at: "vale_03/forge", doing: "forge", wander: 2.5 },
    { from: 12, at: "int_smithy/home", doing: "home", wander: 1.5 },
    { from: 13, at: "vale_03/play", wander: 5 },
    { from: 18, at: "int_smithy/home", doing: "home", wander: 1.5 },
    { from: 20, at: "int_smithy/kit_bed", sleep: true },
  ],
  asleep: ["Zzz... Da, I did pump it... I did...", "Mmh. Is it a knight? ...Zzz."],
  gifts: {
    love: ["hedgerow_pudding", "loaf_of_bread", "wedge_of_cheese", "mutton_pie"],
    like: ["@food", "@trinkets"],
    dislike: ["@fish", "@meat"],
    refuse: ["@weapons", "@drink", "goblin_ear"],
    say: { refuse: "Da says I'm not allowed those. Not till I'm twelve." },
    hint: "bread, cheese, pie. Anything to eat that isn't raw; hedgerow pudding most of all.",
  },
  work: {
    level: 1, skills: { foraging: 2, trading: 1 }, ask: 0.5, child: true, kin: "osric",
    say: {
      ask: "A job? A REAL one? I can carry things, and I can whistle, and I know where the brambles are. Da says I'm to ask for {pay} a day and not a pie. Can I have a pie as well?",
      cool: "Da says I'm not to go off with people I don't know. You could be anybody. You could be a goblin.",
      sore: "I did a whole day for you and I never got paid. Da was so quiet about it.",
      hired: "I'm a working man! I'll tell Da! I'll get my other shirt!",
      home: "I've counted all the pegs. There's nine. What'll I do now?",
      glad: "It's you! I swept! Come and see where I swept!",
      owed: "Da says I'm to ask for my {owed} and look at you till you give it me. I'm looking.",
      paid: "Thanks! I'm going to keep it in my shoe.",
      lot: "I've a bunk! With a bed under it! Nobody here makes me pump anything.",
      low: "I want my da.",
      other: "Is it about knights?",
      out: "{errand}. I'm in charge of looking.",
      pack: "{have} {pack}. I carried the heavy one. I did for a bit.",
      recalled: "Aw. All right. Race you. ...I'm racing anyway.",
      gone: "Oh. Was it the window? ...I'll go and do the bellows, then.",
    },
    family: {
      hired: "He went off with his shirt tucked in. I've never seen it tucked in. Keep him away from anything with teeth. I've a forge to run, and it's very quiet, and I find I don't care for it.",
    },
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "afraid" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      afraid: { say: "DA! DA!" },
      first: {
        say: [
          { if: { at: "forge" }, text: "Are you a knight? You don't look like a knight. I'm Kit. That's my da, at the anvil. I do the bellows. Don't touch anything, it's all hot." },
          { if: { at: "home" }, text: "You're not s'posed to be in here. ...I'm Kit. Da's the smith. Are you a knight?" },
          "Are you a knight? You don't look like a knight. I'm Kit. My da's the smith. I can whistle with two fingers. Watch. ...I can usually.",
        ],
        options: [
          { text: "Not a knight. Just a traveller.", do: { opinion: 3 }, goto: "hub" },
          { text: "A knight in disguise.", do: { opinion: 8 }, goto: "knight" },
        ],
      },
      knight: {
        say: "I KNEW it. I won't tell. Not even Da. ...Can I see your sword? Later. When Da's not looking.",
        options: [{ text: "Later.", goto: "hub" }],
      },
      hub: {
        say: [
          { if: { armed: true }, text: "Is that yours? Da could make a better one. He says." },
          { if: { at: "forge" }, text: "Can't talk long, I'm on the bellows. Da gets cross if the fire drops." },
          { if: { hour: [18, 24] }, text: "I'm s'posed to be in bed soon. I'm not tired. I'm never tired." },
          { if: { opinion: 30 }, text: "It's you! Hello! Hello!" },
          { if: { met: true }, text: "You again! Have you got any bread?" },
          "What?",
        ],
        options: [
          { text: "What does your father like?", once: true, goto: "da" },
          { text: "When's the best time to talk to your da?", if: { met: true }, once: true, goto: "mood" },
          { text: "What's in the cave up the lane?", if: { notWorld: "cave_cleared" }, goto: "cave" },
          { text: "Do you know the ring of rocks, west of here?", if: { noQuest: "millbrook_waystone" }, goto: "ring" },
          { text: "Is this your stone?", if: { quest: ["millbrook_waystone", "find"], questReady: "millbrook_waystone" }, goto: "ring_done" },
          { text: "Where did you hide that stone?", if: { quest: ["millbrook_waystone", "find"], lacks: "millbrook_waystone" }, goto: "ring_remind" },
          { text: "Hungry? Here, have some bread.", if: { has: "loaf_of_bread" }, once: true, do: { take: "loaf_of_bread", opinion: 15, world: "fed_child" }, goto: "loaf_of_bread" },
          { text: "Off you go, then." },
        ],
      },
      da: {
        say: "Pie. Meat pie, from Maud's, when he's done at the anvil. And mead, but only at the Arms, 'cause he says mead at home is how Uncle Godric went soft. He hates goblin swords. He says they're only fit for nails.",
        do: { tastes: { who: "osric", love: ["mutton_pie", "flask_of_mead"], dislike: ["rusty_falchion"] } },
        options: [{ text: "Thanks, Kit.", goto: "hub" }],
      },
      mood: {
        say: "At the Arms, after supper, when he's had his mead. He's nice then. In the mornings he only grunts. And don't talk to him while he's quenching, he'll go red all up his neck.",
        options: [{ text: "I'll remember.", goto: "hub" }],
      },
      cave: {
        say: "Spiders! Big ones! Ned Carter went in and came out all white and now he doesn't talk. Tom went in too, and he came back without his da's horn. Annot cried. I'm not s'posed to know that.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      ring: {
        say: "I found a stone in it! A flat one, with a mill-wheel on. It was my lucky stone. Then I was standing in the ring and it HUMMED. In my hand. So I ran, and I ran the wrong way, and there was a hut with nobody in it, and I put it in the box and shut the lid. I want to know if it's still humming. I'm not scared. I'm busy.",
        options: [{ text: "I'll fetch it for you.", do: { quest: ["millbrook_waystone", "find"], opinion: 5 }, goto: "ring_remind" }, { text: "Best leave it there.", goto: "hub" }],
      },
      ring_remind: {
        say: "In the box in the wildfowler's hut. It's south-west, ever so far, before you get to the big trees. Bram knows about it. Don't tell Da I went.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      ring_done: {
        say: "That's it! Is it humming? ...It likes you. You have it. Old Wystan says there's a ring by every town, and if you carry the right stone into any of them you come out at the stone's own one. That's ours, it's got our wheel on. So you can always come home. Tell me if it hurts.",
        do: { quest: ["millbrook_waystone", "done"], opinion: 15, xp: 30 },
        options: [{ text: "Thank you, Kit.", goto: "hub" }],
      },
      loaf_of_bread: {
        say: "Thanks! It's all mine? Don't tell Da, he'll say I've had my dinner.",
        options: [{ text: "Off you go.", goto: "hub" }],
      },
    },
  },
};
