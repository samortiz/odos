// Wido, Aelfgifu's apprentice in the Mage's Tower (int_ald_tower): sweeps, copies scrolls, and
// sets things on fire, occasionally on purpose.

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const wido: PersonDef = {
  name: "Wido",
  title: "the mage's apprentice",
  fights: { arm: "magic" },
  ties: [{ who: "aelfgifu", is: "mistress" }],
  looks: { kind: "lad", variant: "madder_black" },
  day: [
    { from: 7, at: "int_ald_tower/home", doing: "tower", wander: 1, acts: ["work"] },
    { from: 11, at: "aldermouth/tower_steps", doing: "steps", wander: 2 },
    { from: 13, at: "int_ald_tower/home", doing: "tower", wander: 1, acts: ["work"] },
    { from: 22, at: "int_ald_tower_upper/wido_bed", sleep: true },
  ],
  asleep: ["...ignis... no, not ignis..."],
  gifts: { love: ["wisp_light"], like: ["@trinkets"], dislike: ["@herbs"], hint: "something magical; wisp-light." },
  talk: {
    start: [{ goto: "hub" }],
    nodes: {
      hub: {
        say: [{ if: { met: false }, text: "Wido. Apprentice. Don't touch the blue jar. Or the red one. Actually, don't touch anything." }, "Hm? Oh, it's you."],
        options: [
          { text: "You look tired.", if: { noQuest: "ghostlight" }, goto: "light" },
          { text: "I've brought ghostlight caps.", if: { quest: ["ghostlight", "bring"], has: ["ghostlight_cap", 3] }, goto: "light_done" },
          { text: "Could you teach me to enchant things?", goto: "lessons" },
          { text: "Is there magic in the sewers?", goto: "sewers" },
          { text: "Farewell." },
        ],
      },
      ...lessons("lessons", [{ if: { knows: ["enchanting", true] }, text: "You know as much as I do! Which is, um. Ask her. When she's in a good mood. She has them on Thursdays." }, "Me? Yes! I mean, she lets me do spoons. I'm very good at spoons."], [
        { skill: "enchanting", ask: "Teach me to enchant things", price: 85, done: "So you need the spell in your book, and a thing you made, and you put one in the other. If the stones match, it goes in like butter. If they don't, stand back. That's what happened to the curtains.",
          fixture: { item: "enchanting_table", ask: "I want a table of my own for it", done: "It's the old one from the cellar. She said get rid of it, and selling it to you is getting rid of it. Mind the corner. It hums if you lean on it." } },
      ]),
      sewers: {
        say: [
          { if: { world: "old_works_read" }, text: "Aldwin wrote to me! Stones that walk because somebody told them to. Told them HOW? In what words? I've sent him a drawing. If I could make one brick do it, only one, she'd have to let me near the blue jar." },
          "Oh, heaps. It's old, and it's working, that's the thing: somebody set it going and nobody's stopped it. She says it's in the stones, right down at the bottom. Dodda says rats. I went to the first level with a ball of string, and when I came to wind it up, both ends were in my hand.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
      light: {
        say: "No candles after dark. Not since the curtains. But the reading's all at night, when she's asleep! Ghostlight caps glow, you know: the pale toadstools in the pine woods, the Saltwood, Greystone Pines, out that way. Only by night, and only if you really know your mushrooms. Three would do me a month. Don't tell her.",
        options: [
          { text: "I'll find you three.", if: { skill: ["foraging", 12] }, do: { quest: ["ghostlight", "bring"] }, goto: "hub" },
          { text: "I'll find you three.", if: { skillUnder: ["foraging", 12] }, goto: "light_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      light_later: { say: "Ghostlight isn't any glowing thing on a log, you know. You'll pick rotten wood and fox-fire. When you're a real forager, then.", options: [{ text: "Something else.", goto: "hub" }] },
      light_done: {
        say: "They glow! Look! I can read by that. Here, I copied this out of her books for you. It wants a ghostlight cap, which is how I knew you'd like it. If she asks, you found it.",
        do: { take: ["ghostlight_cap", 3], quest: ["ghostlight", "done"], give: "recipe_potion_clear_mind_strong", opinion: 25, xp: 40 },
        options: [{ text: "I found it.", goto: "hub" }],
      },
    },
  },
};
