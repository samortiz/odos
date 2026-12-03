// Townsfolk without a name of their own in the map (a spawn with no `person`): each gets a
// name from its kind's list, picked by a stable key (map, spawn, and place in the group), so
// the same farmer keeps the same name and remembers you. They share one short conversation
// per kind: a greeting that depends on how they feel about you and what has happened in the
// world, the news, and who they are.

import type { SheetKey } from "../defs";
import type { Line, PersonDef } from "../talk";

interface Folk {
  title: string;
  names: string[];
  /** What they say when there is nothing else to say. */
  greet: string;
  /** Who they are, in their own words ({name} is filled in). */
  who: string;
}

const FOLK: Partial<Record<SheetKey, Folk>> = {
  farmer: {
    title: "farmer",
    names: ["Wat", "Hob", "Piers", "Simkin", "Jack", "Will", "Tom", "Geoffrey", "Dickon"],
    greet: "Morning. Can't stop long, the turnips won't hoe themselves.",
    who: "{name}. I work a strip by the brook, and Bram's lower field when he can pay.",
  },
  goodwife: {
    title: "goodwife",
    names: ["Agnes", "Joan", "Alice", "Margery", "Isabel", "Emma", "Avice", "Mabel"],
    greet: "Good day. If you're looking for Maud, she's in the Arms; if you're looking for trouble, try the Pines.",
    who: "{name}, Walter Carter's wife. Mother to half the children you'll trip over in the square.",
  },
  village_maid: {
    title: "village maid",
    names: ["Cicely", "Matilda", "Rose", "Beatrice", "Elinor", "Sybil", "Petronel"],
    greet: "Oh! Good day. You gave me a turn.",
    who: "{name}. I'm in service to the mayor, and I've the well-bucket to fill before noon.",
  },
  village_child: {
    title: "child",
    names: ["Kit", "Nell", "Robin", "Tib", "Pip", "Ned", "Moll", "Hal"],
    greet: "Are you a knight? You don't look like a knight.",
    who: "I'm {name}. I'm six. Nearly seven. I can whistle with two fingers. Watch. ...I can usually.",
  },
};

/** A small stable hash of a key, for picking a name. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The conversation of a nameless townsperson of a kind, or null for kinds that do not talk. */
export function townsfolk(kind: SheetKey, key: string): PersonDef | null {
  const f = FOLK[kind];
  if (!f) return null;
  const child = kind === "village_child";
  const name = f.names[hash(key) % f.names.length];
  const greet: Line[] = [
    { if: { armed: true }, text: child ? "Is that a real sword? Can I hold it? I won't drop it." : "Easy with that blade, friend." },
    { if: { world: "villager_killed" }, text: child ? "Mam says I'm not to talk to strangers any more." : "Someone's killed one of ours. Forgive me if I don't stand about talking." },
    { if: { world: "cave_cleared", opinion: 0 }, text: child ? "You killed the spiders! Was they big? Was they as big as a dog? Bigger?" : "You're the one cleared the spiders! A drink on me, next I see you at the Arms." },
    { if: { world: "villager_hurt" }, text: child ? "Somebody hit somebody. Mam said." : "Folk say there's a stranger laying into village folk. Not you, I hope." },
    { if: { opinion: 30 }, text: child ? "It's you! Hello! Hello!" : "Good day to you, friend!" },
    { if: { met: true }, text: child ? "You again! Have you got any bread?" : "Back again? Fine weather for it." },
    f.greet,
  ];
  return {
    name,
    title: f.title,
    // Children love sweet things and food; grown folk like food and drink.
    gifts: child
      ? { love: ["loaf_of_bread", "wedge_of_cheese", "mutton_pie"], like: ["@food", "@trinkets"], dislike: ["@fish", "@meat"], refuse: ["@weapons", "@drink", "goblin_ear"],
          say: { refuse: "Mam says I'm not allowed those." }, hint: "bread, cheese, pie. Anything to eat that isn't raw." }
      : { like: ["@food", "@drink", "@meat", "@fish"], dislike: ["goblin_ear"], bribe: 200,
          say: { bribe: "That's too fine a thing to take off a stranger. What would folk think?" } },
    talk: {
      start: [
        { if: { below: -40 }, goto: "afraid" },
        { goto: "hello" },
      ],
      nodes: {
        afraid: { say: child ? "Mam! MAM!" : "Keep away from me!" },
        hello: {
          say: greet,
          options: [
            { text: "Any news?", if: { notWorld: "villager_killed" }, goto: "news" },
            { text: "Who are you?", once: true, goto: "who" },
            { text: "Anything I should watch for, out in the wild?", goto: "wild" },
            // Children are always hungry.
            ...(child ? [{ text: "Are you hungry? Here, have some bread.", if: { has: "loaf_of_bread" }, once: true, do: { take: "loaf_of_bread", opinion: 15, world: "fed_child" }, goto: "loaf_of_bread" }] : []),
            { text: "Good day." },
          ],
        },
        news: {
          say: child
            ? [
                { if: { notWorld: "cave_cleared" }, text: "There's spiders in the cave! Big ones! Ned Carter went in and came out all white and now he doesn't talk." },
                "Osric let me pump the bellows! Once. He said not to tell.",
              ]
            : [
                { if: { notWorld: "cave_cleared" }, text: "Spiders, up in the cave under the Greyfells. The mayor wants someone to see to them, but nobody here's that daft." },
                { if: { notWorld: "stone_moved" }, text: "Nothing new. Hedda and Bram are at it over the boundary stone. Goblins in the Pines, as ever; the mayor pays for their ears." },
                "Quiet, thanks be. Goblins in the Pines, as ever; the mayor pays for their ears.",
              ],
          options: [{ text: "Thanks.", goto: "hello" }, { text: "Good day." }],
        },
        // Folk tales of the marsh-lights, and a warning about adders in the grass.
        wild: {
          say: child
            ? [
                { if: { hour: [19, 6] }, text: "Don't look at the lights over the marsh! Gran says if you follow one it takes you down in the water and you never come up. Not ever." },
                "Snakes! There's adders in the long grass. Pip got bit on the ankle and it went all fat and purple. He cried. I didn't cry. I wasn't bit.",
              ]
            : [
                { if: { hour: [19, 6] }, text: "On a night like this? The lights over Pine Marsh. Wisps, my gran called them. They bob along ahead of you, just out of reach, and you follow, and the next thing the water's at your chest and the toads are round you. Whatever you see out there, don't go after it." },
                "Adders, in the long grass and up on the warm rocks. They'll not chase you, but tread on one and you'll know it. Go soft where the grass is long. And after dark, keep out of Pine Marsh: there's lights there that lead folk into the deep water. Don't follow them.",
              ],
          options: [{ text: "I'll be careful.", goto: "hello" }, { text: "Good day." }],
        },
        who: {
          say: f.who,
          do: { opinion: 2 },
          options: [{ text: "Good to meet you, {name}.", goto: "hello" }, { text: "Good day." }],
        },
        loaf_of_bread: {
          say: "Thanks! It's all mine? Don't tell Mam, she'll say I've had my dinner.",
          options: [{ text: "Off you go.", goto: "hello" }],
        },
      },
    },
  };
}
