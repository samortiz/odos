// Hob, Bram's son, the groom who keeps the horses in the Millbrook paddock (vale_03). Teaches
// riding (the Riding skill, level 1) for thirty copper, at the paddock: after that the saddled
// horses there are the player's to ride (click one; X to get down). Sleeps at his father's
// (int_cottage_b). Tom, Maud's son, hangs about the paddock fence of a morning to talk horses.

import type { PersonDef } from "../../talk";

export const hob: PersonDef = {
  name: "Hob",
  title: "groom",
  ties: [{ who: "bram", is: "father" }, { who: "hedda", is: "neighbour" }, { who: "tom", is: "friend" }],
  looks: { kind: "labourer", variant: "murrey_grey" },
  day: [
    { from: 5, at: "vale_03/paddock", wander: 1, acts: ["work", "talk"] },
    { from: 19, at: "int_cottage_b/home", doing: "home", wander: 1 },
    { from: 21, at: "int_cottage_b/hob_bed", sleep: true },
  ],
  asleep: ["Mmh... whoa, girl... whoa...", "Zzz... the grey's out... let her..."],
  gifts: {
    love: ["bramble_jelly", "riding_boots", "jug_of_cider"],
    like: ["@food", "@drink", "@clothes"],
    dislike: ["@hides"],
    say: {
      love: "{item}! Oh, that's grand. Thank you!",
      dislike: "Hides make the horses skittish. Smell of the dead.",
    },
    hint: "good boots, cider, and bramble jelly on his bread. Hides upset his horses.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: "Keep away from my horses." },
      first: {
        say: [
          { if: { at: "home" }, text: "Supper's on, and Da's at the Arms, so it's me you're interrupting. Hob. I keep the horses at the paddock: the mayor's, the inn's, anyone's who'll pay. Come by there in daylight if it's horses you want." },
          "Mind the gate, the grey's a wanderer. Hob. I keep the mayor's horses, and the inn's, and anyone's who'll pay me. You've the look of someone who's walked a long way.",
        ],
        options: [
          { text: "I have. Could you teach me to ride?", if: { knows: ["riding", false], at: "paddock" }, goto: "offer" },
          { text: "Fine horses.", if: { at: "paddock" }, do: { opinion: 4 }, goto: "hub" },
          { text: "Good to meet you, Hob.", if: { at: "home" }, do: { opinion: 3 }, goto: "hub" },
        ],
      },
      hub: {
        say: [
          { if: { at: "home" }, text: "Horses are fed and shut in. Come to the paddock in the morning, if it's riding." },
          { if: { skill: ["riding", 10] }, text: "There's a rider. You sit her like you were born up there." },
          { if: { knows: ["riding", true] }, text: "Come for a horse? Take the chestnut, she's fresh." },
          { if: { hour: [5, 9] }, text: "Early, aren't you? I've only just got the grey to stand." },
          { if: { met: true }, text: "Back, are you?" },
          "Yes?",
        ],
        options: [
          { text: "Teach me to ride.", if: { knows: ["riding", false], at: "paddock" }, goto: "offer" },
          { text: "Any advice?", if: { knows: ["riding", true] }, goto: "tips" },
          { text: "Does Tom come here a lot?", if: { met: true, alive: "tom" }, once: true, goto: "tom" },
          { text: "Farewell." },
        ],
      },
      tom: {
        say: [{ if: { hired: "tom" }, text: "Every morning, it was. Leaning on that fence. Now he's at yours, and the grey looks for him. She won't say so. I'm not going to tell him, either; he'd be back here like a shot, and Maud'd skin me." }, "Every morning, near enough, leaning on that fence. He'd give his teeth to keep horses. Maud wants him in the Arms, pulling ale. Don't tell her he's here; she thinks he's fetching the barley."],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      offer: {
        say: "Thirty copper, and an afternoon of my patience. After that you can take the saddled ones out of the paddock when you need one. Bring them back in one piece.",
        options: [
          { text: "Thirty copper, then.", if: { coins: 30 }, do: { coins: -30, teach: "riding", opinion: 4 }, goto: "lesson" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      lesson: {
        say: "Left foot in the stirrup, swing up, sit deep. Heels down, hands low, and look where you're going, not at her ears. Walk her till you've the feel, then let her run. Get down when you need to and she'll stand. You can't fight from up there, mind: get down first.",
        options: [{ text: "Thank you, Hob.", do: { opinion: 3 }, goto: "hub" }],
      },
      tips: {
        say: [
          { if: { skill: ["riding", 10] }, text: "Nothing I can teach you now. Ride, and she'll go faster for you the better you get." },
          "Ride. The more you ride, the faster she'll go for you, and at a gallop you learn quickest. Shift to walk her, and keep out of doorways.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
