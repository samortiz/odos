// Maud, who keeps the Millbrook Arms (int_hall). The Arms never shuts: she keeps the bar all
// night (so a traveller can always get a bed), sleeps the morning away in the chambers upstairs
// (int_hall_chambers) while Annot minds the house, goes out to the well for an hour after
// noon, and is back behind the bar from three. Her Annot and Tom sleep upstairs too; her lodgers Gilbert and Rafe sleep there too, and she lets the spare
// bed by the night (3 copper; free to a good friend). Her father is Edwin, the fisherman on Ashford lake. At the bar she sells food and drink (to
// take away, or a hot supper by the fire that mends you there and then) and her own healing
// potions, passes on what the village is saying (what the world flags say has happened),
// points you to the regulars, and likes those who buy a round. Her kitchen buys what the
// hedges give: berries, nuts, pot-herbs and the mushrooms worth eating (forage.ts). She teaches
// her dishes (recipes.ts) to those she likes, and knows what colour warms a pot (fire's lore).

import type { PersonDef } from "../talk";
import { buys, DISH_IDS } from "./trade";

/** What the Arms' kitchen buys from foragers. */
const KITCHEN = [
  "blackberries", "bilberries", "elderberries", "elderflowers", "rose_hips", "crab_apples", "haws", "rowan_berries", "juniper_berries",
  "hazelnuts", "beechnuts", "wild_oats", "nettle_tops", "fiddlehead", "dandelion_root", "arrowhead_tuber", "bulrush_root",
  "chicken_of_the_woods", "wood_ear", "honey_fungus", "heather_tips", "lime_blossom", "clover_blossom", "field_maple_sap", "birch_sap",
];

export const maud: PersonDef = {
  name: "Maud",
  title: "alewife of the Millbrook Arms",
  ties: [
    { who: "annot", is: "daughter" }, { who: "tom", is: "son" }, { who: "Wat, her late husband", is: "husband (dead)" },
    { who: "edwin", is: "father" }, { who: "gilbert", is: "lodger" }, { who: "rafe", is: "lodger" },
    { who: "ragna", is: "aunt (the Gull, in Gullhaven)" }, { who: "leofric", is: "a rival innkeeper (the Ford House, in Ashford; friendly)" }, { who: "oswy", is: "brings her barley (from Ashford)" }, { who: "hick", is: "lodger, on his round" }, { who: "wenlock", is: "lodger, on his round" },
  ],
  looks: { kind: "goodwife", variant: "madder" },
  day: [
    { from: 0, at: "int_hall/bar", wander: 0.6, acts: ["talk"] },
    { from: 7, at: "int_hall_chambers/maud_bed", sleep: true },
    { from: 14, at: "vale_03/well", wander: 1.2, acts: ["talk"] },
    { from: 15, at: "int_hall/bar", wander: 0.6, acts: ["talk"] },
  ],
  asleep: ["I'm up all night with the house... Let me sleep. Annot's at the bar.", "Annot, the barrels... zzz."],
  opinion: 10,
  lets: "int_hall_chambers/spare_bed",
  shop: {
    name: "The Millbrook Arms",
    kinds: ["inn", "meat", "fish"],
    say: [
      { if: { opinion: 30 }, text: "Bread from this morning, pies from the oven, meat from the smokehouse, and my potions. For you, a fair price." },
      "Bread, pies, cheese, dried meat, drink by the jug, and my potions, for them as gets bitten.",
    ],
    sells: [
      { item: "bread", price: 2 },
      { item: "meat_pie", price: 5 },
      { item: "cheese", price: 3 },
      { item: "dried_meat", price: 3 },
      { item: "ale", price: 1 },
      { item: "cider", price: 2 },
      { item: "mead", price: 6 },
      { item: "healing_draught", price: 40 },
      { item: "linen_bandage", price: 7 },
    ],
    buys: [...buys(KITCHEN, 0.7), ...buys(DISH_IDS, 0.7)],
  },
  gifts: {
    love: ["dish_baked_fish", "salmon", "trout", "eel", "venison", "prime_venison", "beef", "prime_beef"],
    like: ["@fish", "@meat", "cheese", "@berries"],
    dislike: ["@drink"],
    refuse: ["@trophies", "@hides"],
    say: {
      love: "{item}! Oh, that's going in a pie tonight. You'll have a slice, mind.",
      dislike: "{item}? Bringing drink into my own house! You've a nerve. ...Thank you, I suppose.",
      refuse: "Not in my kitchen! Get that out of here before it puts folk off their supper.",
    },
    hint: "good meat and fish for the kitchen: trout, eel, venison. Fish baked with herbs, that someone else cooked. Not drink; she's got plenty.",
  },
  talk: {
    start: [
      { if: { below: -40 }, goto: "cold" },
      { if: { met: false }, goto: "first" },
      { goto: "hub" },
    ],
    nodes: {
      cold: { say: "You'll drink elsewhere. There is no elsewhere. So you'll not drink." },
      first: {
        say: [
          { if: { quest: ["millbrook", "go"] }, text: "A new face! You'll be the one who's taken the old fisher's cottage up at Meresend; Oswy saw smoke from the chimney. I'm Maud, and this is the Arms. Come in by the fire." },
          { if: { at: "well" }, text: "You'll be the stranger they're all on about. Maud; I keep the Arms. I'm only out for my water and my gossip: come by the Arms after three, or any hour of the night, for ale, supper, or a bed." },
          "Come in, shut the door, you're letting the warm out. I'm Maud, and this is the Arms. Ale's a copper, supper's four, and the gossip's free to them that's buying.",
        ],
        options: [
          { text: "I've come down from Meresend. I was told to find you.", if: { quest: ["millbrook", "go"] }, do: { quest: ["millbrook", "done"], coins: 10, opinion: 5 }, goto: "newcomer" },
          { text: "An ale, then.", if: { coins: 1, at: "bar" }, do: { coins: -1, heal: 6, opinion: 3 }, goto: "ale" },
          { text: "What's the gossip?", goto: "gossip" },
          { text: "Just looking.", goto: "hub" },
        ],
      },
      road: {
        say: "Everyone, sooner or later. Hick the tinker every eighth day, with his barrow and his lies. Wenlock the palmer every sixth, on his way to the well on Gull Point. Oswy from Ashford with my barley. My aunt Ragna keeps the Gull down in Gullhaven, and Leofric the Ford House in Ashford; tell them Maud's doing well, and charging less.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      hub: {
        say: [
          { if: { world: "villager_hurt", below: 0 }, text: "I know what you did. Say what you want and be quick about it." },
          { if: { at: "well" }, text: "Out for my water. I'm back behind the bar at three, love; Annot's pouring till then." },
          { if: { hour: [1, 6] }, text: "Still up? So am I. The Arms never shuts: there's a fire in and a bed upstairs if you want one." },
          { if: { hour: [21, 1] }, text: "Getting on, isn't it. Don't mind the hour; I keep the house all night." },
          { if: { world: "cave_cleared" }, text: "There's the spider-killer! Sit, sit. The house is glad of you." },
          { if: { opinion: 40 }, text: "My favourite customer. Don't tell Bram, he thinks it's him." },
          { if: { met: true }, text: "Back again? What'll it be?" },
          "What'll it be?",
        ],
        options: [
          { text: "I've come down from Meresend. I was told to find you.", if: { quest: ["millbrook", "go"] }, do: { quest: ["millbrook", "done"], coins: 10, opinion: 5 }, goto: "newcomer" },
          { text: "An ale, Maud.", if: { coins: 1, at: "bar" }, do: { coins: -1, heal: 6, opinion: 2 }, goto: "ale" },
          { text: "A hot supper, by the fire.", if: { coins: 4, at: "bar", hour: [15, 3] }, do: { coins: -4, heal: 60, opinion: 2 }, goto: "supper" },
          { text: "A round for the house!", if: { coins: 8, at: "bar", hour: [17, 1] }, once: true, do: { coins: -8, opinion: 12, world: "stood_round" }, goto: "round" },
          { text: "Food and drink to take with me. (Trade)", shop: true },
          { text: "Is there a bed to be had?", if: { lodged: false }, goto: "bed" },
          { text: "Which bed is mine tonight?", if: { lodged: true }, goto: "abed" },
          { text: "Any news?", goto: "gossip" },
          { text: "Anyone here looking for help?", goto: "regulars" },
          { text: "Do you buy in fish for the kitchen?", goto: "fishing" },
          { text: "Do you want anything from the hedges?", goto: "kitchen" },
          { text: "I've brought your nettle tops.", if: { quest: ["nettles", "bring"], has: ["nettle_tops", 4] }, goto: "nettles_done" },
          { text: "Will you teach me to cook?", goto: "cookery" },
          { text: "Who comes through the Arms?", goto: "road" },
          { text: "Farewell." },
        ],
      },
      bed: {
        say: [
          { if: { opinion: 40 }, text: "For you? The bed under the far window upstairs, and put your purse away; you've done enough for this house. Gilbert snores, and Rafe comes up late, so don't come crying to me." },
          "Three coppers a night for the bed under the far window upstairs, clean straw and a blanket, and you're out by morning. Gilbert snores, I'll warn you. The rest are ours and the lodgers', so keep to your own.",
        ],
        options: [
          { text: "I'll take it, thank you.", if: { opinion: 40 }, do: { lodge: true, opinion: 1 }, goto: "let" },
          { text: "I'll take it. (3 copper)", if: { below: 40, coins: 3 }, do: { coins: -3, lodge: true, opinion: 1 }, goto: "let" },
          { text: "Something else.", goto: "hub" },
          { text: "Farewell." },
        ],
      },
      let: {
        say: "It's yours till morning. Up the stair at the back, the bed under the far window. Sleep whenever you like after seven; I'll not have folk abed in the daytime.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      abed: {
        say: "The one under the far window, up the stair, same as I told you. Paid till morning. Now off with you, or buy something.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      fishing: {
        say: "I'd take trout any day: my father Edwin says the brook has them, but the Ash has fatter. And eels, for jellying, out of that marsh up in the Pines. Not roach. Nobody wants roach. Bring me a salmon from the Ash mouth and I'll make you a pie the reeve would weep at.",
        do: { tastes: { love: ["trout", "eel", "salmon"] } },
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      kitchen: {
        say: "Berries for pies and jelly, nuts, nettles for the pottage, a few good mushrooms. Chicken-of-the-woods, if you find it: yellow shelves on a dead oak, eats like a fowl. Not toadstools, and nothing you're not sure of. I'll not poison the reeve. Bring them to the bar and I'll pay fair.",
        do: { tastes: { like: ["@berries"] } },
        options: [
          { text: "I'll pick you some nettles.", if: { noQuest: "nettles" }, do: { quest: ["nettles", "bring"] }, goto: "nettles" },
          { text: "Something else.", goto: "hub" },
          { text: "Farewell." },
        ],
      },
      nettles: {
        say: "Would you? Four good handfuls of the tops, the young leaves, not the stalks. They grow about the houses and all along the brook. Take them gently or they'll have you; you'll learn. Bring them to the bar.",
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      nettles_done: {
        say: "Lovely and young, and hardly bruised. Sit, sit: there's a bowl of yesterday's pottage on the hob, and you'll have it with a cup of my best. And a few coppers for your trouble.",
        do: { take: ["nettle_tops", 4], quest: ["nettles", "done"], coins: 8, heal: 40, opinion: 10, xp: 10 },
        options: [{ text: "Thank you, Maud.", goto: "hub" }],
      },
      cookery: {
        say: [
          { if: { below: 10 }, text: "Teach you? I've a taproom to run. Drink a few more of my ales and we'll see." },
          "Cook? Anyone can boil a thing. Cooking's knowing what goes with what: meat wants roots, fish wants green herbs, berries want nuts to stand up to them. And mind what you put in: there's things in the hedges that'll have you dead by morning. What do you want to know?",
        ],
        options: [
          { text: "Teach me your stew.", if: { opinion: 10, recipe: ["dish_stew", false] }, do: { recipe: "dish_stew", opinion: 2 }, goto: "taught" },
          { text: "Something with fish?", if: { opinion: 20, recipe: ["dish_fish_stew", false] }, do: { recipe: "dish_fish_stew" }, goto: "taught_fish" },
          { text: "Something sweet?", if: { opinion: 30, recipe: ["dish_pudding", false] }, do: { recipe: "dish_pudding" }, goto: "taught" },
          { text: "What makes a pot hot?", if: { opinion: 10 }, goto: "warm" },
          { text: "Something else.", goto: "hub" },
        ],
      },
      taught: {
        say: "There. Not so hard, is it? Don't you go telling Annot I gave it away; she's been after that one for years.",
        options: [{ text: "More, Maud.", goto: "cookery" }, { text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      taught_fish: {
        say: "My father's, that one. He ate it every night for forty years and says it's why he's still alive. I say it's spite.",
        options: [{ text: "More, Maud.", goto: "cookery" }, { text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      warm: {
        say: "A cook's trick, from my mother. There's fire in {hue:fire}. A pinch in the pot on a winter's night and the whole table's sweating. Brewers boil it down for something stronger, I'm told, but I don't hold with that.",
        do: { lore: ["fire", "hue"] },
        options: [{ text: "More, Maud.", goto: "cookery" }, { text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      ale: {
        say: [
          { if: { talks: 3 }, text: "Same as always. Bram says it's what gives him his good looks, which tells you all you need to know." },
          "There you go. Mind, it's strong. The last stranger who had three slept in the pig-sty.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      supper: {
        say: [
          { if: { opinion: 30 }, text: "Pottage, a heel of bread and a slice of the good pie. Sit by Wystan, he won't bite. Eat it all, you're thin." },
          "Pottage with bacon in it, and bread to wipe the bowl. Sit by the fire and get it down you.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      newcomer: {
        say: "Were you now. Well, you're welcome here. Here: ten copper, to start you, and you'll pay me back in custom. If it's work you want, Aldous the reeve is out by the well by day, and he's always got something wants doing. Gilbert the pedlar has errands, and old Wystan by the hearth will tell you about the wolves if you stand him an ale. Ashford's a long walk up the Old Road; get your feet under you here first.",
        options: [{ text: "Anyone else looking for help?", goto: "regulars" }, { text: "Something else.", goto: "hub" }, { text: "Thank you, Maud." }],
      },
      regulars: {
        say: [
          { if: { noQuest: "wolves" }, text: "Wystan by the hearth's been on about the wolves in the Pines all week; stand him an ale and he'll tell you. Gilbert the pedlar's always got some errand. And our Annot's been moping about something, if you can get it out of her, which I can't." },
          { if: { noQuest: "parcel" }, text: "Gilbert the pedlar's always got some errand going. And our Annot's moping about something; she'll not tell her mother." },
          { if: { noQuest: "horn" }, text: "Our Annot's been moping about something. She'll not tell her mother; she might tell you." },
          "Aldous, out by the well, if you want the reeve's work. The rest in here only want their ale.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
      round: {
        say: "You hear that? Drinks on the stranger! ... Well. You've made some friends tonight, whether you wanted them or not.",
        options: [{ text: "Something else.", goto: "hub" }],
      },
      gossip: {
        say: [
          { if: { world: "villager_killed" }, text: "Someone's killed one of ours. Murdered, here, in Millbrook. The reeve's sent to the hundred for men." },
          { if: { world: "villager_hurt", notWorld: "cave_cleared" }, text: "Some stranger's been laying hands on village folk. If I find out who, they'll drink in the river." },
          { if: { world: "stone_moved" }, text: "Bram moved the boundary stone back! Hedda's been smiling all week; it's unsettling. They say you talked him round." },
          { if: { world: "cave_cleared" }, text: "Everyone's talking about you and those spiders. Bram tells it like he was there." },
          { if: { world: "wolves_thinned" }, text: "Wystan's telling everyone about you and the wolves. He's added two to the count each time." },
          { if: { world: "fed_child" }, text: "Somebody's been feeding the Carter children sweet bread. Their mam's grateful, though she'll never say so." },
          "Bram and Hedda are at it over the boundary stone again. Osric's in a mood, but when isn't he. And goblins took two of the Carters' hens on Thursday, bold as you like.",
        ],
        options: [{ text: "Something else.", goto: "hub" }, { text: "Farewell." }],
      },
    },
  },
};
