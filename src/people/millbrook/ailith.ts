// Ailith, a huntress. Hunts the pine stand in Ashford Vale (vale_01) from dawn, works at her
// drying racks by the cottage at the meadow's edge in Millbrook (vale_03) from eleven, and
// lives there with her father Wystan, the old soldier (int_huntress). Whenever she is awake,
// even out hunting, she teaches skinning and butchery (each a trade, level 1, with a skinning
// knife if you lack one) and stalking (Stealth); at the racks or at home she also sells a knife
// and buys hides and meat. She also gives a first lesson in woodland plants (Foraging up to level 5), knows a
// hunter's brews (hints: green herbs, dark berries, a beast's part), and to a friend teaches her
// stalking potion (a Potion of Shadows, recipes.ts). Has tracked a wolf pack home to a cave in the
// Greyspine (int_greyspine_cave): the quest "alder_wolves".

import type { PersonDef } from "../../talk";
import { buys } from "../trade";
import { PAYS } from "../../data/market";

const HIDES = ["hare_pelt", "fox_pelt", "deer_hide", "stag_hide", "sheepskin", "cowhide", "pigskin", "goatskin", "badger_pelt", "otter_pelt", "wolf_pelt"];
const MEAT = ["jointed_hare", "dressed_fowl", "pheasant", "venison", "mutton", "pork", "beef", "goat_meat"];
/** With the prime grade of each (worth more: rpg.ts, carcassGoods). */
const graded = (ids: string[]) => ids.flatMap((id) => [id, `prime_${id}`]);

export const ailith: PersonDef = {
  name: "Ailith",
  title: "huntress",
  fights: { rank: "fighter", arm: "dagger" },
  ties: [{ who: "wystan", is: "father" }, { who: "hamo", is: "sells him venison (in Ashford)" }],
  looks: { kind: "village_maid", variant: "dark" },
  day: [
    { from: 5, at: "vale_01/hunting", wander: 6 },
    { from: 11, at: "vale_03/hides", wander: 1, acts: ["work", "talk"] },
    { from: 19, at: "int_huntress/home", doing: "home", wander: 1 },
    { from: 21, at: "int_huntress/ailith_bed", sleep: true },
  ],
  asleep: ["...!" , "Mm. Hare... downwind..."],
  shop: {
    name: "Ailith's Hides",
    kinds: ["hides", "meat"],
    say: [
      { if: { opinion: 40 }, text: "Let's see what you've brought. Clean work fetches a clean price." },
      "Hides and meat, I'll buy. A fine pelt is worth more than a hacked one.",
    ],
    // A knife comes with a lesson first (the "trades" node).
    sells: [
      { item: "skinning_knife", if: { any: [{ knows: ["skinning", true] }, { knows: ["butchery", true] }] } },
      // Her mother's words for a frightened animal, copied out for those she trusts.
      { item: "scroll_soothe_beast", price: 80, opinion: 10 },
      // Her own fletching, and her mother's briar-bound shafts for those she trusts most.
      { item: "arrows" },
      { item: "broadhead_arrows" },
      { item: "bramble_arrows", opinion: 25 },
      // More of the trade (data/gear.ts; scrolls, data/spells.ts), the best for friends.
      { item: "hunters_hanger" }, { item: "skinners_gloves" }, { item: "bear_claw_necklace", opinion: 10 },
      { item: "foragers_ring", opinion: 10 }, { item: "huntsmans_collar", opinion: 20 }, { item: "wolfhide_collar", opinion: 25 },
      { item: "heartwood_amulet", opinion: 30 }, { item: "ring_of_thorns", opinion: 25 }, { item: "bramble_torc", opinion: 35 },
      { item: "scroll_wolfs_stride" }, { item: "scroll_adders_bite", opinion: 5 }, { item: "scroll_bears_hide", opinion: 10 },
      { item: "scroll_calm_the_herd", opinion: 15 }, { item: "scroll_thorn_snare", opinion: 20 },
      { item: "scroll_beast_friend", opinion: 30 }, { item: "scroll_foxs_cunning", opinion: 30 }, { item: "scroll_roar", opinion: 45 },
      { item: "scroll_hornet_swarm", opinion: 55 },
    ],
    buys: [...buys(graded(HIDES)), ...buys(graded(MEAT), PAYS.side)],
  },
  gifts: {
    love: ["hunters_stew", "hunting_bow", "yew_stave", "rondel_dagger"],
    like: ["@food", "@weapons"],
    dislike: ["@trinkets", "@drink"],
    refuse: ["goblin_ear"],
    say: {
      love: "{item}. Now that's a gift for a hunter. You've an eye.",
      dislike: "Pretty. Useless in the woods, though.",
      refuse: "I hunt beasts, not goblins. Get that thing away from me.",
    },
    hint: "bows and yew, a good blade, and a hunter's stew at the day's end. Trinkets and drink do nothing for her.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      feast: {
        say: "Bear, if I've had a good day, and I mostly haven't. Glazed with something sweet, the way the bear would want it. You stand up to anything with claws after, and anything that bites you regrets it.",
        options: [{ text: "Show me.", if: { opinion: 20, recipe: ["honeyed_bear", false] }, do: { recipe: "honeyed_bear" }, goto: "feast_taught" }, ...[{ text: "Something else.", goto: "hub" }, { text: "Farewell." }]],
      },
      feast_taught: { say: "Now go and get your own bear. Mine's eaten.", options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }] },
      brews: {
        say: "A little. Mother taught me. For mending a gash, green herbs, two of them together. For a clean shot, dark berries: they sharpen the eye, and you see where to strike. And a beast's own part, brewed, keeps its kind off you; a boar's tusk with something green, and the boars think twice. Don't tell Father. He thinks it's all skill.",
        do: { lore: ["green_herbs", "dark_berries", "parts_ward"] },
        options: [
          { text: "Show me your hunting brew.", if: { opinion: 30, coins: 20, recipe: ["potion_huntsman", false] }, do: { coins: -20, recipe: "potion_huntsman" }, goto: "stalking" },
          { text: "Something else.", goto: "hub" },
          { text: "Farewell." },
        ],
      },
      stalking: {
        say: "There. Brew it the night before, drink it at first light: you'll see where the stag will be, and the boar won't get its tusks into you. And don't go poaching the mayor's deer with it, or I'll know where you learned.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      cold: { say: "You've been killing other folk's stock. I don't deal with your sort." },
      first: {
        say: [
          { if: { at: "hunting" }, text: "Down. Down! ...There, you've put up the hind. Ailith. I hunt here of a morning, and skin and joint at my racks in Millbrook after noon. Teach you something? Keep your voice down and I might." },
          "Mind the hides, they're drying. Ailith. I hunt the vale and the Pines, and I skin and joint for anyone who brings me a carcass. Or I teach them to do it themselves, for a fee.",
        ],
        options: [
          { text: "What would you teach me?", goto: "trades" },
          { text: "Good hunting to you.", do: { opinion: 3 }, goto: "hub" },
        ],
      },
      hub: {
        say: [
          { if: { at: "hunting" }, text: "Shh. Quietly, then. What is it?" },
          { if: { armed: true }, text: "Hunting, are we? Mind you don't stick a farmer's cow." },
          { if: { at: "home" }, text: "Father's at the Arms. You'll want me, then. Quick, I'm up before dawn." },
          { if: { opinion: 40 }, text: "There you are. Brought me anything good?" },
          { if: { met: true }, text: "Back from the woods?" },
          "Yes?",
        ],
        options: [
          { text: "What would you teach me?", if: { any: [{ knows: ["skinning", false] }, { knows: ["butchery", false] }, { knows: ["stealth", false] }] }, goto: "trades" },

          { text: "Do you know your plants?", goto: "plants" },
          { text: "Any advice?", if: { any: [{ knows: ["skinning", true] }, { knows: ["butchery", true] }] }, goto: "tips" },
          { text: "Let's trade. (Hides, meat and knives)", shop: true },
          { text: "Do you fish?", goto: "fishing" },
          { text: "What's the furthest you've tracked anything?", if: { noQuest: "alder_wolves" }, goto: "pack" },
          { text: "Five of the pack are dead.", if: { quest: ["alder_wolves", "kill"], questReady: "alder_wolves" }, goto: "pack_done" },
          { text: "About the wolves above the Alder...", if: { quest: ["alder_wolves", "kill"] }, goto: "pack_remind" },
          { text: "Do hunters brew anything?", if: { opinion: 10 }, goto: "brews" },
          { text: "What do you eat after a big kill?", if: { opinion: 20 }, goto: "feast" },
          { text: "Farewell." },
        ],
      },
      pack: {
        say: [
          { if: { level: 5 }, text: "Four days, last winter. A pack that had learned to follow carts. They'd let the driver see one, and the rest would be behind him. I went after them through the Pass country to Cold Tarn, and down the Alder River from there, on the south bank, and a little way along there's a pocket in the Greyspine, and a cave, and that's where they sleep. Seven, that I counted. I'd nine arrows. I came home. It's sat badly with me since." },
          "Further than you should go. It ended at a cave full of wolves, up in the Greyspine, and I turned round. When you've a few more scars, ask me where.",
        ],
        options: [{ text: "I'll go in after them.", if: { level: 5 }, do: { quest: ["alder_wolves", "kill"] }, goto: "pack_way" }, { text: "Something else.", goto: "hub" }],
      },
      pack_way: { say: "Five, then. Leave the rest: a pack that size again won't try for carts. They den near the mouth, both sides of the passage, so don't let the one you can see keep you busy. And don't go on past them. There was smoke coming from further in, and wolves don't cook.", options: [{ text: "Something else.", goto: "hub" }] },
      pack_remind: { say: "Cold Tarn, in the Greyspine, above Rushmere Fen. Follow the Alder down out of it, north-west, and keep to the south bank. It isn't far. There's bears on that stretch too, so go quietly, or go loudly, but make up your mind.", options: [{ text: "Something else.", goto: "hub" }] },
      pack_done: {
        say: "Five. ...You're not even limping. Here. Mother hunted in it for thirty years, and nothing with a grey coat ever got its teeth into her. I should have had it on that day, and I'd left it in the drawer because it's too fine for work. It wants wearing. Don't tell Father I cried.",
        do: { quest: ["alder_wolves", "done"], world: "alder_wolves_thinned", give: "wolfbane_ring", coins: 60, opinion: 25, xp: 130 },
        options: [{ text: "I'll wear it.", goto: "hub" }],
      },
      fishing: {
        say: "When the hunting's poor. Pine Marsh, up where the creek spreads out: thick with eels, I used to set traps there. Tench too, fat as piglets. Nobody goes, for the midges and the goblins. Suits me.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      trades: {
        say: [
          { if: { tool: "knife" }, text: "Skinning and butchering, and stalking. You've a blade fit for it, so it's twenty copper each for the knowing. A hide whole and a carcass jointed clean are worth a deal more than a hacked one. Stalking's the same price." },
          "Skinning and butchering, and stalking. You'll need a proper knife first, thirty copper, and I'll teach you one or the other with it. The other's twenty copper more. Stalking's twenty copper, knife or no.",
        ],
        options: [
          { text: "Buy a knife and learn skinning", if: { knows: ["skinning", false], lacks: "skinning_knife" }, buy: { item: "skinning_knife", price: 30 }, do: { teach: "skinning", opinion: 3 }, goto: "lesson_skin" },
          { text: "Buy a knife and learn butchery", if: { knows: ["butchery", false], lacks: "skinning_knife" }, buy: { item: "skinning_knife", price: 30 }, do: { teach: "butchery", opinion: 3 }, goto: "lesson_meat" },
          { text: "Teach me skinning", if: { knows: ["skinning", false], tool: "knife", coins: 20 }, do: { coins: -20, teach: "skinning", opinion: 2 }, goto: "lesson_skin" },
          { text: "Teach me butchery", if: { knows: ["butchery", false], tool: "knife", coins: 20 }, do: { coins: -20, teach: "butchery", opinion: 2 }, goto: "lesson_meat" },
          { text: "Teach me to stalk", if: { knows: ["stealth", false], coins: 20 }, do: { coins: -20, teach: "stealth", opinion: 2 }, goto: "lesson_stalk" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      lesson_skin: {
        say: "Kneel to the carcass while it's fresh: it won't keep long. Open it along the belly, work the hide off with the knife's back, not its edge. You'll ruin plenty at first. A fine pelt, without a nick, fetches twice what a ragged one does.",
        options: [{ text: "Thank you.", do: { opinion: 2 }, goto: "hub" }],
      },
      lesson_stalk: {
        say: "Crouch low and go slow. Watch the wind: it carries you to them before they see you. Put your feet down heel last on dry leaves, and stop when they lift their heads. The more you creep up on things, the closer you'll get.",
        options: [{ text: "Thank you.", do: { opinion: 2 }, goto: "hub" }],
      },
      lesson_meat: {
        say: "Only the creatures folk eat: deer, hare, sheep, pig, fowl, and so on. Not fox, not badger, and not wolf unless you're starving. Joint it at the bones and you'll waste little. Clean prime cuts sell for more than a hacked haunch.",
        options: [{ text: "Thank you.", do: { opinion: 2 }, goto: "hub" }],
      },
      plants: {
        say: [
          { if: { skill: ["foraging", 5] }, text: "You know as much as I do now, near enough. Hedda the weaver knows the dye plants better than anyone, and that pedlar Gilbert's sold herbs to every apothecary from here to the sea. Ask them." },
          "Some. You don't live off the woods without knowing which root feeds you and which one kills you. Most folk can pick a flower. Knowing which part to take, and not crushing it, that's what I'd teach. Twenty copper, and I'll walk you round the edge of the meadow.",
        ],
        options: [
          { text: "Teach me", if: { skillUnder: ["foraging", 5], coins: 20 }, do: { coins: -20, boost: ["foraging", 5], opinion: 2 }, goto: "lesson_plants" },
          { text: "Not now.", goto: "hub" },
        ],
      },
      lesson_plants: {
        say: "Dandelion, dig for the root, not the flower. Dock root for yellow, dock leaf for nettle stings. Fungus on dead wood, berries on the brambles; leave the red toadstools for the flies. Kneel to it, take it gently, and don't strip a plant bare. It'll come back if you let it.",
        options: [{ text: "Thank you.", do: { opinion: 2 }, goto: "hub" }],
      },
      tips: {
        say: [
          { if: { any: [{ skill: ["skinning", 8] }, { skill: ["butchery", 8] }] }, text: "You've the hands for it now. Your hides are coming off whole, and some of them fine. Otter's the best fur in the vale, if you can catch one." },
          "Be quick. A carcass doesn't keep, and you're slow yet. The more you do, the faster you'll be, and the less you'll spoil.",
        ],
        options: [{ text: "Something else.", goto: "hub" }],
      },
    },
  },
};
