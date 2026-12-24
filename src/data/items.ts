// The everyday items: arrows, bags, food and drink, quest things, trophies and goods, the trades'
// tools, and wood. rpg.ts merges them into ITEMS with the rest: fish (fish.ts), meat and hides
// (carcass.ts), foraged goods (forage.ts), dishes and potions (dishes.ts, potions.ts), gear
// (weapons.ts, armour.ts, jewellery.ts), ore and gems (minerals.ts), and the scrolls and recipes it makes from the spells
// and dishes. The fields of an item are ItemDef's (rpg.ts). Prices are in copper.

import type { ItemDef } from "../rpg";

export const ARROWS: Record<string, ItemDef> = {
  // Arrows: a bow looses one a shot, from the bag (Hero.nock). Plain ones are cheap and every
  // town sells them; the others are a bowyer's or a hedge-witch's work, and dearer.
  arrows: { name: "Arrows", stacks: true, value: 1, icon: "arrows", tint: "#c9ccc8", ammo: {}, text: "Ash shafts, goose-fletched, with plain iron heads; sold by the sheaf. One is loosed a shot. Those that miss can often be found again, and those that strike pulled from the body." },
  broadhead_arrows: { name: "Broadhead Arrows", stacks: true, value: 4, icon: "arrows", tint: "#e0b07a", ammo: { damage: 2, inflicts: { ailment: "bleed", chance: 0.3, seconds: 6, power: 1 } }, text: "Wide, barbed heads for big game. They open a wound that goes on bleeding." },
  bodkin_arrows: { name: "Bodkin Arrows", stacks: true, value: 5, icon: "arrows", tint: "#7c8288", ammo: { damage: 4 }, text: "Long square heads of hardened steel, made for the earl's archers. They punch through mail, and through hide and scale as easily." },
  fire_arrows: { name: "Fire Arrows", stacks: true, value: 9, icon: "arrows", tint: "#ff9a3c", ammo: { damage: 1, kind: "fire", inflicts: { ailment: "burn", chance: 0.5, seconds: 4, power: 2 } }, text: "Heads bound in pitch-soaked tow under a fire-caller's sign. The sign wakes in the air, and they strike burning." },
  frost_arrows: { name: "Frost Arrows", stacks: true, value: 9, icon: "arrows", tint: "#9fe3f2", ammo: { damage: 1, kind: "frost", inflicts: { ailment: "slow", chance: 0.6, seconds: 4, power: 0.4 } }, text: "Heads of rimed glass, cold enough to mist on a summer's day. Whatever they strike goes heavy-limbed with the chill." },
  bramble_arrows: { name: "Bramble Arrows", stacks: true, value: 11, icon: "arrows", tint: "#7fbf6a", ammo: { inflicts: { ailment: "root", chance: 0.35, seconds: 2.5 } }, text: "Shafts wound in green briar by a hedge-witch. Where they strike, the briar sprouts and holds a creature to the ground." },
  thunderhead_arrows: { name: "Thunderhead Arrows", stacks: true, value: 14, icon: "arrows", tint: "#ffe066", ammo: { damage: 2, kind: "crush", inflicts: { ailment: "stun", chance: 0.25, seconds: 1 } }, text: "Blunt heads of a dark stone that cracks like thunder as it strikes, and leaves what it hits dazed." },
};

export const BAGS: Record<string, ItemDef> = {
};

export const PROVISIONS: Record<string, ItemDef> = {
  // Food and potions
  loaf_of_bread: { name: "Loaf of Bread", heal: 15, mends: 20, stacks: true, value: 2, icon: "bread", tint: "#c8945a", text: "Brown bread, a day old." },
  dried_meat: { name: "Dried Meat", heal: 12, mends: 15, stacks: true, value: 8, icon: "jerky", sort: "bread", tint: "#8f4f3f", text: "Salted and smoked. Chewy." },
  wedge_of_cheese: { name: "Wedge of Cheese", heal: 14, mends: 20, stacks: true, value: 3, icon: "cheese", tint: "#e2c46a", text: "Hard ewe's-milk cheese with a rind like bark." },
  mutton_pie: { name: "Mutton Pie", heal: 30, mends: 30, stacks: true, value: 10, icon: "pie", sort: "bread", tint: "#b8743e", text: "Maud's pie: mutton, onion and a lot of pepper, in a crust you could stand on." },
  jug_of_ale: { name: "Jug of Ale", heal: 6, mends: 8, stacks: true, value: 1, icon: "mug", tint: "#b98a3e", text: "Brown, thick and a little sour. Brewed in the Arms' back room." },
  jug_of_cider: { name: "Jug of Cider", heal: 8, mends: 8, stacks: true, value: 2, icon: "mug", tint: "#d9b44a", text: "Rough cider from the Carters' orchard. Sharper than it looks." },
  flask_of_mead: { name: "Flask of Mead", heal: 20, mends: 25, stacks: true, value: 6, icon: "flask", sort: "mug", tint: "#e0a83c", text: "Honey wine, sweet and strong. Warms you to your boots." },
  silver_rimmed_horn: { name: "Silver-Rimmed Horn", value: 40, keep: true, icon: "horn", tint: "#d8c8a0", text: "An ox horn rimmed and tipped with silver, a W scratched by the rim. Someone's treasure." },
  pedlars_parcel: { name: "Pedlar's Parcel", value: 0, keep: true, icon: "parcel", tint: "#a07a4e", text: "Sewn up in sacking and tied with cord. Heavy for its size. For Osric the smith." },
  gannets_bell: { name: "The Gannet's Bell", keep: true, value: 60, icon: "bell", tint: "#b8923e", text: "A small bronze ship's bell, green in the cracks, with GANNET round the rim. It still rings true." },
  pattern_book: { name: "The Master's Pattern Book", keep: true, value: 0, icon: "book", tint: "#6a4630", text: "A master armourer's book: a hundred leaves of plate and rivet, drawn to size, in a hand that never hurried. Someone has kept it dry for fifty years." },
  mildriths_herbal: { name: "Mildrith's Herbal", keep: true, value: 0, icon: "book", tint: "#5f7a4a", text: "Fifty years of the mountains in a cramped hand: what grows where, and when, with the flowers themselves pressed between the leaves. A goblin has chewed one corner and thought better of it." },
  mine_ledger: { name: "The Mine's Last Ledger", keep: true, value: 0, icon: "book", tint: "#4a4640", text: "A tally book, black with coal dust. Every man's name, every shift, down and up again. On the last page forty go down, and forty come up, each ticked in the same steady hand; and the hand's own name is last." },
  margerys_ring: { name: "Margery's Ring", keep: true, value: 0, icon: "ring", tint: "#c8ccd0", text: "A thin old silver ring with a heron on it, and a small tooth-mark. Margery the washerwoman lost it down a drain in Aldermouth." },
  old_works_rubbing: { name: "Rubbing of the Old Works", keep: true, value: 0, icon: "letter", tint: "#b8b4a4", text: "Charcoal on paper, from the stone on the thirtieth level: rows of small square letters. Aldwin the scrivener can read it, or says he can." },
  wardens_seal: { name: "The Warden's Seal", keep: true, value: 0, icon: "rune", tint: "#7ce0f4", text: "A disc of black stone as wide as a hand, with a cold blue rune in it, and writing round the rim. It is warm, a little, on one side." },
  // The waystones: each takes who carries it into any rock ring to its own (data/waystones.ts, rings.ts).
  millbrook_waystone: { name: "Millbrook Waystone", keep: true, value: 0, icon: "rune", tint: "#8fc47a", text: "A flat grey stone the size of a palm, with a mill-wheel cut in it and a ring round the wheel. Carry it into any ring of rocks and it takes you to the one west of Millbrook." },
  ashford_waystone: { name: "Ashford Waystone", keep: true, value: 0, icon: "rune", tint: "#d8a860", text: "A flat grey stone the size of a palm, with an ash leaf cut in it and a ring round the leaf. Carry it into any ring of rocks and it takes you to the one east of Ashford." },
  hillcrest_waystone: { name: "Hillcrest Waystone", keep: true, value: 0, icon: "rune", tint: "#e8e0c8", text: "A flat grey stone the size of a palm, with a ram's horn cut in it and a ring round the horn. Carry it into any ring of rocks and it takes you to the one north of Hillcrest." },
  gullhaven_waystone: { name: "Gullhaven Waystone", keep: true, value: 0, icon: "rune", tint: "#7ab8d8", text: "A flat grey stone the size of a palm, smoothed by the sea, with a gull cut in it and a ring round the gull. Carry it into any ring of rocks and it takes you to the one north-east of Gullhaven." },
  aldermouth_waystone: { name: "Aldermouth Waystone", keep: true, value: 0, icon: "rune", tint: "#c88ad0", text: "A flat grey stone the size of a palm, with a tower cut in it and a ring round the tower. Carry it into any ring of rocks and it takes you to the one south of Aldermouth." },
  hildas_letter: { name: "Hilda's Letter", keep: true, value: 0, icon: "letter", tint: "#e0d4b0", text: "A letter folded small and sealed with a blob of tallow, for Hedda the weaver in Millbrook. It smells of wool." },
  antidote: { name: "Antidote", cures: ["poison", "fever"], stacks: true, value: 35, icon: "potion", tint: "#7fcf4a", text: "Green and foul, steeped from bitter herbs. Drawn off quickly, it stops venom in the blood, and breaks a filth fever." },
  linen_bandage: { name: "Linen Bandage", cures: ["bleed"], heal: 4, instant: true, stacks: true, value: 6, icon: "bandage", sort: "pouch", tint: "#e8e0c8", text: "A roll of clean boiled linen. Bound tight, it stops a wound bleeding." },
  healing_potion: { name: "Healing Potion", heal: 40, instant: true, stacks: true, value: 40, icon: "potion", tint: "#c8423a", text: "Bitter, red and thick. Closes wounds quickly." },
  // Stronger potions for those who can take, and give, a great deal more.
  strong_healing_potion: { name: "Strong Healing Potion", heal: 100, instant: true, stacks: true, value: 110, icon: "potion", tint: "#a82a3a", text: "Dark as old wine and twice as thick. A soldier's draught: it shuts a sword-cut while you watch." },
  great_healing_potion: { name: "Great Healing Potion", heal: 200, instant: true, stacks: true, value: 260, icon: "potion", tint: "#7a1830", text: "Nearly black, and warm in the hand. A master's brewing, steeped a month: it brings a body back from the very edge." },
};

export const TROPHIES: Record<string, ItemDef> = {
  // Trophies and goods
  rat_tail: { name: "Rat Tail", stacks: true, value: 1, icon: "tail", sort: "pouch", tint: "#c4948a", text: "A long, naked, scaly tail. The mayor pays a bounty on them, holding them at arm's length." },
  boar_tusk: { name: "Boar Tusk", stacks: true, value: 20, icon: "tusk", sort: "pouch", tint: "#e0d2a4", text: "A curved yellow tusk, sharp along its inner edge. Hunters wear them; carvers want them." },
  troll_hide: { name: "Troll Hide", stacks: true, value: 90, icon: "hide", tint: "#5e6e52", text: "A slab of gray-green hide, thick as bark and still damp. Armourers say it turns a blade, if you can cure it." },
  troll_tooth: { name: "Troll Tooth", stacks: true, value: 60, icon: "tusk", sort: "pouch", tint: "#d8ccaa", text: "A yellow tusk the size of a thumb. Ground fine, apothecaries say it helps wounds knit." },
  adder_skin: { name: "Adder Skin", stacks: true, value: 15, icon: "snakeskin", sort: "hide", tint: "#8a7e6a", text: "A thin gray-brown snakeskin with a dark zigzag down it. Glovers and bowyers want it for grips." },
  adder_venom_sac: { name: "Adder Venom Sac", stacks: true, value: 20, icon: "sac", sort: "pouch", tint: "#d8c870", text: "A tiny bladder of an adder's venom. Apothecaries make antidote from the very thing it cures." },
  wisp_light: { name: "Wisp-Light", stacks: true, value: 50, icon: "vial", sort: "pouch", tint: "#a8d4ff", text: "A mote of cold witch-light that would not go out, caught in a stoppered vial. It glows faintly blue, and is never warm." },
  bat_wing: { name: "Bat Wing", stacks: true, value: 4, icon: "wing", sort: "hide", tint: "#4a3a32", text: "A dried bat's wing, thin as old leather. Hedge-witches buy them by the dozen, and won't say what for." },
  wyvern_scale: { name: "Wyvern Scale", stacks: true, value: 80, icon: "scale", sort: "hide", tint: "#7a8a4a", text: "A bronze-green scale the size of a palm, harder than horn and light as bark. Armourers would sell their mothers for a shirt's worth." },
  wyvern_venom: { name: "Wyvern Venom", stacks: true, value: 150, icon: "vial", sort: "pouch", tint: "#a8c040", text: "A stoppered flask of venom drawn from a wyvern's sting, faintly green and still warm. One drop would drop an ox." },
  dragon_scale: { name: "Dragon Scale", stacks: true, value: 200, icon: "scale", sort: "hide", tint: "#7a2420", text: "A plate of oxblood scale as broad as a hand, still warm. No smith in the hundred knows how to work it." },
  dragons_heart: { name: "Dragon's Heart", value: 1000, icon: "heart", sort: "pouch", tint: "#ff7a20", text: "A dragon's heart, dried hard as amber, with an ember still glowing deep inside it. Alchemists speak of a potion of embers that never fades." },
  hoard_crown: { name: "Hoard Crown", value: 1500, icon: "crown", sort: "amulet", tint: "#e8c040", text: "A heavy gold crown from the dragon's hoard, set with garnets. Older than the hundred; the mayor would give a great deal to have it." },
  gold_chalice: { name: "Gold Chalice", value: 300, icon: "chalice", sort: "horn", tint: "#e0b040", text: "A dwarf-made cup of beaten gold, scorched black on one side." },
  leech_bait: { name: "Leech Bait", stacks: true, value: 6, icon: "gobbet", sort: "meat", tint: "#5a3a34", bait: { level: 5, secs: 90 },
    text: "A gobbet of giant leech, dark and still faintly twitching. Threaded on the hook it bleeds into the water, and every fish for a furlong comes to see." },
  leech_jaws: { name: "Leech Jaws", stacks: true, value: 22, icon: "jaws", sort: "pouch", tint: "#6a4a3e", text: "The ring of a giant leech's sucker with its three little saw-edged jaws. Barber-surgeons grind them into a salve that keeps blood from clotting." },
  lurkers_eye: { name: "Lurker's Eye", stacks: true, value: 70, icon: "eye", sort: "pouch", tint: "#e8a020", text: "A bog lurker's amber eye, the size of a hen's egg, that keeps a faint glow in the dark. Alchemists say it sees through mud." },
  kraken_beak: { name: "Kraken's Beak", value: 400, icon: "claw", sort: "pouch", tint: "#544636", text: "A hooked beak like a parrot's, black, and as long as a forearm. It would go through a boat's strake. By the scratches, it has." },
  kraken_ink: { name: "Kraken Ink", stacks: true, value: 110, icon: "vial", sort: "pouch", tint: "#2a2440", text: "A flask of ink from a kraken's sac, so black that the glass seems to have a hole in it. It never dries. Alchemists want it for draughts that hold, and for draughts that loosen." },
  black_pearl: { name: "Black Pearl", stacks: true, value: 350, icon: "gem", sort: "pouch", tint: "#4a4a62", text: "A pearl as big as a hazelnut, black, with green and violet moving in it. There are no oysters in a mountain tarn. The kraken had it from somewhere." },
  mire_toad_skin: { name: "Mire Toad Skin", stacks: true, value: 18, icon: "toadskin", sort: "pouch", tint: "#6a7a3a", text: "A warty olive skin, still faintly numbing to the touch. Alchemists steep it; handle it with gloves." },
  bear_claw: { name: "Bear Claw", stacks: true, value: 25, icon: "claw", sort: "pouch", tint: "#d4c8ac", text: "A pale curved claw as long as a finger. Hunters string them on a cord." },
  scorpion_venom: { name: "Scorpion Venom", stacks: true, value: 40, icon: "sac", sort: "pouch", tint: "#c8b040", text: "A sac of yellow venom from a giant scorpion's sting. Apothecaries pay well, and handle it with tongs." },
  chitin_plate: { name: "Chitin Plate", stacks: true, value: 25, icon: "chitin", sort: "pouch", tint: "#b08a4a", text: "A sand-coloured plate of scorpion armour, light and harder than horn." },
  iron_shackle: { name: "Iron Shackle", stacks: true, value: 8, icon: "shackle", sort: "pouch", tint: "#6e6c68", text: "A broken iron cuff with a length of chain. Someone once held an ogre, for a while." },
  rune_stone: { name: "Rune Stone", stacks: true, value: 200, icon: "rune", sort: "pouch", tint: "#ffb43a", text: "A block of granite carved with a rune that still glows amber, warm to the touch. Older than any kingdom." },
  granite_block: { name: "Granite Block", stacks: true, value: 4, icon: "stone", sort: "pouch", tint: "#8a8680", text: "Good dressed stone. A mason would take it." },
  brood_mothers_eye: { name: "Brood Mother's Eye", stacks: true, value: 150, icon: "eye", sort: "pouch", tint: "#c45ae0", text: "A hard violet bead the size of a plum, still faintly glowing. Hedge-witches and scholars both pay for them." },
  // The Aldermouth sewers'.
  centipede_venom: { name: "Centipede Venom", stacks: true, value: 34, icon: "sac", sort: "pouch", tint: "#b0523a", text: "A rust-red sac from behind a giant centipede's claws. It burns a hole in cloth, so carry it in glass." },
  slime_jelly: { name: "Slime Jelly", stacks: true, value: 12, icon: "gobbet", sort: "pouch", tint: "#7aa84a", text: "A quivering green lump that never quite dries. Alchemists use it to thicken a draught. Do not leave it by your bread." },
  glowing_spores: { name: "Glowing Spores", stacks: true, value: 24, icon: "vial", sort: "pouch", tint: "#8ee8c4", text: "A pinch of blue-green dust from a spore-cap, stoppered tight. It shines by night. Breathing it is a mistake made once." },
  beetle_shell: { name: "Beetle Shell", stacks: true, value: 30, icon: "chitin", sort: "pouch", tint: "#4c647a", text: "A blue-black wing case as long as a forearm, light as horn, that will turn a knife." },
  crayfish_claw: { name: "Crayfish Claw", stacks: true, value: 18, icon: "claw", sort: "pouch", tint: "#c88474", text: "The pale claw of a cave crayfish, still able to pinch for an hour after. Boiled down, it makes a glue that holds under water." },
  rat_kings_crown: { name: "Rat King's Crown", stacks: true, value: 180, icon: "crown", sort: "amulet", tint: "#c89a38", text: "Bent brass, gnawed all round the rim. It was made for a play, by the look of it, a long time ago." },
  queens_fang: { name: "Centipede Queen's Fang", stacks: true, value: 260, icon: "tusk", sort: "pouch", tint: "#3a2028", text: "A hollow black fang as long as a hand, with a drop still hanging in it." },
  goblin_kings_crown: { name: "Goblin King's Crown", stacks: true, value: 520, icon: "crown", sort: "amulet", tint: "#ecc040", text: "Real gold, and far too good for goblins: somebody's coronet, with seven points added by somebody else." },
  goblin_ear: { name: "Goblin Ear", stacks: true, value: 5, icon: "ear", sort: "pouch", tint: "#6f7a3a", text: "The mayor pays a bounty on these." },
  wolf_pelt: { name: "Wolf Pelt", stacks: true, value: 25, icon: "pelt", sort: "hide", tint: "#7a7f84", text: "Grey fur. A tanner would want it." },
  spider_silk: { name: "Spider Silk", stacks: true, value: 30, icon: "skein", sort: "pouch", tint: "#e8e6dc", text: "A skein of giant spider's thread, strong as wire." },
};

export const TOOLS: Record<string, ItemDef> = {
  // Tools for the trades (skills taught by people; see TRADES below).
  // Held in the main hand to fish (no weapon: you fight bare-handed with it). It is drawn only
  // while fishing, as the explorer's "rod" layer.
  fishing_rod: { name: "Fishing Rod", slot: "main", tool: "rod", value: 40, icon: "rod", tint: "#9f7647", text: "Hazel, a horsehair line and a bent iron hook. Edwin's make." },
  skinning_knife: { name: "Skinning Knife", tool: "knife", value: 30, icon: "knife", tint: "#c9ccc8", text: "A short curved blade with a bone grip, for skinning and jointing." },
  // A wand of travel (`travels`): used from the bag it opens the map, and the place chosen there
  // is where it takes you. Not a weapon: it is carried, never held.
  wand_of_wayfaring: { name: "Wand of Wayfaring", value: 900, icon: "wand", tint: "#8fd6c4", travels: { charges: 2, rest: 120, recharge: 600 },
    text: "A rod of pale ash bound in green copper, worn smooth where travellers' hands have held it. Name a place to it and you are there. Twice, then it sleeps." },
};

export const WOOD_ITEMS: Record<string, ItemDef> = {
  // Wood (woodcutting).
  firewood: { name: "Firewood", stacks: true, value: 3, icon: "log", tint: "#8a6440", text: "Split logs, a day's burning. Every hearth wants them." },
  charcoal: { name: "Charcoal", stacks: true, value: 5, icon: "charcoal", sort: "log", tint: "#3a3430", text: "A sack of charcoal from the clamps in Greystone Pines. Burns hotter than wood; every smith wants it." },
  smoked_eel: { name: "Smoked Eel", stacks: true, value: 36, icon: "eel", sort: "fish", tint: "#8a5a30", text: "An eel smoked over alder by Hugh, the salter in Gullhaven. Keeps for weeks, and tastes of the smoke.", heal: 18, mends: 25 },
  sound_timber: { name: "Sound Timber", stacks: true, value: 12, icon: "timber", sort: "log", tint: "#b08a58", text: "A straight length of heartwood, fit for a beam or a cart." },
  yew_stave: { name: "Yew Stave", stacks: true, value: 40, icon: "stave", sort: "log", tint: "#c46a3a", text: "Yew split with the sapwood on the back, for a bowyer. Worth its weight." },
};
