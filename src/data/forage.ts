// The foraged goods: every root, leaf, flower, berry, sap and fungus a plant gives (and the salt,
// coal and brimstone chipped off mountain rock), with where
// it is found (HABITAT), its worth and its lore. rpg.ts merges FORAGE_ITEMS into ITEMS; which
// plant gives which is in plants.ts, and the rules of gathering in forage.ts.

import type { Habitat } from "../forage";
import type { Icon, ItemDef } from "../rpg";

/** id, name, worth in copper, icon, tint, text, and HP if it can be eaten. */
type Good = [id: string, name: string, value: number, icon: Icon, tint: string, text: string, heal?: number];

/** Every good's habitat, by item id. */
export const HABITAT: Record<string, Habitat> = {};
function at(h: Habitat, goods: Good[]): Good[] {
  for (const g of goods) HABITAT[g[0]] = h;
  return goods;
}

const GOODS: Good[] = [
  // Meadow and wayside
  ...at("wayside", [
    ["dandelion_root", "Dandelion Root", 1, "root", "#b89a6a", "A long, milky taproot. Roasted, it makes a bitter drink; boiled, it is said to clear the blood."],
    ["wishing_clock_seeds", "Wishing-Clock Seeds", 3, "flower", "#e8e4d8", "A dandelion clock taken whole before the wind could have it. Children blow them for wishes; hedge-witches keep them for the same."],
    ["waybread_leaf", "Waybread Leaf", 2, "herb", "#6f9a48", "Broad plantain, the waybread that grows wherever folk walk. Chewed and laid on a sting or a cut, it draws the hurt."],
    ["dock_leaf", "Dock Leaf", 1, "herb", "#5f8a3a", "Every child knows to rub it where the nettle stung."],
    ["yellow_dock_root", "Yellow Dock Root", 3, "root", "#d0b030", "A yellow-hearted root. It dyes wool a dull gold, and a tea of it moves the bowels."],
    ["nettle_tops", "Nettle Tops", 2, "herb", "#4f7a34", "The young tips, picked with care. Boiled, they lose their sting and make a green pottage, or a tea for the joints."],
    ["nettle_fibre", "Nettle Fibre", 3, "herb", "#8a7a5a", "Stalks retted and stripped to a coarse thread. Spun, it weaves a cloth like linen."],
    ["thistle_down", "Thistle Down", 1, "flower", "#ece6dc", "Silky down from a spent thistle head. Fine tinder, or stuffing for a pillow."],
    ["blessed_thistle_seed", "Blessed Thistle Seed", 6, "nut", "#b0905a", "Speckled seed from a sound head, gathered before the finches. Taken against fevers and to bring on a mother's milk."],
    ["cow_parsley_seed", "Cow Parsley Seed", 1, "herb", "#8a7a52", "Ribbed seeds from the hedge-lace. They taste faintly of anise."],
    ["hemlock_root", "Hemlock Root", 15, "root", "#e0d8c0", "Found among the cow parsley by one who knows the purple-blotched stem. A deadly poison. Handle it with gloves, and never eat it."],
    ["soldiers_woundwort", "Soldier's Woundwort", 3, "herb", "#7a9a58", "Feathery yarrow leaves. Packed into a wound, they stop the bleeding: every soldier's wife knows it."],
    ["yarrow_flowers", "Yarrow Flowers", 2, "flower", "#ece4d0", "Flat white heads with a sharp smell. Brewed for a cold, and cast for divining."],
    ["fairy_thimble_bells", "Fairy-Thimble Bells", 3, "flower", "#c060a0", "Foxglove flowers, speckled inside. Fit for a fairy's finger."],
    ["foxglove_leaf", "Foxglove Leaf", 5, "herb", "#5a8040", "Furred grey-green leaves. A wise woman steadies a failing heart with a pinch; a pinch more stops it."],
    ["mullein_leaf", "Mullein Leaf", 2, "herb", "#a8b088", "Soft as flannel. Lined into a boot, or smoked for a cough."],
    ["hags_taper_spike", "Hag's-Taper Spike", 6, "flower", "#e8c840", "Mullein's tall flower spike, dipped in tallow it burns as a torch. Witches were said to light their way with them."],
    ["bluebell_bulb", "Bluebell Bulb", 4, "root", "#d8d0e8", "A white bulb from under the bluebells. Its sticky juice glues feathers to arrows and binds books. Poisonous."],
    ["cushion_moss", "Cushion Moss", 2, "herb", "#6a9a48", "A soft green cushion of moss. It drinks up blood, and a wound packed with it stays clean."],
    ["dewmoss", "Dewmoss", 8, "herb", "#8ad0b0", "Moss gathered with the dew still on it, before the sun. Hedge-witches say the dew holds a little of the night."],
    ["brown_toadstool", "Brown Toadstool", 2, "mushroom", "#a07a50", "A plain brown toadstool. Some are good in a stew, and some are not, and only a fool tells you which by looking."],
    ["ghostlight_cap", "Ghostlight Cap", 25, "mushroom", "#a8e0c8", "A pale toadstool that glows green in the dark, found only by night. It still gives a faint light in the bag."],
    ["fly_agaric_cap", "Fly Agaric Cap", 6, "mushroom", "#d83a2a", "Red with white flecks, the toadstool of every tale. Crumbled in milk it kills flies; eaten, it brings wild dreams and a wilder sickness."],
    ["fiddlehead_fern", "Fiddlehead Fern", 2, "herb", "#6a9a40", "A young fern frond still curled like a fiddle's head. Good fried in butter.", 2],
    ["fern_seed", "Fern Seed", 40, "herb", "#d8e8a0", "Gathered at midnight, they say, it makes the bearer unseen. It falls only in the dark hours, and few have ever found it."],
    // Found in one biome only
    ["wild_strawberries", "Wild Strawberries", 3, "berry", "#c8282a", "Tiny, and sweeter than any garden berry. They ripen in sunny clearings, if the birds don't find them first.", 3],
    ["strawberry_leaf", "Strawberry Leaf", 1, "herb", "#4f8a3a", "A tea of it for a loose belly. Old wives say it fastens loose teeth."],
    ["ramsons", "Ramsons", 2, "herb", "#4f8f4a", "Wild garlic from under the oaks: the whole wood smells of it in spring. Good in a pottage.", 2],
    ["ramsons_bulb", "Ramsons Bulb", 4, "root", "#ece8d8", "Bear's garlic, that the bears dig for. A clove under the pillow keeps off bad dreams, they say."],
    ["chanterelles", "Chanterelles", 5, "mushroom", "#e8b830", "Golden funnels from the pine needles, smelling faintly of apricots. The pine woods' best gift to the pot.", 3],
    ["lily_of_the_valley_bells", "Lily-of-the-Valley Bells", 5, "flower", "#f4f2ea", "Little white bells from the birch woods, with a scent like a bride's. Distilled, a water for the heart and the memory. Poisonous eaten."],
    ["wild_thyme", "Wild Thyme", 2, "herb", "#9a6aa8", "Creeping thyme from the open downs, alive with bees. Burned to sweeten a room, and given for courage."],
    ["wall_pepper", "Wall-Pepper", 3, "herb", "#c8c040", "Biting stonecrop from among the stones: fleshy leaves as hot as pepper on the tongue. Bruised, it is laid on corns and warts."],
    ["harebells", "Harebells", 3, "flower", "#6a7ad0", "Witches' thimbles, from the stony ground under the mountains. Pick them and you'll hear the fair folk ring them, they say."],
    ["roseroot", "Roseroot", 8, "root", "#c8a070", "Cut, it smells of roses. Mountain folk chew it against weariness and the cold."],
    // Found in one place only
    ["sea_pinks", "Sea Pinks", 4, "flower", "#e48aa8", "Thrift, that grows on Gullhaven Downs and nowhere else on the island. Sailors' wives keep a cushion of it on the sill to bring the boats home."],
    ["saltcap", "Saltcap", 10, "mushroom", "#e4e6e2", "Found only in the Saltwood, its cap crusted white with salt off the sea wind. Dried and crumbled, it seasons a stew and keeps meat; foresters say it never rots.", 2],
    ["truelove_berry", "Truelove Berry", 12, "berry", "#2a3048", "Herb Paris's one blue-black berry, set in a cross of four leaves. It grows in Hollin Wood, and hardly anywhere else. A poison; but carried, it is a charm against witchcraft and the evil eye."],
    ["dwale_berries", "Dwale Berries", 10, "berry", "#1e1a22", "Deadly nightshade's shining black cherries, from the dark of the Eastwold: sweet, and deadly. Ladies drop the juice in their eyes to make them wide and dark."],
    ["dwale_root", "Dwale Root", 20, "root", "#6a5040", "The nightshade's root, dug in the Eastwold. Its juice puts a body into a sleep so deep the surgeon can cut. Too much, and they never wake."],
  ]),
  // Open fields and meadows, and among the corn
  ...at("field", [
    ["buttercup_petals", "Buttercup Petals", 1, "flower", "#f0d040", "Glossy yellow petals. Pretty, and a little poisonous: cattle leave them be."],
    ["crowfoot_sap", "Crowfoot Sap", 4, "sap", "#e8e070", "The burning juice of the buttercup's stem. It raises blisters on the skin; beggars used it to make sores for pity."],
    ["days_eye_daisies", "Day's-Eye Daisies", 1, "flower", "#f4f0e0", "The day's eye, that shuts at dusk. Bruised, it is laid on a black eye."],
    ["clover_blossom", "Clover Blossom", 1, "flower", "#d890a8", "Sweet red clover heads. Bees love them, and so do children sucking out the honey.", 1],
    ["four_leaf_clover", "Four-Leaf Clover", 30, "herb", "#4fa048", "One in ten thousand. Carried, they say, it lets you see the fair folk, and keeps you from their tricks."],
    ["poppy_petals", "Poppy Petals", 1, "flower", "#d83a2a", "Red as blood, and gone in a day. A syrup of them soothes a cough."],
    ["poppy_milk", "Poppy Milk", 12, "sap", "#f0ead8", "The white tears of a green poppy head, cut at evening and scraped at dawn. A drop brings sleep and kills pain. More brings more sleep than you wake from."],
    ["cornflower_petals", "Cornflower Petals", 2, "flower", "#4a6ad8", "Bluer than the sky. They give a blue ink, and a wash for tired eyes."],
    ["wild_oats", "Wild Oats", 1, "nut", "#d8c890", "A handful of wild grain. Ground and baked, two handfuls make a loaf; with something sweet, a porridge.", 1],
    ["cowslips", "Cowslips", 2, "flower", "#e8c030", "Keys of heaven: St Peter dropped them, the story goes. They make a pale sweet wine, and a tea for sleep."],
    ["cowslip_root", "Cowslip Root", 4, "root", "#b09a70", "Smells of aniseed. Boiled for a cough or a giddy head."],
    ["corncockle_petals", "Corncockle Petals", 2, "flower", "#a03a8a", "Purple flowers from among the corn. Pretty in a posy; best kept out of the bread."],
    ["corncockle_seed", "Corncockle Seed", 6, "nut", "#3a2a30", "Black gritty seeds. Milled in with the wheat they make the bread bitter and the eater sick, so millers pick them out by hand."],
    ["fat_hen", "Fat Hen", 1, "herb", "#7a9a5a", "Melde, the ploughman's spinach, that comes up in every turned field. Boiled, it fills a bowl when the garden is bare.", 2],
    ["fat_hen_seed", "Fat Hen Seed", 2, "nut", "#6a5a40", "Small dark seeds by the thousand. Ground with barley, it makes a famine bread."],
    ["pasqueflower", "Pasqueflower", 8, "flower", "#8a5ab8", "It blooms at Eastertide on the Hillcrest chalk, and nowhere else. Its petals dye Easter eggs green; a pinch of the dried flower eases a griping belly. Poisonous fresh."],
    ["field_mushrooms", "Field Mushrooms", 3, "mushroom", "#e8e4dc", "White caps that push up through the pasture overnight, pink-gilled beneath. Pick them at first light, before the slugs and the farmer's boy.", 2],
    ["moonwort", "Moonwort", 14, "herb", "#6a9a5a", "A small fern with leaves like half-moons, found only by night by those who look for it. Smiths fear it: they say it draws the nails from a horse's shoe, and opens locks."],
  ]),
  // Water's edge
  ...at("water", [
    ["water_lily_root", "Water Lily Root", 6, "root", "#d8d0b0", "A thick white rootstock pulled from the mud. Said to cool desire, which is why the monks grow it."],
    ["brandy_bottle_seedhead", "Brandy-Bottle Seedhead", 5, "nut", "#c8b050", "The yellow pond lily's flask-shaped seedhead. It smells of stale brandy."],
    ["flag_iris_root", "Flag Iris Root", 5, "root", "#b88a5a", "The yellow flag's rootstock. Boiled with iron it gives a black ink and a black dye."],
    ["kingcup_petals", "Kingcup Petals", 2, "flower", "#f0c020", "Marsh marigold, golden as a king's cup. Strewn on doorsteps on May Eve to keep out what walks."],
    ["horsetail_stems", "Horsetail Stems", 2, "herb", "#7a9a58", "Gritty, jointed stems. Pewterers scour with them, and fletchers smooth their shafts."],
    ["arrowhead_tuber", "Arrowhead Tuber", 3, "root", "#d8c8a0", "A starchy tuber from the mud. Roasted, it eats like a chestnut.", 3],
    ["bulrush_root", "Bulrush Root", 2, "root", "#c8b890", "The bulrush's starchy root. Pounded, it gives a flour for hard times.", 2],
    ["cattail_fluff", "Cattail Fluff", 1, "flower", "#c8b8a0", "Down from a burst cattail. Stuffs a mattress, or catches a spark."],
    ["rush_pith", "Rush Pith", 1, "herb", "#e8e4c8", "White pith from peeled rushes. Dipped in fat, it makes a rushlight to read by."],
    // Found in one biome only
    ["meadowsweet", "Meadowsweet", 3, "flower", "#f0e8c8", "Queen of the meadow, from the river banks. Strewn on floors to sweeten them, and steeped for aches and fevers like willow."],
    ["sundew", "Sundew", 6, "herb", "#b8402e", "A little red leaf from the bog that catches flies on its dew, and never dries in the sun. A cordial of it for coughs, and for love charms."],
    ["sea_kale", "Sea Kale", 3, "herb", "#5a9a80", "From the shingle above the tide. Blanched and boiled, the shoots eat like asparagus.", 2],
    ["samphire", "Samphire", 2, "herb", "#6aa040", "Glasswort from the tide line, salty and crisp. Pickled for winter; burned, its ash makes glass and soap.", 1],
    // The seashore: shellfish, weed and the plants above the tide
    ["mussels", "Mussels", 3, "fish", "#2e3448", "Blue-black mussels prised off the rocks at low water. Steamed open in a pot with a little ale, they are a fisher's supper.", 3],
    ["periwinkles", "Periwinkles", 2, "fish", "#5a4a3a", "Little sea snails from the barnacled rocks. Boiled and picked out with a pin, a penny a pint on the quay.", 2],
    ["clams", "Clams", 4, "fish", "#d8c8a8", "Dug from the wet sand where their breathing holes show. Sweeter than mussels, and they keep a day longer.", 3],
    ["cockles", "Cockles", 2, "fish", "#d8c09a", "Ribbed little shells raked from the wet sand. Boiled in their own water, and eaten with a pin and vinegar.", 2],
    ["whelks", "Whelks", 3, "fish", "#a08a6a", "Big spiral sea snails that lurk among the mussels. Tough as leather unless boiled long.", 2],
    ["shore_crab", "Shore Crab", 4, "fish", "#4a6a3a", "A green shore crab from under the weed on the rocks, pinching. More shell than meat, but the meat is sweet.", 3],
    ["bladderwrack", "Bladderwrack", 2, "herb", "#5a4e22", "Brown wrack from the strand line, its bladders popping underfoot. Dug into the fields for the soil; a tea of it, the wise say, for a swollen throat."],
    ["sea_beet", "Sea Beet", 2, "herb", "#3c642c", "Glossy leaves from the shingle above the tide, the wild beet that garden chard came from. Boiled, they eat like spinach.", 2],
    // Found in one place only
    ["marsh_orchid", "Marsh Orchid", 3, "flower", "#a04a90", "A spike of purple flowers from Rushmere Fen, the only place on the island it grows."],
    ["orchid_tuber", "Orchid Tuber", 12, "root", "#e8e0c8", "Two pale tubers like a pair of eggs, from Rushmere Fen. Dried and ground it makes salep, a strengthening drink; a love philtre, the fen folk say."],
    ["cloudberries", "Cloudberries", 6, "berry", "#e8902a", "Amber berries from the moss of the Pine Marsh, tart and honeyed. They keep all winter in their own juice.", 3],
    ["valerian_flowers", "Valerian Flowers", 2, "flower", "#e8c0c8", "Pale pink heads from the willow carr of the Sallows, with a sweet heavy scent."],
    ["valerian_root", "Valerian Root", 7, "root", "#a08a6a", "All-heal, from the Sallows. It stinks of old leather and drives cats wild; a tea of it brings sleep and calms the shaking."],
  ]),
  // Shrubs
  ...at("wayside", [
    ["eryngo_root", "Eryngo Root", 8, "root", "#e0d4b0", "The long root of sea holly, dug from the dunes. Candied, it is a sweetmeat sold at fairs, and said to stir love in the old.", 2],
  ]),
  ...at("hedge", [
    ["blackberries", "Blackberries", 2, "berry", "#3a2a4a", "Ripe and staining. Don't pick them after Michaelmas, when the devil has spat on them.", 3],
    ["bramble_leaf", "Bramble Leaf", 1, "herb", "#5a7a3a", "Young bramble leaves. A tea of them for a sore throat."],
    ["gorse_flowers", "Gorse Flowers", 2, "flower", "#f0c830", "Bright yellow, smelling of coconut, prickly to pick. They dye wool yellow and make a fair country wine. When gorse is out of blossom, kissing's out of fashion."],
    ["elderflowers", "Elderflowers", 2, "flower", "#f0ead0", "Creamy flat heads with a heavy scent. A cordial, a fritter, or a wash for the skin."],
    ["elderberries", "Elderberries", 2, "berry", "#3a2440", "Little black berries in drooping bunches. Cooked into a syrup against winter colds.", 2],
    ["elder_mothers_bark", "Elder-Mother's Bark", 10, "bark", "#8a7a5a", "Bark taken from an old elder with the proper asking. Cut without leave, they say, the Elder Mother follows you home."],
    ["holly_berries", "Holly Berries", 2, "berry", "#c82020", "Bright red and poisonous. Birds eat them in winter; men shouldn't."],
    ["holly_leaf", "Holly Leaf", 1, "herb", "#3a7a3a", "Glossy and spined. Hung over the door, it keeps out the spirits of winter."],
    ["winter_berry_root", "Winter-Berry Root", 18, "root", "#dce8f0", "Dug from under an old holly, white as frost and cold to the touch even in summer. Hedge-witches prize it for cooling fevers and for darker work."],
    ["juniper_berries", "Juniper Berries", 3, "berry", "#4a5a8a", "Blue-black and resinous. Burned to cleanse a sickroom, and steeped in spirits."],
    ["rose_hips", "Rose Hips", 2, "berry", "#d04a2a", "Scarlet hips from the wild rose. A syrup of them keeps off scurvy in the dark months.", 2],
    ["wild_rose_petals", "Wild Rose Petals", 2, "flower", "#f0a0b0", "Pale pink petals. Distilled, they make a rose-water for washing and for love-charms."],
    ["box_leaves", "Box Leaves", 2, "herb", "#3a6a3a", "Small, tough, bitter leaves. A wash of them for the hair, and a dangerous tea against fevers."],
    ["heather_tips", "Heather Tips", 1, "flower", "#a060a0", "Flowering heather. It flavours ale where hops won't grow, and the bees make a dark honey of it."],
    ["white_heather_sprig", "White Heather Sprig", 20, "flower", "#f4f0f0", "White heather, where the rest is purple. Lucky, they say: it grows only where no blood was ever spilt."],
    ["bilberries", "Bilberries", 2, "berry", "#3a4a8a", "Small and dusky blue. Eat them by the handful; it's said they sharpen the eyes in the dark.", 3],
    ["bilberry_leaf", "Bilberry Leaf", 2, "herb", "#5a8a40", "A tea of them for a bad belly."],
    ["spindle_berries", "Spindle Berries", 4, "berry", "#e060a0", "Shocking pink, splitting to show orange seeds. Poisonous; a dye, and a powder against lice."],
    ["sloes", "Sloes", 2, "berry", "#2e3a5a", "Blackthorn's fruit, blue-black and frosted with bloom, sour enough to dry the mouth. They want a frost on them first, or a year in a jar.", 1],
    ["bullaces", "Bullaces", 3, "berry", "#5a3060", "Little wild plums, dusky purple, from the hedge. Sharp raw; stewed with something sweet they turn to a fine dark jam.", 2],
    ["woodbine_flowers", "Woodbine Flowers", 4, "flower", "#e8d090", "Wild honeysuckle's creamy trumpets, that give their scent only at dusk, when the moths come. Children suck the honey from them."],
  ]),
  // Trees
  ...at("tree", [
    ["field_maple_sap", "Field Maple Sap", 4, "sap", "#d8b060", "Sweet sap tapped from a field maple. Boiled down, it gives a little sugar."],
    ["flame_maple_sap", "Flame Maple Sap", 35, "sap", "#e8602a", "Sap from a maple whose leaves have turned flame-red out of season, hot to the tongue and faintly glowing. Found once in a long while, by those who know how to look."],
    ["birch_bark", "Birch Bark", 1, "bark", "#e8e4d8", "Papery white bark. It burns even wet, and a sheet of it holds a letter."],
    ["birch_sap", "Birch Sap", 3, "sap", "#e0e8e0", "Clear, faintly sweet water from a tapped birch. A spring tonic."],
    ["acorns", "Acorns", 1, "nut", "#a07a3a", "Pig food, and bread for the desperate, leached of their bitterness."],
    ["oak_gall", "Oak Gall", 5, "nut", "#a88a5a", "A hard brown ball an oak grows round a wasp's egg. Crushed with iron, it makes the black ink that clerks write with."],
    ["pine_resin", "Pine Resin", 3, "sap", "#d8a040", "Sticky amber pitch. Seals a cask, waxes a bowstring, and burns bright."],
    ["pine_needles", "Pine Needles", 1, "herb", "#4a7a4a", "A handful of green needles. A tea of them for a winter cough."],
    ["ash_keys", "Ash Keys", 1, "nut", "#a0a060", "Winged seeds in hanging bunches. Pickled young, they eat like capers."],
    ["beechnuts", "Beechnuts", 1, "nut", "#8a6a40", "Little three-cornered nuts. Sweet, if you've the patience to shell them.", 1],
    ["lime_blossom", "Lime Blossom", 2, "flower", "#e0e090", "Honey-scented lime flowers. A tea of them for sleep and calm."],
    ["rowan_berries", "Rowan Berries", 2, "berry", "#e85020", "Orange-red and sour. A jelly for venison, and a charm: no witch can pass a rowan."],
    ["witchwood_twig", "Witchwood Twig", 12, "bark", "#c87a4a", "A rowan twig cut on the proper day, bound with red thread. Folk carry it against curses and the evil eye."],
    ["haws", "Haws", 1, "berry", "#b02a2a", "Hawthorn's dark red berries. Mealy, but they steady the heart.", 1],
    ["may_blossom", "May Blossom", 2, "flower", "#f4ece8", "Hawthorn flowers. Lovely on the tree, unlucky in the house."],
    ["alder_bark", "Alder Bark", 3, "bark", "#6a4a3a", "Bark that turns orange where it's cut. It dyes wool black or brown, and tans leather."],
    ["willow_bark", "Willow Bark", 3, "bark", "#8a7a5a", "Bitter inner bark from a willow. Chewed, or steeped, it eases aches and brings a fever down."],
    ["crab_apples", "Crab Apples", 2, "berry", "#c8b040", "Small, hard and sour. Verjuice for the kitchen, or a jelly.", 3],
    ["hazelnuts", "Hazelnuts", 2, "nut", "#a07040", "Cobnuts in their ragged husks. Fill a pocket for the road.", 2],
    ["yew_berries", "Yew Berries", 5, "berry", "#e04a4a", "Red and sweet, with a seed at the heart that kills. Graveyard trees, and graveyard fruit."],
    ["slippery_elm_bark", "Slippery Elm Bark", 5, "bark", "#b0906a", "Elm's inner bark, slick when wet. A poultice for boils, and a gruel for the sick."],
    ["wild_cherries", "Wild Cherries", 3, "berry", "#b0202a", "Small and red and more stone than flesh, and the birds take most of them. Sweet-sharp, and they stain.", 2],
    ["cherry_gum", "Cherry Gum", 6, "sap", "#c8803a", "Amber gum oozing from a wound in a cherry's bark. Dissolved in wine it soothes a cough; painters bind their colours with it."],
    ["wild_pears", "Wild Pears", 2, "berry", "#a8a848", "Small, hard and gritty, a far cry from an orchard pear. Stewed, or left to soften in straw, they sweeten.", 2],
    ["medlars", "Medlars", 4, "berry", "#8a5a32", "Russet fruit crowned like a little open box, hard as wood when picked. Eaten once they have bletted soft and brown, like dates.", 3],
    ["chequers", "Chequers", 4, "berry", "#7a5030", "The wild service tree's speckled brown fruit, hung up in bunches to blet. The alehouses that brew with them hang out a chequerboard.", 2],
  ]),
  // Dead wood
  ...at("deadwood", [
    ["chicken_of_the_woods", "Chicken-of-the-Woods", 6, "mushroom", "#f0a030", "Sulphur-yellow shelves on a dead oak. Cooked, it eats like a fowl.", 4],
    ["tinder_fungus", "Tinder Fungus", 8, "mushroom", "#8a7a6a", "A hoof-shaped bracket. Its felted heart, boiled and beaten, catches a spark like nothing else."],
    ["turkey_tail_bracket", "Turkey-Tail Bracket", 3, "mushroom", "#8a7a8a", "Thin banded brackets fanned like a turkey's tail. Brewed for strength after a long sickness."],
    ["wood_ear", "Wood Ear", 4, "mushroom", "#6a4a3a", "A rubbery brown fungus shaped like an ear. Good in a broth.", 2],
    ["honey_fungus", "Honey Fungus", 3, "mushroom", "#d0a050", "Honey-coloured clumps round an old stump. Edible, cooked well. It kills the tree it grows on.", 2],
    ["birch_polypore", "Birch Polypore", 6, "mushroom", "#d8c8a8", "A pale bracket from a dead birch. Barbers strop razors on it, and it dresses a cut."],
    ["fatwood", "Fatwood", 4, "bark", "#b8702a", "Resin-soaked heartwood split from a dead pine. A splinter lights from one spark and burns like a candle."],
  ]),
  // Rock and scree: what grows on the mountains' bare stone, and what is chipped out of it
  ...at("rock", [
    ["rock_moss", "Rock Moss", 2, "herb", "#5a8a34", "Deep green moss peeled off a mountain boulder like a fleece. It holds water for a week, and mountain folk bind it over a wound."],
    ["crottle", "Crottle", 3, "herb", "#8a5a30", "The dyer's lichen, scraped off grey stones with a spoon. It dyes wool a warm red-brown that smells of the hills ever after."],
    ["mountain_avens", "Mountain Avens", 3, "flower", "#f2efe2", "Eight white petals round a gold heart, off the high scree. They turn all day to face the sun."],
    ["purple_saxifrage", "Purple Saxifrage", 3, "flower", "#9a58b8", "Purple stars from the bare rock. The stone-breaker, folk call it: it flowers in the cracks while the snow is still lying."],
    ["moss_campion", "Moss Campion", 3, "flower", "#d070a8", "Little pink flowers off a cushion as tight as moss. A cushion a foot across is older than the oldest man living."],
    ["ladys_mantle_leaf", "Lady's-Mantle Leaf", 3, "herb", "#6a9a58", "A pleated leaf edged with silver, with a bead of dew kept in its lap. Alchemists prize the dew; cooks put the leaves in a spring pudding.", 1],
    // Found in one range only
    ["snow_gentian", "Snow Gentian", 24, "flower", "#3a58d0", "The bluest thing on the island, and it grows only in the heart of the Crowns. Bitter as winter. They say the cold itself went into it."],
    ["iceland_moss", "Iceland Moss", 7, "herb", "#8a7444", "A crisp brown lichen, for all its name, found only on the Greyspine. Steeped of its bitterness it boils to a jelly that eases the worst cough.", 1],
    ["mountain_pansy", "Mountain Pansy", 6, "flower", "#ecc830", "A small clear yellow face, from the Greyfells and nowhere else. Heartsease, some call it, and give it to the unlucky in love.", 1],
    // Minerals
    ["rock_salt", "Rock Salt", 5, "stone", "#efe8e4", "White salt chipped from a crag on the Greyspine, with a blush of rose in it. It keeps meat through a winter, and no ill thing will cross a line of it.", 1],
    ["coal", "Coal", 4, "stone", "#24262c", "Stone that burns, from a black seam in the Greyfells. It stinks worse than charcoal and burns half as long again. Smiths argue over it."],
    ["brimstone", "Brimstone", 18, "stone", "#e0cc38", "A yellow crust off the scorched rocks by the dragon's gate. It burns blue, and chokes whoever leans over it. A poison."],
  ]),
];

/** The icon a good is drawn with, where it is not its kind's (a bell, a bracket, a bulb): so
 *  like things look alike and different things differ. Its kind (`sort`) is what the kitchen,
 *  the gift groups and the almanac go by. */
const LOOKS: Record<string, Icon> = {
  wishing_clock_seeds: "puff", buttercup_petals: "petals", days_eye_daisies: "daisy", waybread_leaf: "leaf",
  dock_leaf: "leaf", nettle_fibre: "stems", thistle_down: "puff", blessed_thistle_seed: "seeds",
  cow_parsley_seed: "seeds", yarrow_flowers: "umbel", clover_blossom: "clover", four_leaf_clover: "clover",
  fairy_thimble_bells: "bells", foxglove_leaf: "leaf", mullein_leaf: "leaf", hags_taper_spike: "spike",
  poppy_petals: "petals", cornflower_petals: "petals", bluebell_bulb: "bulb", cushion_moss: "moss",
  dewmoss: "moss", wild_oats: "grain", fiddlehead_fern: "fern", fern_seed: "fern",
  strawberry_leaf: "leaf", ramsons_bulb: "bulb", lily_of_the_valley_bells: "bells", corncockle_petals: "petals",
  corncockle_seed: "seeds", fat_hen_seed: "seeds", harebells: "bells", sea_pinks: "daisy",
  pasqueflower: "daisy", water_lily_root: "bulb", brandy_bottle_seedhead: "seeds", kingcup_petals: "petals",
  horsetail_stems: "stems", arrowhead_tuber: "bulb", cattail_fluff: "puff", rush_pith: "stems",
  meadowsweet: "umbel", sea_kale: "leaf", mussels: "shell", periwinkles: "shell", clams: "shell", bladderwrack: "weed", sea_beet: "leaf", marsh_orchid: "spike", orchid_tuber: "bulb",
  valerian_flowers: "umbel", bramble_leaf: "leaf", elderflowers: "umbel", holly_leaf: "leaf",
  rose_hips: "apple", wild_rose_petals: "petals", box_leaves: "leaf", heather_tips: "spike",
  white_heather_sprig: "spike", bilberry_leaf: "leaf", acorns: "acorn", oak_gall: "acorn",
  pine_resin: "resin", pine_needles: "needles", ash_keys: "keys", lime_blossom: "umbel",
  witchwood_twig: "twig", haws: "apple", may_blossom: "umbel", crab_apples: "apple",
  chicken_of_the_woods: "bracket", tinder_fungus: "bracket", turkey_tail_bracket: "bracket", wood_ear: "bracket",
  honey_fungus: "bracket", birch_polypore: "bracket", fatwood: "twig",
  wild_pears: "apple", medlars: "apple", bullaces: "apple", woodbine_flowers: "bells", moonwort: "fern", cockles: "shell", whelks: "shell", shore_crab: "shell",
  rock_moss: "moss", crottle: "moss", iceland_moss: "moss", mountain_avens: "daisy", purple_saxifrage: "petals", moss_campion: "daisy",
  ladys_mantle_leaf: "leaf", snow_gentian: "bells", mountain_pansy: "petals", coal: "charcoal",
};

/** The foraged goods as items (rpg.ts merges them into ITEMS). */
export const FORAGE_ITEMS: Record<string, ItemDef> = Object.fromEntries(
  GOODS.map(([id, name, value, sort, tint, text, heal]) => [id, {
    name, value, icon: LOOKS[id] ?? sort, sort, tint, text, stacks: true, forage: true, ...(heal ? { heal, mends: 8 } : {}),
  } satisfies ItemDef]),
);
