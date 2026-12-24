// Wybert, forester (int_hill_forester): rides Hollin Wood, south-west of Hillcrest, for the lord's
// deer and timber, and finds Ailward his yew. A pack has taken to following travellers there
// (quest "hollin_wolves").

import type { PersonDef } from "../../talk";
import { lessons } from "../trade";

export const wybert: PersonDef = {
  name: "Wybert",
  title: "forester",
  fights: { rank: "fighter", arm: "staff" },
  ties: [{ who: "ailward", is: "finds him yew" }, { who: "godric", is: "a fellow woodsman (in Greystone Pines)" }],
  looks: { kind: "farmer", variant: "walnut" },
  day: [
    { from: 6, at: "hollin_wood/forester_ride", doing: "wood", wander: 5, acts: ["work"] },
    { from: 16, at: "int_hill_forester/home", doing: "home", wander: 1 },
    { from: 18, at: "int_hill_inn/window_table", doing: "inn", sit: true, acts: ["talk"] },
    { from: 21, at: "int_hill_forester/wybert_bed", sleep: true },
  ],
  asleep: ["...the hart... upwind..."],
  gifts: { love: ["hunters_stew", "prime_venison"], like: ["@meat", "@drink"], dislike: ["@flowers"], hint: "venison, or a hunter's stew." },
  talk: {
    start: [{ if: { below: -40 }, goto: "cold" }, { if: { met: false }, goto: "first" }, { goto: "hub" }],
    nodes: {
      ...lessons("lessons", "The lord's deer don't skin themselves. I can show you, if you've a knife; Rowena has them, or I'll sell you my spare.", [
        { skill: "skinning", ask: "Teach me skinning", price: 20, tool: { tool: "knife", item: "skinning_knife", with: 50, buy: "Buy a knife and learn skinning" }, done: "Start at the hocks. Peel it like a stocking, and use your fist between hide and meat, not the blade. A deer hide whole is worth the deer." },
        { skill: "skinning", to: 10, from: 5, ask: "Teach me to save the fine ones", price: 70, if: { opinion: 15 }, done: "Cold beasts skin badly: do it while it's warm. Keep the fat off the hide, roll it hair-in, and it'll go to Drogo in Aldermouth as a fine one." },
      ]),
      venison: {
        say: "With bilberries, off the heath at the wood's edge, boiled down to a black sauce. The old foresters say it lets you see in the dark. I say it lets you see there's more venison.",
        options: [{ text: "Show me.", if: { opinion: 20, recipe: ["venison_with_bilberry_sauce", false] }, do: { recipe: "venison_with_bilberry_sauce" }, goto: "wybert_taught" }, { text: "Something else.", goto: "hub" }],
      },
      wybert_taught: { say: "And the deer it's made from had better be one I gave you.", options: [{ text: "Something else.", goto: "hub" }] },
      cold: { say: "Stay out of my wood." },
      first: { say: [{ if: { at: "wood" }, text: "Quiet. You'll scare the deer. Wybert, forester. This is Hollin Wood, and I keep it." }, "Wybert. Forester of Hollin Wood."], options: [{ text: "Any trouble in the wood?", goto: "wolves" }, { text: "Good to meet you.", do: { opinion: 3 }, goto: "hub" }] },
      hub: {
        say: "What is it?",
        options: [
          { text: "Any trouble in the wood?", if: { noQuest: "hollin_wolves" }, goto: "wolves" },
          { text: "I've killed three of the wolves.", if: { quest: ["hollin_wolves", "kill"], questReady: "hollin_wolves" }, goto: "wolves_done" },
          { text: "About the wolves...", if: { quest: ["hollin_wolves", "kill"] }, goto: "wolves_remind" },
          { text: "Tibbe at the Holly Bush wants to be a forester.", if: { quest: ["foresters_boy", "wybert"] }, goto: "tibbe" },
          { text: "How do you cook venison?", if: { opinion: 20 }, goto: "venison" },
          { text: "Whose is the hut in Crownwood?", goto: "thorold" },
          { text: "Would you teach me to skin?", if: { at: ["wood", "home"] }, goto: "lessons" }, { text: "Farewell." },
        ],
      },
      // The empty hut in crowns_east (int_trapper_hut).
      thorold: { say: "The empty hut in Crownwood? Nobody's. It was Thorold's: a trapper, and no friend of mine, for half of what he trapped was the lord's. West of the town, at the near side of the wood. We hunted each other nine winters, him and me. I never caught him, and I'll tell you now I never tried on a Sunday.", options: [{ text: "Where is he now?", goto: "thorold_gone" }, { text: "Something else.", goto: "hub" }] },
      thorold_gone: { say: "He went up toward the Crowns after a white hart, with his bow and three days' bread, and that's four years since. I looked for him. A week, I looked. He'd left the fire laid and his chest shut, like a man coming back to supper. I ought to have cleared it out. You do it, if you're passing. There are bears in that wood, and worse, so go armed.", options: [{ text: "Something else.", goto: "hub" }] },
      tibbe: {
        say: "The potboy? I know he does. He held my bow like it was a baby. Tell him this: when he's fourteen, I'll have him. Till then he's to learn the trees, every one in the wood, by the bark, in winter, with no leaves to help him. If he can do that, he's a forester already, and I'll only have to teach him to be quiet.",
        do: { quest: ["foresters_boy", "tibbe"] },
        options: [{ text: "I'll tell him.", goto: "hub" }],
      },
      wolves: { say: "A pack, bold as brass, following travellers on the North Road through the wood. They've not killed anyone yet. Yet. Kill three of them and the rest'll learn.", options: [{ text: "I'll hunt them.", do: { quest: ["hollin_wolves", "kill"] }, goto: "hub" }, { text: "Not now.", goto: "hub" }] },
      wolves_remind: { say: "Hollin Wood, south-west of the town, along the North Road. Three.", options: [{ text: "Something else.", goto: "hub" }] },
      wolves_done: {
        say: "Three! Here: my spare bow, and fifty copper. You shoot like a forester. And the foresters' midwinter dish: venison roasted on a bed of holly. You'll not feel the cold all day. Don't ask me where the venison comes from; I won't ask you.",
        do: { quest: ["hollin_wolves", "done"], world: "hollin_wolves_killed", give: "hunting_bow", coins: 50, opinion: 20, xp: 40, recipe: "yule_venison" },
        options: [{ text: "Thank you.", goto: "hub" }],
      },
    },
  },
};
