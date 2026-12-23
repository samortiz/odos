// Mildrith, the herb-gatherer under the Greyfells (int_herb_hut): fifty years of climbing for
// mountain plants, and now her knees won't take her above the first crags (the quest
// "mountain_pansies"), nor after the herbal the goblins had with her basket ("herbal"). Sells what the stone gives and her recipes, buys herbs, teaches the
// mountain brews and dishes, tells what stone is good for in the pot (brewing hints), and says
// where each range's own plant grows.

import type { PersonDef } from "../../talk";
import { FORAGE_ITEMS } from "../../data/forage";
import { ASKS } from "../../data/market";
import { buys } from "../trade";

const BACK = [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }];

export const mildrith: PersonDef = {
  name: "Mildrith",
  title: "herb-gatherer",
  ties: [{ who: "agatha", is: "swaps her mountain moss for sea holly (in Gullhaven)" }, { who: "hedda", is: "buys her crottle for the dye pot (in Millbrook)" }, { who: "aelred", is: "bought her gentians, when she could climb (in Aldermouth)" }],
  looks: { kind: "goodwife", variant: "murrey_grey" },
  day: [
    { from: 6, at: "greyfells/crags", doing: "gathering", wander: 3, acts: ["work"] },
    { from: 11, at: "int_herb_hut/supper", doing: "home", wander: 0.5 },
    { from: 13, at: "greyfells/herb_garden", doing: "garden", wander: 2, acts: ["work", "talk"] },
    { from: 18, at: "int_herb_hut/home", doing: "home", wander: 1, acts: ["work"] },
    { from: 21, at: "int_herb_hut/mildrith_bed", sleep: true },
  ],
  asleep: ["...not that ledge... the next one up..."],
  shop: {
    name: "Mildrith's Hut",
    kinds: ["herbs", "recipes"],
    say: ["Moss, lichen and salt, all off the mountain. And my recipes, written small, because parchment's dear."],
    markup: ASKS.door,
    sells: [{ item: "rock_moss" }, { item: "crottle" }, { item: "rock_salt" }, { item: "linen_bandage" },
      { item: "recipe_potion_sure_foot" }, { item: "recipe_potion_stone_ward_regular", opinion: 10 }, { item: "recipe_potion_mending_regular_2", opinion: 15 }],
    buys: [...buys(Object.keys(FORAGE_ITEMS))],
  },
  gifts: { love: ["snow_gentian", "mountain_boots"], like: ["@flowers", "@herbs", "@food"], dislike: ["@weapons"], hint: "a snow gentian, to see one again; or boots with a good grip." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      cold: { say: "The path's behind you. Take it." },
      first: {
        say: "A face! I get goats, mostly. Mildrith. I gather off the mountains, moss and flowers and salt, and I've done it for fifty years. Mind the scree west of here. There are hobgoblins on it, and they don't gather anything.",
        options: [{ text: "Let's trade. (Trade)", shop: true }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }],
      },
      hub: {
        say: [{ if: { at: "gathering" }, text: "Don't stand on the campion. It's older than you. What is it?" }, { if: { at: "home" }, text: "Come in to the fire." }, "Well, what is it?"],
        options: [
          { text: "Let's trade. (Trade)", shop: true },
          { text: "What grows on the mountains?", goto: "ranges" },
          { text: "Is it safe up in the fells?", goto: "danger" },
          { text: "What is stone good for, in the pot?", goto: "stone" },
          { text: "Would you teach me your recipes?", goto: "recipes" },
          { text: "You're looking up at the fells.", if: { noQuest: "mountain_pansies" }, goto: "pansies" },
          { text: "I've brought your pansies.", if: { quest: ["mountain_pansies", "bring"], has: ["mountain_pansy", 5] }, goto: "pansies_done" },
          { text: "I have your herbal.", if: { quest: ["herbal", "find"], has: ["mildriths_herbal", 1] }, goto: "herbal_done" },
          { text: "About your basket...", if: { quest: ["herbal", "find"] }, goto: "herbal_remind" },
          { text: "Farewell." },
        ],
      },
      herbal: {
        say: [
          { if: { level: 5 }, text: "My dinner. And my herbal. Every plant on every mountain, and the week it flowers, from when I was a girl. I can say most of it. It's the rest I lie awake over. The goblins live in the west, above the sea, south of the river's mouth. I've watched them walk behind a mountain there and not come out the other side. They don't throw much away. It might be there yet." },
          "My dinner, and a book. Never mind it. It's with the goblins now, a whole hill full, and I'd not send you after them as you are. Ask me when you're harder to knock over.",
        ],
        options: [{ text: "I'll look for it.", if: { level: 5 }, do: { quest: ["herbal", "find"] }, goto: "hub" }, ...BACK],
      },
      herbal_remind: { say: "In the west, above the sea, south of the river's mouth. Behind a mountain, and in. It's a green book, fat, with flowers sticking out of it. Don't shake it.", options: BACK },
      herbal_done: {
        say: "Oh. Oh, look, the saxifrage is still in. I was nineteen. ...One of them's chewed the corner. That's hemlock, that corner, so I shouldn't think he did it twice. Sit down. I'm going to copy you a page, the best one, and you'll wait while I do it.",
        do: { take: "mildriths_herbal", quest: ["herbal", "done"], give: ["recipe_potion_mending_strong", 1], coins: 40, opinion: 30, xp: 100 },
        options: [{ text: "I'll wait.", goto: "hub" }],
      },
      ranges: {
        say: "Moss, crottle, avens, saxifrage, campion and lady's mantle grow on any of them, wherever there's stone. But each range keeps one flower back for itself. Which one do you want?",
        options: [
          { text: "The Greyfells.", goto: "greyfells" },
          { text: "The Greyspine.", goto: "greyspine" },
          { text: "The Crowns.", goto: "crowns" },
          { text: "The stones themselves.", goto: "minerals" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      greyfells: { say: "My own hills. The mountain pansy, a little yellow face, on the stony ground here and all through the fells above, and it grows nowhere else. You'd want to have foraged a while to know the leaves.", options: [{ text: "And the others?", goto: "ranges" }, ...BACK] },
      greyspine: { say: "Iceland moss, that isn't a moss and never saw Iceland. Brown and crisp, on the stony ground along the Greyspine's foot: round Cold Tarn, above Rushmere Fen, and by the Pass. It wants a bit of practice to see it at all.", options: [{ text: "And the others?", goto: "ranges" }, ...BACK] },
      crowns: { say: "Snow gentian. Blue as... well, nothing else is. It grows in the very heart of the Crowns, past Aldermouth, and there's one way in: a gap on the shore, where they meet the sea, at their north-west end. A handful in all of it, and a forager who hasn't given years to it will walk straight past. I found eleven, in fifty years, and ran from something nearly every time.", options: [{ text: "And the others?", goto: "ranges" }, ...BACK] },
      minerals: { say: "There's a black seam in the rocks here on the Greyfells: coal, it burns. White salt in the crags of the Greyspine. And brimstone, yellow as a yolk, but only by the dragon's gate, so I've only ever seen it in a jar. Don't lick that one. There's coal and salt both down the old mine, north of the Alder River where it leaves Cold Tarn, if you can stand what's moved in.", options: [{ text: "And the flowers?", goto: "ranges" }, ...BACK] },
      danger: {
        say: "Safe! There's a pair of bears denned in the middle of them, and wolves about by night, and a cougar you won't see until it's on you. Keep to the foot and you'll meet hobgoblins, and those you can hear coming. And right in, one above the sea and one over by Grey Lake, there's two that have two heads each. I heard them quarrelling once. I left my basket, and ran, and the goblins had it before I dared go back.",
        options: [{ text: "What was in the basket?", if: { noQuest: "herbal" }, goto: "herbal" }, { text: "What grows up there?", goto: "ranges" }, ...BACK],
      },
      stone: {
        say: "What grows on stone stands against harm, I say. Two such in a pot will turn stone itself, and one with a root or a bark will turn a giant's fist. A flower off the rock is another matter: that gives you the goat's feet. How did you think I got up there?",
        do: { lore: ["stone_stands", "rock_flowers"] },
        options: [{ text: "And the salt, and the coal?", if: { opinion: 10 }, goto: "burn" }, ...BACK],
      },
      burn: {
        say: "Salt wards. Something white with it, against spells; something dark, against serpents; a root, against goblins. I keep a pot of that last one by the door. And coal and brimstone burn in the pot as they burn in the grate, with a sap or with anything red. Stand back from it.",
        do: { lore: ["salt_wards", "stones_burn"] },
        options: BACK,
      },
      recipes: {
        say: [{ if: { opinion: 10 }, text: "I would. Nobody else is going to climb up here and ask. Which?" }, "When I know you better. Ask me something easier; or bring me something."],
        options: [
          { text: "The goat's feet.", if: { opinion: 10, recipe: ["potion_sure_foot", false] }, do: { recipe: "potion_sure_foot" }, goto: "taught" },
          { text: "Something for the spring.", if: { opinion: 10, recipe: ["easter_ledges", false] }, do: { recipe: "easter_ledges" }, goto: "taught_ledges" },
          { text: "Something for the winter.", if: { opinion: 20, recipe: ["salt_meat", false] }, do: { recipe: "salt_meat" }, goto: "taught_salt" },
          ...BACK,
        ],
      },
      taught: { say: "A blossom off the rock, and anything else that grows on it. Drink it at the bottom, not half-way up. I've seen it done the other way.", options: [{ text: "Another.", goto: "recipes" }, ...BACK] },
      taught_ledges: { say: "Lady's mantle and meal, in a cloth, in the pot. Easter-ledge pudding. It tastes of green, and after a winter of dried peas that's all you want.", options: [{ text: "Another.", goto: "recipes" }, ...BACK] },
      taught_salt: { say: "Meat, and rock salt rubbed in until your hands sting. It'll keep to the thaw, if you can leave it alone. I never could.", options: [{ text: "Another.", goto: "recipes" }, ...BACK] },
      pansies: {
        say: "Every spring I'd go up for the pansies, and candy them, and that was my one sweet thing in the year. Now my knees stop at the first crags. They grow on the stony ground west of here along the foot of the Greyfells, and among the rocks above. Five would do. Mind the hobgoblins, and don't go far in: you needn't, for pansies.",
        options: [
          { text: "I'll pick you five.", if: { skill: ["foraging", 4] }, do: { quest: ["mountain_pansies", "bring"] }, goto: "hub" },
          { text: "I'll pick you five.", if: { skillUnder: ["foraging", 4] }, goto: "pansies_later" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      pansies_later: { say: "You'd bring me buttercups, love. Pick what's in the hedges a while first. Ailith in Millbrook gives a lesson. Then come back; I'll be here, and so will my knees.", options: BACK },
      pansies_done: {
        say: "Look at their little faces! Now watch: dip, and dry, and don't talk to them. There, you know candied pansies. And take this too. It's how I went up and down for fifty years, at full strength, written out.",
        do: { take: ["mountain_pansy", 5], quest: ["mountain_pansies", "done"], recipe: "candied_pansies", give: ["recipe_potion_sure_foot_regular", 1], coins: 15, opinion: 20, xp: 25 },
        options: [{ text: "Enjoy them.", goto: "hub" }],
      },
    },
  },
};
