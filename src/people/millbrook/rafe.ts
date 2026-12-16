// Rafe, a sellsword lodging at the Millbrook Arms between contracts: abed in the chambers
// upstairs until nine, then at Osric's forge yard having his axe ground and talking shop,
// and drinking in the Arms (int_hall) from noon until past midnight. He hires out
// by the day: a flat wage, due as each day on the road ends, after a fee to sign him on.
// His axe, buckler and jerkin are his own. He walks off if he goes unpaid. Leave owing him and he will want his money
// before he signs on again. Joins for no quest in particular: for pay.

import type { PersonDef } from "../../talk";
import { SEE_GEAR } from "../work";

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
      hose: ["#2a1a17", "#46291f", "#68412b", "#8a5c3a"],
      shoes: ["#1f1612", "#36271e", "#51392a", "#70523c"],
    },
    level: 5,
    skills: { axe: 8, shield: 5, toughness: 4, sword: 4, brawling: 4, skinning: 3 },
    schools: { healing: 2 },
    spells: ["mend"],
    worn: { main: "bearded_axe", off: "wooden_buckler", body: "leather_jerkin" },
    paid: true,
    ask: 1.05,
    inn: "maud",
    mourned: { maud: 5, wystan: 8, osric: 5 },
    pride: 1.5,
    says: {
      join: ["Coin's coin. Lead on.", "Right. Point me at it."],
      wage: ["That's a day. {wage}, when you're ready.", "Day's done. My {wage}."],
      unpaid: ["I'm still owed {owed}. I don't work for promises.", "{owed}. I'm counting, even if you aren't."],
      thanks: ["Now that's a fair employer.", "Good. I'll put it to use.", "Paid up. Fair enough."],
      grumble: ["I've had better contracts.", "Don't push me. I've walked out on lords."],
      leave: ["That's it. Have your things back, and find another fool to wear them.", "I don't work for nothing. We're done."],
      die: ["Should've... charged more...", "Gah! ...Pay Maud."],
      drink: ["Bottoms up.", "Better."],
      kill: ["One less."],
      dismiss: ["Suits me. You know where I drink.", "Done, then. Pay on time, next one."],
      full: ["I'm not your mule. No room."],
    },
  },
  gifts: {
    love: ["herb_roast_meat", "@weapons", "@armour"],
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
          { text: "Let me stand you a drink. No hard feelings?", if: { flag: "left_unhappy", not: "unpaid", coins: 3 }, do: { coins: -3, opinion: 8 }, goto: "drink" },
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
        say: "Two barons and a bishop. The bishop paid best and prayed least, and his infirmarian taught me the words to close a wound. I'm no good at it, but I'm better than bleeding. Now it's goblin work in the Pines and the odd escort, if the mayor's feeling rich.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      full: { say: "Then you don't need me. Come back when you do." },
      terms: {
        say: [
          { if: { below: -10 }, text: "From you? Double, and the first two days up front. ...No. I don't want your money. Not yet." },
          { if: { flag: "served" }, text: "Same as before: {fee} to sign me, {wage} when each day's done, and {wergild} if I die of it. Late with my money and I walk." },
          "{fee} to sign me on. The axe comes with me, and it's not for sale; nor's what I'm stood in. Then {wage} when each day's done, and {wergild} if I die on the job: I've no family, so that goes to Maud, for my slate and the burying. What we take off the dead is yours. Late with my money and I walk.",
        ],
        options: [
          { text: "Agreed. Sign on.", if: { opinion: -10, room: true }, do: { join: true, opinion: 2 }, goto: "hired" },
          { text: "What have you got of your own?", if: { opinion: -10 }, goto: "gear" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      gear: {
        say: "Count it yourself: {gear}. All mine. Find me better and I'll swap, and keep it. I've never handed a good axe back in my life.",
        options: [{ text: "About your terms.", goto: "terms" }, { text: "Not now.", goto: "hub" }],
      },
      hired: { say: "Good. Tell me who needs killing and we'll get on. Don't forget I'm counting the days." },
      debt: {
        say: "You owe me {owed}. Settle it, and then we can talk about work.",
        options: [
          { text: "Here. ({owed})", if: { coins: 1 }, do: { pay: true }, goto: "square" },
          { text: "Not today.", do: { opinion: -2 } },
        ],
      },
      square: {
        say: [
          { if: { owed: true }, text: "That's a start. Still {owed}. Come back with the rest." },
          "Square. That's more than most do. ...All right. What do you want?",
        ],
        options: [{ text: "Something else.", if: { owed: false }, goto: "hub" }, { text: "Farewell." }],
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
          SEE_GEAR,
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
          { if: { below: -15 }, text: "Bad. I've walked out on better than you for less. Pay on time." },
          { if: { below: 10 }, text: "It's a job. Pay me and it stays one." },
          { if: { opinion: 35 }, text: "I'd fight for you for nothing. Don't test that." },
          "Fair enough. You pay, you don't hide behind me. That's more than the bishop did.",
        ],
        options: [{ text: "On we go." }],
      },
      bye: { say: "Suits me. Anything you lent me's in your bag. You know where I drink." },
      // He comes to the player to say these (party.ts): his wage as the day ends, and a last
      // warning when it is a day late.
      dues: {
        say: [
          { if: { below: -10 }, text: "Hold up. Another day done, and I want my {owed} before we go another step. I'm not a charity." },
          { if: { opinion: 30 }, text: "Another day done, and not a bad one. {owed}, when you've a hand free." },
          "That's another day done. {owed}, as agreed.",
        ],
        options: [
          { text: "Here. ({owed})", if: { coins: 1 }, do: { pay: true }, goto: "dues_paid" },
          { text: "You'll have it tomorrow. I swear it.", do: { wait: true }, goto: "dues_wait" },
          { text: "Then go. We're done.", do: { leave: true }, goto: "dues_go" },
        ],
      },
      dues_last: {
        say: [
          { if: { flag: "promised" }, text: "Tomorrow, you said. It's tomorrow. {owed}, now, or I walk." },
          "That's two days you owe me. Last time I ask. {owed}, now, or I walk, and you'll not see me again but across a tavern.",
        ],
        options: [
          { text: "Here. ({owed})", if: { coins: 1 }, do: { pay: true }, goto: "dues_paid" },
          { text: "Give me one more day.", do: { wait: true }, goto: "dues_wait_last" },
          { text: "Then go.", do: { leave: true }, goto: "dues_go" },
        ],
      },
      dues_paid: {
        say: [
          { if: { owed: true }, text: "That's a start. Still {owed}. Don't make me ask again." },
          "Square. Good. Let's move.",
        ],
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
