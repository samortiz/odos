// Wystan, an old soldier. Lives in the cottage at the meadow's edge (int_huntress) with his
// daughter Ailith the huntress, sits on the bench by his door of a morning, and by the hearth
// in the Millbrook Arms (int_hall) from one until ten. Says little
// until you've stood him a drink; then he tells his stories, and sets you on the wolves in
// Greystone Pines (the quest "wolves"). Pays with the kettle hat he wore in the wars. Once he
// likes you, trains Toughness up to 5 for twenty copper. Remembers the company's brew before a fight (the
// brewing hints, and to a friend its recipe, a Potion of the Ox: recipes.ts).

import type { PersonDef } from "../../talk";

export const wystan: PersonDef = {
  name: "Wystan",
  title: "old soldier",
  fights: { rank: "fighter" },
  opinion: -5,
  ties: [{ who: "ailith", is: "daughter" }, { who: "rafe", is: "drinks with" }, { who: "dunstan", is: "fought beside him once (in Ashford)" }],
  looks: { kind: "village_elder", variant: "madder" },
  day: [
    { from: 7, at: "int_huntress/stool", doing: "home", sit: true },
    { from: 10, at: "vale_03/porch", sit: true },
    { from: 13, at: "int_hall/fireside", doing: "arms", sit: true, acts: ["talk"] },
    { from: 22, at: "int_huntress/wystan_bed", sleep: true },
  ],
  asleep: ["Stand to! Stand... zzz.", "Archers... nock... mmh."],
  gifts: {
    love: ["loaded_trencher", "flask_of_mead", "jug_of_ale", "jug_of_cider"],
    like: ["@meat", "@food", "@weapons"],
    dislike: ["@trinkets", "@clothes"],
    refuse: ["healing_potion"],
    say: {
      love: "{item}. Now you're talking. Sit down.",
      dislike: "What would an old soldier want with that?",
      refuse: "I'm not dying yet. Keep your potions for someone who is.",
    },
    hint: "drink. Any drink. That's the way to him. A loaded trencher to soak it up, maybe.",
  },
  talk: {
    start: [
      { if: { below: -35 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      rations: {
        say: "Whatever we could steal. But the old sergeant had a trick: yarrow, the flat white flowers by every road, roasted in with the meat. Eat it the night before a fight and you bleed slow and cut hard. I'm still here, aren't I?",
        options: [{ text: "Show me how he did it.", if: { opinion: 20, recipe: ["soldiers_roast", false] }, do: { recipe: "soldiers_roast" }, goto: "rations_taught" }, ...[{ text: "Something else.", goto: "hub" }, { text: "Farewell." }]],
      },
      rations_taught: {
        say: "Meat, a fistful of yarrow, a hot fire. That's the whole secret. Don't tell Dunstan in Ashford: he thinks it was his idea.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      brew: {
        say: "Besides ale? Every company had a brew. Ours was boiled down from brown roots and nuts, black as tar: put an ox in your arm, they said. And the old sergeant swore hard brown fungi off a dead tree turn a point, for a hide like leather. Half of it was the ale they cut it with. The other half... I'm still here.",
        do: { lore: ["brown_roots", "hard_fungi"] },
        options: [
          { text: "Teach me the company brew.", if: { opinion: 35, recipe: ["potion_ox", false] }, do: { recipe: "potion_ox", opinion: 2 }, goto: "brew_taught" },
          { text: "Something else.", goto: "hub" },
          { text: "Farewell." },
        ],
      },
      brew_taught: {
        say: "Like that. Drink it before, not during: there's no time during. And never on an empty stomach, or you'll fight with your face in a ditch.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      cold: { say: "..." },
      first: {
        say: "Hm. ...You're standing in my light.",
        options: [
          { text: "Sorry. Can I buy you an ale?", if: { coins: 1, at: "arms" }, do: { coins: -1, opinion: 12, set: "bought" }, goto: "drink" },
          { text: "Who are you?", goto: "who" },
          { text: "It's not your light, old man.", do: { opinion: -10 }, goto: "rude" },
        ],
      },
      rude: {
        say: "Everything near this fire's mine. Been that way twenty years. Off you go.",
      },
      who: {
        say: [
          { if: { opinion: 10 }, text: "Wystan. Archer, then man-at-arms, under three lords, two of them fools. Came home with this knee and nothing else. Now I sit." },
          "Someone who's sitting. Buy a man a drink before you question him; that's manners.",
        ],
        options: [
          { text: "An ale for you, then.", if: { coins: 1, at: "arms" }, do: { coins: -1, opinion: 12, set: "bought" }, goto: "drink" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      hub: {
        say: [
          { if: { armed: true }, text: "Hold it lower. Like that you'll have your own foot off." },
          { if: { at: "porch" }, text: "Sun's good for the knee. Ale's better, but Maud doesn't pour till I get there at one." },
          { if: { at: "home" }, text: "You're in my house. Ailith'll have your hide for a rug if she finds you poking about." },
          { if: { quest: ["wolves", "kill"], questReady: "wolves" }, text: "You've the smell of the Pines on you. And wolf. Sit down." },
          { if: { opinion: 40 }, text: "There's the youngster. Sit, sit. Your round, I think." },
          { if: { opinion: 10 }, text: "Back, are you." },
          "Mm.",
        ],
        options: [
          { text: "The wolves are dead. Three of them.", if: { quest: ["wolves", "kill"], questReady: "wolves" }, goto: "wolves_done" },
          { text: "Another ale, Wystan?", if: { coins: 1, flag: "bought", at: "arms" }, do: { coins: -1, opinion: 6 }, goto: "drink" },
          { text: "Can I buy you an ale?", if: { coins: 1, not: "bought", at: "arms" }, do: { coins: -1, opinion: 12, set: "bought" }, goto: "drink" },
          { text: "Tell me about your daughter.", if: { opinion: 10 }, once: true, goto: "ailith" },
          { text: "Tell me about the wars.", if: { opinion: 10 }, goto: "wars" },
          { text: "Any fighting work hereabouts?", if: { opinion: 12, noQuest: "wolves" }, goto: "wolves" },
          { text: "Any advice for a fighter?", if: { opinion: 20 }, goto: "advice" },
          { text: "Did soldiers drink anything before a fight?", if: { opinion: 20 }, goto: "brew" },
          { text: "What did you eat on campaign?", if: { opinion: 20 }, goto: "rations" },
          { text: "Teach me to stand up to a beating.", if: { opinion: 20, skillUnder: ["toughness", 5] }, goto: "tough" },
          { text: "Who are you?", if: { below: 10 }, goto: "who" },
          { text: "Know anything about fishing?", if: { opinion: 10 }, goto: "fishing" },
          { text: "Farewell." },
        ],
      },
      ailith: {
        say: "Ailith. Her mother's girl, all eyes and no talk. I taught her to stalk, the way we did the Fenmen's pickets, and she took to it better than any archer I had. She's out after deer of a morning, at her racks by the house after. She'll teach you, for coin. I'd not, for any.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      fishing: {
        say: "Salmon. The lords' fish. They come up out of the sea into the mouth of the Grey River, west of Grey Lake past the Greyfells. I poached one there, the year we came home. Never tasted better, and never been so near hanging. ...Lake's all roach and pike. Ask the old man on the dock.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      drink: {
        say: [
          { if: { talks: 4, opinion: 30 }, text: "Your health. Don't spend it as fast as I did mine." },
          { if: { opinion: 15 }, text: "Ah. That's the stuff. You've a good heart, for someone with a sword on." },
          "...Well. Thank you. Sit, if you want.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      wars: {
        say: [
          { if: { opinion: 35 }, text: "The worst was the siege at Harrow Ford. Eleven weeks. We ate the horses, then the boots. I tell the children it was dragons, it's kinder. You don't forget the quiet after." },
          "Mud. Mostly it's mud, and waiting, and then a quarter of an hour you remember all your life. Not the glory sort, youngster.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      advice: {
        say: "Keep your shield up when you're tired, that's when they get you. Eat before you fight, not after. And don't fight what you can walk past; you'll get no thanks for it.",
        options: [{ text: "I'll remember.", do: { opinion: 2 }, goto: "hub" }],
      },
      tough: {
        say: "Ha. Can't teach that from a bench. ...All right. Stand there. Feet so. Take the blow on the meat, not the bone, breathe out when it lands, and don't look at it after. Twenty copper, for the ale it'll cost me to forget the knee I did it with.",
        options: [
          { text: "Twenty copper, then.", if: { coins: 20, skillUnder: ["toughness", 5] }, do: { coins: -20, boost: ["toughness", 5], opinion: 4 }, goto: "tough_done" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      tough_done: {
        say: "There. Now go and get hit by something. That's the only school there is. The more you take, the more you can.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      wolves: {
        say: "Fighting work. ...There's a pack in the Pines, over the Ash River. Grey with a torn ear leads it; took Bram's pig, and a child's dog, and they'll have a child before long. I'd go myself if this knee would let me. Three of them, and the grey if you can. Do that and I've something for you.",
        options: [
          { text: "I'll hunt them.", do: { quest: ["wolves", "kill"], opinion: 4 }, goto: "wolves_yes" },
          { text: "Not today.", goto: "hub" },
        ],
      },
      wolves_yes: {
        say: "Go in the morning, with the wind in your face. They circle; don't let them get behind you.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      wolves_done: {
        say: "Three! Ha! That's a better tally than my whole company managed in the Fens. Here. My old kettle hat; it turned an axe at Harrow Ford. It'll do more good on your head than on my nail.",
        do: { quest: ["wolves", "done"], world: "wolves_thinned", give: "kettle_hat", opinion: 20, xp: 40 },
        options: [{ text: "I'll wear it well.", goto: "hub" }],
      },
    },
  },
};
