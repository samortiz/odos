// Tom, Maud's son and Annot's brother. Sleeps late in the chambers over the Arms, leans on the
// paddock fence of a morning talking horses with Hob, and sits in the corner of the Arms
// (int_hall) the rest of the day, in disgrace with himself: he took his dead father's horn to the cave under the Greyfells and
// left it there when the spiders ran him off (the quest "horn", which Annot gives). Once you
// have that quest he asks to come with you, to make it right: a companion for that quest
// only, who goes home when it is done. After that, if he likes you, he will come along for
// the company. No wage and no fee. Forgiving; not much
// of a fighter either.

import type { PersonDef } from "../../talk";
import { SEE_GEAR } from "../work";

export const tom: PersonDef = {
  name: "Tom",
  title: "Maud's son",
  ties: [{ who: "maud", is: "mother" }, { who: "annot", is: "sister" }, { who: "Wat, his late father", is: "father (dead)" }, { who: "edwin", is: "grandfather" }, { who: "hob", is: "friend" }],
  looks: { kind: "adventurer" },
  day: [
    { from: 8, at: "vale_03/fence", doing: "paddock", wander: 1.5 },
    { from: 12, at: "int_hall/corner", wander: 0.4 },
    { from: 23, at: "int_hall_chambers/tom_bed", sleep: true },
  ],
  asleep: ["Not the spiders... not the...", "Five more minutes, Mam."],
  opinion: 5,
  companion: {
    look: {
      hair: ["#5a2e1a", "#8a4a26", "#b8703a", "#d89a5a"],
      cape: ["#26303a", "#3c4a56", "#5a6a74", "#7f8e94"],
      hose: ["#4a4232", "#6e654e", "#94896c", "#b8ad8c"],
      shoes: ["#2a1a17", "#46291f", "#68412b", "#8a5c3a"],
    },
    level: 1,
    skills: { staff: 3, brawling: 2, foraging: 3, riding: 2, cooking: 4 },
    worn: { main: "quarterstaff", body: "madder_tunic" },
    inn: "maud",
    mourned: { maud: 25, annot: 15, edwin: 15, hob: 8 },
    pride: 0.6,
    says: {
      join: ["Right. Right! I'll not let you down.", "Wait for me! Just getting my staff."],
      thanks: ["For me? Thanks!", "Mam'd say you're spoiling me.", "That's kind. Really."],
      grumble: ["I'm not sure I'm cut out for this.", "My feet hurt. Not complaining. Much."],
      leave: ["I'm going home. This was a mistake.", "I'm no use to you. I'm going back to Mam."],
      die: ["Mam...", "Tell Annot... tell her I didn't run."],
      drink: ["Ugh. Bitter.", "Down in one, like Da taught me."],
      done: ["Thank you. Really. I'll tell Mam one day. Maybe.", "Home, then. Thank you, for not telling."],
      dismiss: ["I'll be at the Arms, if you want me.", "Home, then. Look after yourself."],
      full: ["I can't carry any more!"],
      kill: ["Got it! I got one!", "Is it dead? It's dead."],
    },
  },
  gifts: {
    love: ["hunters_stew", "@weapons", "dried_meat"],
    like: ["@food", "@arms"],
    dislike: ["@clothes"],
    refuse: ["@drink"],
    say: {
      love: "{item}? For me? Really? ...Thanks. Nobody's ever given me anything like that.",
      refuse: "Mam'd skin me. After the horn? No.",
    },
    hint: "anything a fighter would carry, and food; a hunter's stew most of all. Not drink; Maud would skin him.",
  },
  work: {
    kin: "maud", ready: { quest: ["horn", "done"] }, liking: 15,
    say: {
      ask: "Work for you, for actual money? {pay} a day? Mam'd fall over. I can cook a bit, and hold a staff the right way up. If I get killed it's {wergild} to her, only I'd sooner you didn't tell her there's a sum.",
      cool: "I'd like to. I would. Only Mam says I say yes to everything, and look where that got me.",
      notYet: "I can't. Not with Da's horn still up there. I can't look at anybody straight till that's home, and you want somebody who can look at people.",
      sore: "Mam asked what you paid me. I said it was nice weather.",
      hired: "Right. Right! I'll tell Annot, and she'll tell Mam, and I'll be gone before the shouting.",
      home: "All quiet. I checked. I checked twice, I'd nothing on.",
      glad: "I'm sending money home! Me! Mam's put it in a pot with my name on it, so she can show people the pot.",
      owed: "It's {owed}. I don't mind. Mam minds. She's doing the thing with the dishcloth.",
      paid: "Thanks. I never doubted it. I did a bit.",
      lot: "I get up early now. On purpose. Don't tell them at the Arms.",
      low: "I sat in a corner at home, and I'm sat in a corner here. It's a different corner.",
      other: "Course. What is it?",
      out: "{errand}. I'm not scared. I'm just walking in the middle.",
      pack: "{have} {pack}. I made a list, and then I lost the list, but it was that.",
      recalled: "Home! Right. Which way's home? No, I know. It's that way.",
      gone: "Oh. No, that's fair. I'll be at the Arms. Not in the corner, though. I've gone off the corner.",
    },
    family: {
      hired: "He gets up, they tell me. In the MORNING. I've had that lad nineteen years, and it wanted a stranger and a wage. Feed him, and don't let him near a cave, and I'll not ask what else he does.",
    },
  },
  talk: {
    start: [
      { if: { below: -35 }, goto: "cold" },
      { if: { party: true }, goto: "road" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: "Leave me alone." },
      first: {
        say: [
          { if: { at: "paddock" }, text: "Tom. Maud's my mam. Don't tell her you saw me here; I'm s'posed to be fetching the barley. Look at the grey. Isn't she something?" },
          "Tom. Maud's my mam, if you're wondering why I'm sat in the corner and not paying for my ale.",
        ],
        options: [
          { text: "Annot asked me to fetch your father's horn.", if: { quest: ["horn", "find"] }, goto: "horn" },
          { text: "You look like you've had a fright.", goto: "fright" },
          { text: "Good to meet you, Tom.", do: { opinion: 3 }, goto: "hub" },
        ],
      },
      hub: {
        say: [
          { if: { quest: ["horn", "done"], opinion: 30 }, text: "You! Sit down, sit. I owe you more than an ale." },
          { if: { quest: ["horn", "find"] }, text: "Have you been up there yet? To the cave?" },
          { if: { flag: "left_unhappy" }, text: "Oh. It's you." },
          { if: { at: "paddock" }, text: "Hob says I've a good hand with a horse. Don't tell Mam I'm here." },
          "All right?",
        ],
        options: [
          { text: "Annot asked me to fetch your father's horn.", if: { quest: ["horn", "find"], room: true }, goto: "horn" },
          { text: "Annot asked me to fetch your father's horn.", if: { quest: ["horn", "find"], room: false }, goto: "horn_full" },
          { text: "Come on the road with me?", if: { quest: ["horn", "done"], opinion: 20, room: true }, goto: "road_ask" },
          { text: "You look like you've had a fright.", if: { noQuest: "horn" }, goto: "fright" },
          { text: "Farewell." },
        ],
      },
      fright: {
        say: [
          { if: { world: "cave_cleared" }, text: "Not any more. Somebody cleared out the spiders. ...Was it you? It was, wasn't it." },
          "Spiders. Big ones, up the cave. I don't want to talk about it. Ask our Annot, she'll tell you; she tells everyone everything.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      horn: {
        say: "She told you? ...Then let me come. I left it there; I ran. I know the way through the cave, and I'm handy with a staff, a bit. I won't ask for anything. I just have to be there when it's found.",
        options: [
          { text: "Come along, then.", do: { join: "horn", opinion: 5 }, goto: "horn_yes" },
          { text: "It's too dangerous. Stay here.", do: { opinion: -2 }, goto: "horn_no" },
        ],
      },
      horn_full: {
        say: "She told you? I'd come with you, but you've a crowd already. Bring it back. Please.",
        options: [{ text: "I will.", goto: "hub" }],
      },
      horn_yes: { say: "Right. Right! I'll get my staff. Don't tell Mam where we're going." },
      horn_no: { say: "...Yes. I suppose it is. That's why I ran, isn't it." },
      road_ask: {
        say: [
          { if: { barred: true }, text: "With you? Mam's still owed a wergild. Put that right with her first. I can't go till you have." },
          { if: { flag: "served" }, text: "On the road? Again? ...Mam'll kill me. Yes. Yes, I'll come. I've kept the staff by the door." },
          "On the road? With you? ...Mam'll kill me. Yes. Yes, I'll come. I'll carry things.",
        ],
        options: [
          { text: "Good. Let's go.", if: { barred: false }, do: { join: true, opinion: 3, unset: "left_unhappy" }, goto: "road_yes" },
          { text: "On second thoughts, stay.", goto: "hub" },
        ],
      },
      road_yes: { say: "I'll just tell Annot. She'll tell Mam. Let's be quick." },
      road: {
        say: [
          { if: { questReady: "horn" }, text: "That's it, isn't it? That's Da's horn! Annot will cry. Let's get it home." },
          { if: { below: -10 }, text: "I'm not sure I'm cut out for this." },
          { if: { opinion: 40 }, text: "Best thing I ever did, coming with you. Don't tell Mam I said that." },
          "Still with you.",
        ],
        options: [
          SEE_GEAR,
          { text: "How are you holding up?", goto: "mood" },
          { text: "Go home, Tom. I'll manage.", do: { leave: true }, goto: "bye" },
          { text: "Let's go." },
        ],
      },
      mood: {
        say: [
          { if: { below: -10 }, text: "Honestly? Scared, mostly." },
          { if: { opinion: 30 }, text: "Good! Better than I've been in months." },
          "All right. My feet hurt.",
        ],
        options: [{ text: "Let's go." }],
      },
      bye: { say: "If you say so. I'll be at the Arms, if you want me." },
    },
  },
};
