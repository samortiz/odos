// Aldous, mayor of Millbrook. Holds forth in the square by day, drinks at the Arms of an
// evening, and lives alone in the mayor's house (int_townhouse) since his wife Joan died.
// Pays the goblin-ear bounty, and sets two starter jobs (quests "bounty", "cave" and "flock"):
// kill the four cave spiders in the cave under the Greyfells, then the lone wolf at the flock.
// Warms to you as you help. Sells the old weighhouse, and Thurkil's cottage on Grey Lake for him.

import type { PersonDef } from "../../talk";

export const aldous: PersonDef = {
  name: "Aldous",
  title: "mayor of Millbrook",
  ties: [{ who: "Joan, his late wife", is: "wife (dead)" }, { who: "hedda", is: "neighbour" }, { who: "osric", is: "neighbour" }, { who: "ealdred", is: "fellow mayor, in Ashford (they meet at the hundred-moot)" }, { who: "wenlock", is: "an old friend (the palmer)" }],
  looks: { kind: "village_elder", variant: "base" },
  day: [
    { from: 6, at: "int_townhouse/reckoning", doing: "home", sit: true },
    { from: 8, at: "vale_03/square", wander: 3, acts: ["talk"] },
    { from: 12, at: "int_townhouse/home", doing: "home", wander: 1.5 },
    { from: 13, at: "vale_03/square", wander: 5, acts: ["talk"] },
    { from: 18, at: "int_hall/long_table", doing: "arms", sit: true, acts: ["talk"] },
    { from: 22, at: "int_townhouse/aldous_bed", sleep: true },
  ],
  asleep: ["Mm? Who's... is it the hundred? ...Go away. Come to the square in the morning.", "Joan? ...Zzz."],
  gifts: {
    love: ["baked_fish_with_herbs", "flask_of_mead", "salmon"],
    like: ["@food", "@drink", "@fish", "@meat"],
    dislike: ["goblin_ear"],
    bribe: 100,
    say: {
      love: "{item}! Now that's a mayor's supper. I'm obliged to you.",
      dislike: "I pay a bounty on those. I don't want them as presents.",
      bribe: "Put that away. I'm the mayor; a gift like that from a stranger looks like a bribe, and folk talk.",
    },
    hint: "a good salmon, fish baked with herbs, or mead. Nothing costly, mind; folk would talk.",
  },
  talk: {
    start: [
      { if: { below: -50 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: {
        say: "I've nothing to say to you. Go on, before I call the men out of the Arms.",
      },
      first: {
        say: [
          { if: { at: "home" }, text: "Who's this, in the mayor's house? ...A stranger off the Ash road. I am Aldous, mayor of Millbrook, for my sins. The door's never locked, more's the pity. What brings you down the lane?" },
          { if: { at: "arms" }, text: "A stranger in the Arms, at this hour! I am Aldous, mayor of Millbrook, for my sins, and off my duty, but I'll hear you. What brings you down the lane?" },
          "A stranger off the Ash road. I am Aldous, mayor of Millbrook, for my sins. What brings you down the lane?",
        ],
        options: [
          { text: "Just passing through. It's a fine village.", do: { opinion: 5 }, goto: "hub" },
          { text: "I'm looking for work. Sword work, if you have it.", goto: "work" },
          { text: "None of your concern, old man.", do: { opinion: -10 }, goto: "rude" },
        ],
      },
      rude: {
        say: "Hm. Then keep your concerns to yourself and your blade in its sheath, and we'll get along well enough.",
        options: [
          { text: "Fair enough.", goto: "hub" },
          { text: "Farewell." },
        ],
      },
      beyond: {
        say: [
          { if: { world: "pass_open" }, text: "More than when I was young! East along the Old Road through Greystone Pines is Ashford, where the roads meet at the ford; my fellow mayor Ealdred keeps it. South down the Saltwood path is Gullhaven, fish and salt. North of Ashford up the Hill Road, Hillcrest and its sheep. And the Pass is open again, they say: over the Greyspine to Aldermouth, the earl's city. Wenlock will tell you it's all one road in the end." },
          "East along the Old Road through Greystone Pines is Ashford, where the roads meet at the ford; my fellow mayor Ealdred keeps it. South down the Saltwood path is Gullhaven, fish and salt. North of Ashford up the Hill Road, Hillcrest and its sheep, past the Holly Bush in the wood. And over the Greyspine, Aldermouth, the earl's city: but the Pass has been shut a year, with a troll at the bridge. Take it slowly. Every road gets harder the further it goes from here.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      hub: {
        say: [
          { if: { armed: true }, text: "Put up that blade while we talk, if you would. You're frightening the children." },
          { if: { at: "home", hour: [5, 9] }, text: "You've caught me at my bread and the hundred's reckoning. Well, sit. What is it?" },
          { if: { at: "home" }, text: "Come in, come in. The house is quiet enough. What is it?" },
          { if: { at: "arms", opinion: 15 }, text: "Ha! Sit down, sit down. The mayor's off his duty, but he'll stand you a word." },
          { if: { at: "arms" }, text: "The mayor's off his duty. But speak, if it can't wait for the square." },
          { if: { opinion: 50 }, text: "Ah, my friend! Sit a moment on the well-stone. My knees are not what they were." },
          { if: { opinion: 15, met: true }, text: "Good to see you again. What can Millbrook do for you?" },
          { if: { below: -15 }, text: "You again. Well?" },
          { if: { met: true }, text: "Yes? Speak up." },
          "What else can I tell you?",
        ],
        options: [
          { text: "Is there any work?", if: { not: "bounty_told" }, goto: "work" },
          {
            text: "I've brought goblin ears.",
            if: { flag: "bounty_told", has: "goblin_ear" },
            sell: { item: "goblin_ear", each: 5 },
            do: { opinion: 3 },
            goto: "paid",
          },
          { text: "Tell me about Millbrook.", goto: "village" },
          { text: "What is in the cave west of here?", if: { flag: "bounty_told", noQuest: "cave" }, goto: "cave" },
          { text: "The cave is cleared. All four spiders are dead.", if: { quest: ["cave", "kill"], questReady: "cave" }, goto: "cave_done" },
          { text: "How many must I kill, again?", if: { quest: ["cave", "kill"] }, goto: "cave_remind" },
          { text: "Any other trouble?", if: { quest: ["cave", "done"], noQuest: "flock" }, goto: "flock" },
          { text: "The wolf at the flock is dead.", if: { quest: ["flock", "kill"], questReady: "flock" }, goto: "flock_done" },
          { text: "About the wolf...", if: { quest: ["flock", "kill"] }, goto: "flock_remind" },
          { text: "You seem troubled, Aldous.", if: { opinion: 45 }, once: true, goto: "ring" },
          { text: "Is there a house to be had hereabouts?", if: { any: [{ owns: ["mill_weighhouse", false] }, { owns: ["player_home", false] }] }, goto: "houses" },
          { text: "What lies beyond Millbrook?", goto: "beyond" },
          { text: "Farewell." },
        ],
      },
      work: {
        say: "Work. Aye, there's work. Goblins have been coming down out of Greystone Pines, east over the Ash River, taking hens and worse. The hundred pays a bounty: bring me their ears and I'll pay five copper apiece out of the mayor's box. More, once I've come to trust you.",
        do: { set: "bounty_told", quest: ["bounty", "open"] },
        options: [
          { text: "Goblin ears. Charming. I'll see what I can do.", goto: "hub" },
          { text: "Five copper? For goblins?", goto: "haggle" },
        ],
      },
      haggle: {
        say: [
          { if: { opinion: 30 }, text: "It's what the hundred sets. But you've been good to us, and the box is a little heavier for you than for most." },
          "It's what the hundred sets. Do right by the village and the village will do right by you.",
        ],
        options: [{ text: "Fair enough.", goto: "hub" }],
      },
      paid: {
        say: "Ugh. They smell worse every time. There's your money, and Millbrook's thanks.",
        options: [
          { text: "Something else.", goto: "hub" },
          { text: "Farewell." },
        ],
      },
      village: {
        say: "Two dozen hearths, the brook that gives us our name, the Arms for ale and argument, and Osric's forge in the yard above the barn, with his boy Kit under everyone's feet. Maud keeps the Arms, with her Annot at the bar, and her father Edwin brings her fish up from the lake. Bram keeps pigs and his lad Hob keeps the horses; Hedda weaves, next door to the Arms, when she's not quarrelling with Bram over the boundary stone. And old Wystan and his girl Ailith, the huntress, live out by the meadow.",
        options: [
          { text: "Who is Osric?", goto: "osric" },
          { text: "A boundary stone?", goto: "stone" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      houses: {
        say: [
          { if: { owns: ["mill_weighhouse", true] }, text: "Only Thurkil's cottage now. He fished Grey Lake, up north, till his knees went; he's with his family in Ashford, and left me the key to sell it. One room, a bed, and a bunk if you can stand the company. {price:player_home}, and I send the money on." },
          { if: { owns: ["player_home", true] }, text: "The old weighhouse, on the lane south. The whole hundred's corn and wool went over its scales until Ashford took the weighing. It sleeps {sleeps:mill_weighhouse} and a master, and there's a desk for the reckoning. The box would want {price:mill_weighhouse}." },
          "Two, as it happens. The old weighhouse, on the lane south: it stands empty since Ashford took the weighing. It sleeps {sleeps:mill_weighhouse} and a master, and there's a desk for the reckoning; the box would want {price:mill_weighhouse}. Or Thurkil's cottage, up on Grey Lake: he's gone to his family in Ashford, and left me the key to sell it. That's one room with a bed and a bunk, for {price:player_home}.",
        ],
        options: [
          { text: "I'll take the weighhouse.", if: { owns: ["mill_weighhouse", false] }, do: { building: "mill_weighhouse", opinion: 8 }, goto: "weighhouse_sold" },
          { text: "I'll take the cottage on the lake.", if: { owns: ["player_home", false] }, do: { building: "player_home", opinion: 5 }, goto: "cottage_sold" },
          { text: "What would I do with a weighhouse?", if: { owns: ["mill_weighhouse", false] }, goto: "weighhouse" },
          { text: "Not today.", goto: "hub" },
        ],
      },
      weighhouse: {
        say: "Fill it! There's chests for your goods, beds with nobody in them but mice, and Millbrook has folk who'd be glad of a steady wage. It had a clerk and two porters in my father's day. I'd sooner see smoke from that chimney than keep the key in a drawer.",
        options: [{ text: "Tell me the prices again.", goto: "houses" }, { text: "Something else.", goto: "hub" }],
      },
      weighhouse_sold: {
        say: "Done! Here's the key. It sticks; lift as you turn. Down the lane south of the square, the stone house on your right. I'll tell them in the Arms that there's a light in the weighhouse again.",
        options: [{ text: "Thank you, Aldous.", goto: "hub" }, { text: "Farewell." }],
      },
      cottage_sold: {
        say: "Thurkil will be glad of it. Here's the key. North up the lane to Grey Lake, and it's on the near shore, the east side, with its own jetty. Mind the third board.",
        options: [{ text: "Thank you, Aldous.", goto: "hub" }, { text: "Farewell." }],
      },
      osric: {
        say: "Our smith. Gruff as his anvil, but honest. He'll sell to anyone with coin, but he keeps his best work back for folk he likes.",
        options: [{ text: "I'll remember that.", goto: "hub" }],
      },
      stone: {
        say: "Between their gardens. Hedda swears Bram moved it a yard her way; Bram swears it was always there. I've heard it at every hundred-moot for two years. If you can settle it you've more patience than the mayor.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      cave: {
        say: "The cave under the Greyfells, west of here where the lane runs out. Spiders: four cave spiders, no bigger than a cat, nesting in the cracks, and the children dare each other to go in. The Carter boy went in last spring and came back white as milk and bitten all over, and he swears there's one in there as big as a dog. If someone were to clear them out, the box would see them right.",
        options: [
          { text: "I'll do it.", do: { quest: ["cave", "kill"] }, goto: "cave_accept" },
          { text: "That's not my trouble.", do: { opinion: -3 }, goto: "hub" },
        ],
      },
      cave_accept: {
        say: "Bless you. Kill all four before they breed, and the cave is ours again. Then come back to me, and you'll be paid properly. Better than coin, maybe.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      cave_remind: {
        say: "Four of them, in the cracks about the cave. Mind their bite: Maud has potions for it, if you can stand the taste.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      flock: {
        say: "There is. A wolf, on its own, has been at the sheep on the meadow south-west of the village. A lamb a week, taken at dusk, and gone into the trees before the dog's off the step. One wolf's no army, but the shepherds can't sit up every night. If you were to put an end to it, the box would see you right.",
        options: [
          { text: "I'll see to the wolf.", do: { quest: ["flock", "kill"] }, goto: "flock_accept" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      flock_accept: {
        say: "Good. Go at dusk, when it comes out of the trees after the flock; south-west of the square, past the meadow. A wolf alone is a cautious beast. Don't let it get behind you.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      flock_remind: {
        say: "The meadow south-west of the village, at dusk. One wolf, grey, on its own.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      flock_done: {
        say: "Dead? The shepherds will sleep tonight, and so will I. Here: forty copper from the box. And between you and me, there's worse than one wolf out on the Old Road to Ashford, and worse again past it. You'll want better than that before you go far.",
        do: { quest: ["flock", "done"], world: "flock_wolf_slain", coins: 40, opinion: 15, xp: 30 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      cave_done: {
        say: "All four? I'll be... Here: thirty copper from the box. And take this. Millbrook kept a sword in the mayor's chest from when the village had a watch; nobody's swung it since, but Osric keeps the edge on it. A stick's well enough for spiders. It won't be for what's out on the Old Road. Millbrook's gratitude comes with it, which is worth more, whatever Osric says.",
        do: { quest: ["cave", "done"], world: "cave_cleared", coins: 30, give: "short_sword", opinion: 20, xp: 25 },
        options: [{ text: "Glad to help.", goto: "hub" }],
      },
      ring: {
        say: "Troubled? Only old. My Joan died at Candlemas, and the house is quiet. She'd have liked you. Here: her ring. A knot for a steady heart, she said. It's no use in a drawer.",
        do: { give: "knotwork_ring", opinion: 5 },
        options: [{ text: "I'll wear it gladly. Thank you.", goto: "hub" }],
      },
    },
  },
};
