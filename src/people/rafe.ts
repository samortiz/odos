// Rafe, a sellsword lodging at the Millbrook Arms between contracts: abed in the chambers
// upstairs until nine, then at Osric's forge yard having his axe ground and talking shop,
// and drinking in the Arms (int_hall) from noon until past midnight. He hires out
// by the day: a wage paid every day on the road, and a fifth of the coin from every kill on
// top. He asks for loot that would suit him, minds a good deal when you take his things, and
// walks off if he goes unpaid. Leave owing him and he will want his money before he signs on
// again. Joins for no quest in particular: for pay.

import type { PersonDef } from "../talk";

/** His wage, in copper a day (party.ts, DAY): paid a day in advance to hire him. */
const WAGE = 12;

export const rafe: PersonDef = {
  name: "Rafe",
  title: "sellsword",
  opinion: 0,
  ties: [{ who: "maud", is: "landlady" }, { who: "osric", is: "his axe's smith" }, { who: "wystan", is: "drinks with" }],
  looks: { kind: "adventurer" },
  day: [
    { from: 0, at: "int_hall_chambers/rafe_bed", sleep: true },
    { from: 9, at: "vale_03/forge_yard", doing: "forge", wander: 1 },
    { from: 12, at: "int_hall/door_table", doing: "arms", sit: true },
  ],
  asleep: ["Touch my axe and lose the hand.", "...Paid. Paid in full. Zzz."],
  companion: {
    look: {
      hair: ["#141015", "#241c20", "#3a2c2c", "#54403a"],
      skin: ["#6a3a2a", "#9a5e40", "#c08060", "#dca47e"],
      cape: ["#1d2b1c", "#2f4a2c", "#4a6b3e", "#6f8f55"],
    },
    level: 5,
    worn: {
      main: "bearded_axe", off: "wooden_buckler", head: "leather_helm", body: "leather_jerkin",
      hands: "leather_bracers", legs: "leather_leggings", feet: "riding_boots",
    },
    bag: [["bread", 2], ["healing_draught", 1]],
    wage: WAGE,
    share: 0.2,
    greedy: true,
    pride: 1.5,
    says: {
      join: ["Coin's coin. Lead on.", "Right. Point me at it."],
      wage: ["That's a day. {wage}, when you're ready.", "Day's done. My {wage}."],
      unpaid: ["I'm still owed {owed}. I don't work for promises.", "{owed}. I'm counting, even if you aren't."],
      share: ["My fifth: {cut}. I'll put it on the slate.", "{cut} of that's mine."],
      want: ["That {item}'d suit me better than you.", "I could use that {item}. Just saying."],
      thanks: ["Now that's a fair employer.", "Good. I'll put it to use.", "Paid up. Fair enough."],
      junk: ["A {item}? Sell it, and give me the coin.", "What am I, a pack mule?"],
      taken: ["That was mine.", "Keep that up and you can fight alone.", "I'll remember that."],
      grumble: ["I've had better contracts.", "Don't push me. I've walked out on lords."],
      leave: ["That's it. Find another fool.", "I don't work for nothing. We're done."],
      down: ["Gah! I'm down!", "Should've charged more..."],
      up: ["Still breathing. Your round.", "That'll cost you."],
      drink: ["Bottoms up.", "Better."],
      kill: ["One less."],
      dismiss: ["Suits me. You know where I drink.", "Done, then. Pay on time, next one."],
      full: ["I'm not your mule. No room."],
    },
  },
  gifts: {
    love: ["dish_roast", "@weapons", "@armour"],
    like: ["@drink", "@meat"],
    dislike: ["@food", "@fish"],
    refuse: ["@trinkets"],
    say: {
      love: "{item}. Now that's a gift a man can use. I'll remember it.",
      dislike: "{item}. Well, it's food. I suppose.",
      refuse: "Keep your trinkets. Coin or steel; that's all I take.",
    },
    hint: "good steel, good armour, strong drink, and herb-roast meat. Not trinkets.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { party: true }, goto: "road" },
      { if: { flag: "unpaid" }, goto: "debt" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: "Walk on. I've nothing to say to you." },
      first: {
        say: "You're looking at the axe. Everyone looks at the axe. Rafe. I fight for money, and I'm between employers.",
        options: [
          { text: "What would it cost to hire you?", goto: "terms" },
          { text: "Who have you fought for?", goto: "past" },
          { text: "Just looking.", goto: "hub" },
        ],
      },
      hub: {
        say: [
          { if: { armed: true }, text: "Put that away before I take it off you." },
          { if: { at: "forge" }, text: "Osric's putting an edge back on my axe. I'm watching him do it. Sellswords don't trust anyone with their steel." },
          { if: { at: "arms", hour: [22, 24] }, text: "Late, isn't it. Late's when I do my best drinking." },
          { if: { flag: "left_unhappy", below: 0 }, text: "You again. Come to make it right?" },
          { if: { opinion: 30 }, text: "My favourite employer. Sit down." },
          { if: { met: true }, text: "Still looking for a blade?" },
          "Well?",
        ],
        options: [
          { text: "I want to hire you.", if: { room: true }, goto: "terms" },
          { text: "I'd hire you, but I've company enough.", if: { room: false }, goto: "full" },
          { text: "Let me stand you a drink. No hard feelings? (3c)", if: { flag: "left_unhappy", not: "unpaid", coins: 3 }, do: { coins: -3, opinion: 8 }, goto: "drink" },
          { text: "Who have you fought for?", goto: "past" },
          { text: "Farewell." },
        ],
      },
      drink: {
        say: [
          { if: { below: -10 }, text: "...I'll drink it. Doesn't mean I've forgotten." },
          "Hard feelings fade with ale. Mostly.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      past: {
        say: "Two barons and a bishop. The bishop paid best and prayed least. Now it's goblin work in the Pines and the odd escort, if the reeve's feeling rich.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      full: { say: "Then you don't need me. Come back when you do." },
      terms: {
        say: [
          { if: { below: -10 }, text: "From you? Double, and the first two days up front. ...No. I don't want your money. Not yet." },
          "Twelve copper a day, a day up front. A fifth of the coin off anything we kill, on top. I keep what I'm given, and I don't like it taken back. Late with my money and I walk.",
        ],
        options: [
          { text: "Agreed. Here's your first day. (12c)", if: { opinion: -10, coins: 12, room: true }, do: { coins: -12, join: true, opinion: 2 }, goto: "hired" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      hired: { say: "Good. Tell me who needs killing and we'll get on. Don't forget I'm counting the days." },
      debt: {
        say: "You owe me. Twenty copper to settle it, and then we can talk about work.",
        options: [
          { text: "Here. We're square. (20c)", if: { coins: 20 }, do: { coins: -20, unset: "unpaid", opinion: 15 }, goto: "square" },
          { text: "I haven't got it.", do: { opinion: -2 } },
        ],
      },
      square: {
        say: "Square. That's more than most do. ...All right. What do you want?",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      road: {
        say: [
          { if: { owed: true, below: -10 }, text: "My money. {owed}. Now, or I'm gone." },
          { if: { owed: true }, text: "While you're here: {owed}, by my count." },
          { if: { below: -10 }, text: "What." },
          { if: { opinion: 40 }, text: "Best contract I've had in years. Don't let it go to your head." },
          "Orders?",
        ],
        options: [
          { text: "Here's what I owe you. ({owed})", if: { owed: true }, do: { pay: true }, goto: "paid" },
          { text: "How's the mood?", goto: "mood" },
          { text: "We're done here. You can go.", do: { leave: true }, goto: "bye" },
          { text: "On we go." },
        ],
      },
      paid: {
        say: [
          { if: { owed: true }, text: "That's a start. Still {owed} short." },
          "Paid up. Good.",
        ],
        options: [{ text: "Something else.", goto: "road" }, { text: "On we go." }],
      },
      mood: {
        say: [
          { if: { below: -15 }, text: "Bad. I've walked out on better than you for less. Pay on time and leave my kit alone." },
          { if: { below: 10 }, text: "It's a job. Pay me and it stays one." },
          { if: { opinion: 35 }, text: "I'd fight for you for nothing. Don't test that." },
          "Fair enough. You pay, you don't hide behind me. That's more than the bishop did.",
        ],
        options: [{ text: "On we go." }],
      },
      bye: { say: "Suits me. You know where I drink." },
      // He comes to the player to say these (party.ts): a late wage, and he is unhappy.
      dues: {
        say: [
          { if: { flag: "promised" }, text: "Tomorrow, you said. It's tomorrow. {owed}." },
          "Hold up. A word, before we go another step. You owe me {owed}, and it's late. I'm not a charity.",
        ],
        options: [
          { text: "Here. ({owed})", if: { coins: 1 }, do: { pay: true }, goto: "dues_paid" },
          { text: "You'll have it tomorrow. I swear it.", do: { wait: true, set: "promised" }, goto: "dues_wait" },
          { text: "Then go. We're done.", do: { leave: true }, goto: "dues_go" },
        ],
      },
      dues_last: {
        say: "Last time I ask. {owed}, now, or I walk, and you'll not see me again but across a tavern.",
        options: [
          { text: "Here. ({owed})", if: { coins: 1 }, do: { pay: true }, goto: "dues_paid" },
          { text: "Give me one more day.", do: { wait: true, set: "promised" }, goto: "dues_wait_last" },
          { text: "Then go.", do: { leave: true }, goto: "dues_go" },
        ],
      },
      dues_paid: {
        say: [
          { if: { owed: true }, text: "That's a start. Still {owed}. Don't make me ask again." },
          "Square. Good. Let's move.",
        ],
        do: { unset: "promised" },
        options: [{ text: "On we go." }],
      },
      dues_wait: {
        say: [
          { if: { below: -20 }, text: "Promises. I've had a bellyful of promises. One day." },
          "Tomorrow, then. I'm counting.",
        ],
        options: [{ text: "On we go." }],
      },
      dues_wait_last: { say: "One day. Not an hour more.", options: [{ text: "On we go." }] },
      dues_go: { say: "And you'll still owe me. I'll remember." },
    },
  },
};
