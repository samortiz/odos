// Every ring and neck-piece (merged into ITEMS through gear.ts). Their worth is given; their
// magic is a Charm (src/gear.ts).

import type { ItemDef } from "../rpg";
import { jewel } from "./gear_makers";

const RINGS: ItemDef[] = [
  jewel("ring", "Knotwork Ring", 50, "#c47f5d", undefined, "A copper band with a carved knot. Said to keep the heart steady.",
    { maxHp: 5, look: { rune: ["#6e3a12", "#b0601e", "#e89a3a", "#ffe0a0"] } }),
  jewel("ring", "Copper Band", 30, "#c47f5d", { defense: 1 }, "A plain copper ring. Farm folk wear them against aches and bad luck."),
  jewel("ring", "Ring of Might", 260, "#c8743a", { damage: 0.08 }, "A heavy iron ring set with a garnet. The arm that wears it hits harder."),
  jewel("ring", "Ring of Warding", 240, "#a0a060", { defense: 3 }, "A ring of twisted silver and iron that hardens the skin a little, like a potion of oak-skin that never wears off."),
  jewel("ring", "Ring of Swiftness", 300, "#f0e070", { speed: 0.1 }, "A thin gold ring set with a yellow topaz. Feet go lighter."),
  jewel("ring", "Ring of Quickness", 320, "#e0d0a0", { pace: 0.1 }, "Silver set with a chip of quartz that flickers. Your blows come round sooner."),
  jewel("ring", "Ring of Precision", 340, "#ff6060", { crit: 0.06 }, "A ruby cut to a point. Strikes find the soft places."),
  jewel("ring", "Ring of Mending", 380, "#7fdc6a", { hpRegen: 0.5 }, "A green jasper ring, warm as a hand. Small wounds close on their own while you wear it."),
  jewel("ring", "Ring of the Wellspring", 360, "#7a9aff", { meRegen: 0.3 }, "A sapphire as deep as a well. ME comes back faster."),
  jewel("ring", "Ring of Depths", 360, "#5a5adc", { maxMe: 15 }, "A dark blue stone in old gold. The well of ME runs deeper."),
  jewel("ring", "Salamander Ring", 420, "#ff8a2a", { resist: { fire: 0.5 } }, "A gold ring shaped as a salamander biting its tail. Fire does only half its harm to the wearer."),
  jewel("ring", "Ring of the North Wind", 400, "#9fe3f2", { resist: { frost: 0.5 } }, "White gold set with a moonstone, cold to the touch. Frost does only half its harm."),
  jewel("ring", "Ring of the Lodestone", 400, "#fff2a0", { resist: { shock: 0.5 } }, "An iron ring set with a lodestone. Lightning goes round its wearer and into the ground."),
  jewel("ring", "Wolfbane Ring", 520, "#9aa0a4", { kinWard: { wolves: 1 } }, "A silver ring with a sprig of wolfsbane under crystal. No wolf's bite can harm its wearer."),
  jewel("ring", "Spiderward Ring", 440, "#e8e6dc", { kinWard: { spiders: 0.5 }, ward: { grab: 0.5 } }, "A ring of woven silver wire, like a web. Spiders' fangs glance off, and webs often part before it."),
  jewel("ring", "Ring of the Adder", 340, "#9ac060", { ward: { poison: 0.75 } }, "A ring of two bronze snakes biting their tails. Venom seldom takes."),
  jewel("ring", "Ring of the Eel", 380, "#5d5a3a", { ward: { grab: 1 } }, "A slippery ring of eel-skin and silver. No tongue, web or root can hold the one who wears it."),
  jewel("ring", "Ring of Thorns", 300, "#7fbf6a", { thorns: 5 }, "A ring of silver briars with points on the inside, they say, and outside too. Whoever strikes the wearer is pricked."),
  jewel("ring", "Ring of the Leech", 460, "#8a2a34", { drain: 0.08 }, "A dark red stone like a drop of blood. Some of the harm you do comes back to you as health."),
  jewel("ring", "Shadow Ring", 360, "#56506a", { veil: 0.2, skills: { stealth: 2 } }, "A smoky crystal that seems to swallow light. Creatures notice its wearer from much less far."),
  jewel("ring", "Fisher's Ring", 160, "#4a7a8a", { skills: { fishing: 4 } }, "A pewter ring with a fish on it, worn by fishers on every coast. The fish come."),
  jewel("ring", "Forager's Ring", 160, "#7fbf6a", { skills: { foraging: 4 } }, "Wood and silver, with a sprig of rue inlaid. The eyes find what grows."),
  jewel("ring", "Ember Ring", 380, "#ff9a3c", { schools: { fire: 2 } }, "A fire opal that flickers from inside. Fire spells come readier."),
  jewel("ring", "Rime Ring", 380, "#c4e6f2", { schools: { frost: 2 } }, "A ring of clear crystal, always cold. Frost spells come readier."),
  jewel("ring", "Miser's Ring", 300, "#e8c040", { gold: 0.3 }, "A gold ring worn thin by counting. Coin finds its way to the wearer's purse."),
  jewel("ring", "Scholar's Ring", 400, "#d8c49a", { xp: 0.1 }, "An old ring with a tiny book carved on its bezel. Its wearer learns more from every fight."),
];

const NECKS: ItemDef[] = [
  jewel("neck", "Bone Charm", 35, "#dfd3b3", undefined, "A carved knucklebone on a cord. The goblins swear by them.", { defense: 1, maxHp: 5 }),
  jewel("neck", "Chieftain's Torc", 320, "#e0b43a", undefined, "A twisted gold neck-ring, much mended. A goblin chief wears its whole tribe's plunder at its throat.",
    { defense: 2, maxHp: 12 }),
  jewel("neck", "Hare's-Foot Charm", 60, "#9a7a58", { dodge: 0.05, speed: 0.05 }, "A hare's foot on a leather thong, for luck and quick feet."),
  jewel("neck", "Bear-Claw Necklace", 140, "#d4c8ac", { damage: 0.05, defense: 2 }, "Three bear claws on a cord. A hunter's boast, and a hunter's strength."),
  jewel("neck", "Pilgrim's Token", 120, "#c8b89a", { hpRegen: 0.3, xp: 0.05 }, "A lead badge from a shrine, worn smooth by thumbs. Travellers say it mends them on the road."),
  jewel("neck", "Amulet of Health", 280, "#c8423a", undefined, "A garnet in a gold cage on a chain. The heart beats stronger under it.", { maxHp: 15 }),
  jewel("neck", "Amulet of Vigour", 420, "#7fdc6a", { hpRegen: 0.8 }, "A green stone that pulses faintly. Wounds close as you fight."),
  jewel("neck", "Amulet of the Mind", 420, "#b98aff", { maxMe: 25, meRegen: 0.2 }, "An amethyst on a silver chain. The well runs deep and fills fast."),
  jewel("neck", "Witch's Eye", 480, "#c45ae0", { spellPower: 0.12 }, "A glass eye in a silver mount, that seems to look about on its own. Spells cast under it go harder."),
  jewel("neck", "Glowstone Pendant", 220, "#ffe8a0", { light: 6 }, "A pale stone that glows like a candle in the dark. Bats keep away from it."),
  jewel("neck", "Amber Amulet", 360, "#e8a020", { ward: { poison: 1, fever: 1 } }, "A lump of amber with a fly caught in it. Venom and fever cannot take the one who wears it."),
  jewel("neck", "Torc of the Hearth", 360, "#d8aa5a", { resist: { frost: 0.3, fire: 0.2 } }, "A bronze torc that keeps an even warmth. Neither cold nor flame bites as deep."),
  jewel("neck", "Storm Amulet", 400, "#fff2a0", { resist: { shock: 0.6 }, schools: { energy: 1 } }, "A twist of glass from where lightning struck sand. It drinks lightning."),
  jewel("neck", "Steel Gorget", 260, "#aeb3b0", { defense: 4 }, "A collar of steel plates to guard the throat. Not jewellery, quite.", { icon: "amulet" }),
  jewel("neck", "Collar of Iron", 300, "#6e6c68", { ward: { stun: 1 }, defense: 2 }, "A plain iron collar, like a hound's, charmed so its wearer cannot be dazed."),
  jewel("neck", "Wolfhide Collar", 320, "#7a7f84", { kinWard: { wolves: 0.5 }, speed: 0.05 }, "A collar of grey wolf fur. Wolves take its wearer for one of their own, and bite half as hard."),
  jewel("neck", "Huntsman's Collar", 340, "#8a6040", { kinWard: { beasts: 0.3 }, skills: { skinning: 2 } }, "Stag leather set with boar tusks. Wild beasts do less harm to its wearer."),
  jewel("neck", "Bramble Torc", 340, "#5a8a3a", { thorns: 8 }, "A torc of living briar that never dies back. Whoever strikes its wearer is torn."),
  jewel("neck", "Bloodstone Amulet", 520, "#8a1a2a", { drain: 0.1 }, "A green stone flecked with red. Some of the harm you do comes back to you."),
  jewel("neck", "Thief's Locket", 380, "#46464e", { veil: 0.25, gold: 0.15 }, "A black locket that holds nothing. Purses open to its wearer, and eyes pass over them."),
  jewel("neck", "Heartwood Amulet", 400, "#7a5e44", { schools: { beasts: 2, healing: 1 } }, "A disc of oak heartwood carved with a running hart. The wild listens to its wearer."),
  jewel("neck", "Summoner's Chain", 420, "#cfe9a8", { schools: { summoning: 2 }, maxMe: 10 }, "A chain of little silver links, each a different shape. What it calls comes surer."),
  jewel("neck", "Fen-Walker's Charm", 300, "#4a6b3e", { wade: true, ward: { poison: 0.3 } }, "A reed charm wound with green thread. Bog and shallows do not slow its wearer."),
  jewel("neck", "Fisher's Charm", 180, "#6a8a9a", { skills: { fishing: 3 }, wade: true }, "A carved fish-bone on a cord. Its wearer wades out to the best water without a thought."),
  jewel("neck", "Wyvern-Tooth Necklace", 480, "#a8b870", { kinWard: { dragons: 0.3 }, resist: { fire: 0.15 } }, "A wyvern's tooth on a gold chain. Its kin do less harm to the one who wears it."),
  jewel("neck", "Tarn-Pearl Pendant", 620, "#5a5a86", { kinWard: { deeps: 0.5 }, schools: { frost: 2 }, maxMe: 15 }, "A black pearl in a claw of old silver, always wet and always cold. Somebody wore it into the tarn. What lives in deep water does half its harm to the wearer."),
  jewel("neck", "Stoneheart Amulet", 480, "#8a8680", { kinWard: { giants: 0.3 }, resist: { crush: 0.25 } }, "A grey stone heart, heavy for its size. Clubs and fists land soft on its wearer."),
];

/** Every ring, then every neck-piece. */
export const JEWELLERY_ITEMS: ItemDef[] = [...RINGS, ...NECKS];
