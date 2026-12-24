// Every quest: its steps, what each asks for, and its words. How quests run is in quests.ts
// (docs/quests.md).

import type { QuestDef } from "../quests";

export const QUESTS: Record<string, QuestDef> = {
  cave: {
    title: "Spiders in the Cave",
    giver: "Aldous, mayor of Millbrook",
    steps: {
      kill: {
        text: "Four cave spiders have made a nest in the cave under the Greyfells, west of Millbrook where the lane runs out, with a bigger one among them, a hunting spider the size of a dog, and the children dare each other to go in. Kill the four cave spiders, mind the big one, then go back to Aldous in Millbrook square.",
        kill: ["cave_spider", 4],
        lairsIn: ["int_cave"],
        label: "Cave spiders slain",
      },
    },
    done: "You cleared the cave spiders out of the cave under the Greyfells, and Aldous paid you from the mayor's box and gave you the village's old sword from the mayor's chest.",
  },
  stone: {
    title: "The Boundary Stone",
    giver: "Hedda, weaver of Millbrook",
    steps: {
      bram: { text: "Hedda says Bram moved the boundary stone between their gardens a yard her way. Talk to Bram: with his pigs below the barn by day, at the Arms of an evening. He may need to like you before he owns up." },
      hedda: { text: "Bram has agreed to move the stone back. Tell Hedda: at her loom at home, or at the well around midday." },
    },
    done: "Bram moved the boundary stone back (the plough caught it), and Hedda was grateful.",
  },
  horn: {
    title: "My Father's Horn",
    giver: "Annot, in the Millbrook Arms",
    steps: {
      find: {
        text: "Annot's brother Tom camped in the cave under the Greyfells, west of Millbrook, and left their dead father's silver-rimmed drinking horn there when the spiders ran him off. Find it before Maud notices it is gone, and bring it to Annot.",
        bring: ["silver_rimmed_horn", 1],
        label: "Horn found",
        where: ["int_cave/cave_camp"],
      },
    },
    done: "You brought back Wat's horn, and Maud never knew it had gone. Annot pours you a little more than you pay for.",
  },
  flock: {
    title: "A Wolf at the Flock",
    giver: "Aldous, mayor of Millbrook",
    steps: {
      kill: {
        text: "A lone wolf has been at the sheep on the meadow south-west of Millbrook, taking a lamb at dusk and slinking off into the trees. Kill it, then tell Aldous: in Millbrook square by day, at the Arms of an evening.",
        kill: ["wolf", 1],
        label: "Wolf slain",
        lairsIn: ["vale_03"],
      },
    },
    done: "You killed the lone wolf that was taking Millbrook's lambs, and Aldous paid you from the mayor's box.",
  },
  rats: {
    title: "Rats at the Midden",
    giver: "Bram, farmer of Millbrook",
    steps: {
      kill: {
        text: "Rats as big as cats are getting into Bram's feed. They come out only after dark, in two lots: some at the midden north-east of Millbrook's horse paddock, some in the grass south-east of it. Kill three of them, then tell Bram: with his pigs below the barn by day, at the Arms of an evening. Mind their bites: rats carry filth fever.",
        kill: ["giant_rat", 3],
        lairsIn: ["vale_03"],
        label: "Rats slain",
      },
    },
    done: "You killed the rats by the paddock, and Bram paid you, with a side of bacon.",
  },
  nettles: {
    title: "Nettles for the Pot",
    giver: "Maud, alewife of the Millbrook Arms",
    steps: {
      bring: {
        text: "Maud wants young nettle tops for her pottage. Nettles grow about the houses of Millbrook and along the brook: pick four nettle tops (click the plants) and bring them to her in the Arms.",
        bring: ["nettle_tops", 4],
        where: ["vale_03/square"],
        label: "Nettle tops",
      },
    },
    done: "You brought Maud her nettle tops, and she fed you a bowl of the pottage and a cup of her best.",
  },
  wolves: {
    title: "The Torn-Eared Grey",
    giver: "Wystan, by the hearth in the Millbrook Arms (from one in the afternoon)",
    steps: {
      kill: {
        text: "Old Wystan wants the pack that runs in Greystone Pines, east over the Ash River, thinned: three wolves, the torn-eared grey among them, or near enough. Then come back and tell him over an ale.",
        kill: ["wolf", 3],
        label: "Wolves slain",
        lairsIn: ["vale_02"],
      },
    },
    done: "You thinned the wolves in the Pines, and Wystan gave you his old kettle hat from the wars.",
  },
  parcel: {
    title: "The Pedlar's Parcel",
    giver: "Gilbert, a pedlar lodging at the Millbrook Arms",
    steps: {
      osric: { text: "Gilbert the pedlar gave you a parcel for Osric the smith, at his forge above the barn in Millbrook (or at the Arms of an evening). Osric will pay for it on delivery." },
      gilbert: { text: "Osric paid for the parcel. Tell Gilbert it is delivered: his pack is out in Millbrook square by day, and he is in the Arms morning and evening." },
    },
    done: "You carried Gilbert's parcel to Osric, and Gilbert sells to you at a friend's price now.",
  },
  // ---- The country between -------------------------------------------------------------
  cloudberries: {
    title: "Cloudberries from the Marsh",
    giver: "Leofrun, the charcoal burner's wife in Greystone Pines",
    steps: {
      bring: {
        text: "Leofrun wants cloudberries for a tart, for Cynric's name-day. They grow on the hummocks of Pine Marsh, south-west of Greystone Pines, and hardly anywhere else; it takes a little knowledge of plants to find the ripe ones. Pick six and bring them to her: at the charcoal clamps in Greystone Pines by day, in Millbrook about midday.",
        bring: ["cloudberries", 6],
        where: ["pine_marsh"],
        label: "Cloudberries",
      },
    },
    done: "You brought Leofrun cloudberries from Pine Marsh, and Cynric had a tart on his name-day for the first time in years.",
  },
  mountain_pansies: {
    title: "Pansies from the Fells",
    giver: "Mildrith, the herb-gatherer under the Greyfells",
    steps: {
      bring: {
        text: "Mildrith's knees won't take her up for mountain pansies any more, and she candies them every spring. The little yellow flowers grow only on the Greyfells: on the stony ground west of her hut along the foot of the fells, where hobgoblins walk, and among the rocks above. It takes a little knowledge of plants to find them. Pick five and bring them to her, at her hut under the Greyfells, north-west of Millbrook.",
        bring: ["mountain_pansy", 5],
        where: ["greyfells"],
        label: "Mountain pansies",
      },
    },
    done: "You brought Mildrith her pansies, and she showed you how to candy them, and gave you the brew that took her up the fells for fifty years.",
  },
  saltcaps: {
    title: "Saltcaps for Wynflaed",
    giver: "Wynflaed, the swineherd's mother in the Saltwood",
    steps: {
      bring: {
        text: "Old Wynflaed's legs won't take her deep into the Saltwood any more, and she wants saltcaps for the winter crock. The salty little mushrooms grow nowhere but the Saltwood, thickest in its eastern part toward Gullhaven Downs; a forager needs a practised eye to tell them from the rest. Pick four and bring them to her at the swineherd's hut.",
        bring: ["saltcap", 4],
        where: ["saltwood_east", "saltwood"],
        label: "Saltcaps",
      },
    },
    done: "You brought Wynflaed saltcaps for her crock, and she sent you off with a side of Huna's pork and a bit of her own lore.",
  },
  truelove: {
    title: "A Truelove for Merewyn",
    giver: "Dudda, the wool-carter",
    steps: {
      bring: {
        text: "Dudda the wool-carter means to ask Merewyn, the dairywoman of Hillcrest, to wed him, and wants a truelove to give her: the single black berry of Herb Paris, that grows in Hollin Wood, under the pines on the side by the North Road, and almost nowhere else. Only a seasoned forager will find one ripe. Bring him one: he is in Hillcrest, on the Hill Road, at the Holly Bush or in Ashford, by the day of his round.",
        bring: ["truelove_berry", 1],
        where: ["hollin_wood"],
        label: "Truelove berry",
      },
    },
    done: "You found Dudda a truelove berry in Hollin Wood, and Merewyn said yes before he had finished asking.",
  },
  dewmoss: {
    title: "Dew for the Well",
    giver: "Wenlock, the palmer",
    steps: {
      bring: {
        text: "Wenlock the palmer wants dewmoss to lay at Saint Brannoc's well on Gull Point: the moss that grows on the moss cushions under the trees and can be gathered only in the early morning, from before dawn until about eight, by a forager who knows it. Bring him four: he walks between Millbrook, Ashford, Gullhaven and the well on Gull Point.",
        bring: ["dewmoss", 4],
        label: "Dewmoss",
      },
    },
    done: "You brought Wenlock dewmoss for Saint Brannoc's well, and he gave you a pilgrim's recipe he has carried for twenty years.",
  },
  // ---- Ashford ------------------------------------------------------------------------------
  toll_brigands: {
    title: "Brigands on the Old Road",
    giver: "Wulfstan, toll-keeper at the Ashford bridge",
    steps: {
      kill: {
        text: "Brigands camp off the Old Road in Greystone Pines, west of Ashford, and rob the carts before they ever reach Wulfstan's bridge. Kill three of them, then tell Wulfstan: at the bridge by day, at the Ford House of an evening.",
        kill: ["brigand", 3],
        lairsIn: ["vale_02"],
        label: "Brigands slain",
      },
    },
    done: "You broke the brigands on the Old Road, and Wulfstan let you over his bridge toll-free for good.",
  },
  fold_wolves: {
    title: "Wolves at the Fold",
    giver: "Cola, shepherd of Ashford",
    steps: {
      kill: {
        text: "Wolves come down off Rushmere Fen into the Wend valley, north-west of Ashford, and Cola has lost three ewes this month. Kill three wolves, then tell Cola: with his flock on the downs east of the town by day, at the Ford House of an evening.",
        kill: ["wolf", 3],
        lairsIn: ["wend_valley"],
        label: "Wolves slain",
      },
    },
    done: "You killed the wolves after Cola's flock, and he gave you a fleece and his thanks.",
  },
  wisp_light: {
    title: "Lights for an Apothecary",
    giver: "Elfric, apothecary of Ashford",
    steps: {
      bring: {
        text: "Elfric wants wisp-light for his cordials: the cold motes the will-o'-the-wisps leave when they are put out, over the Sallows south of Ashford or Pine Marsh by night. Bring him two.",
        bring: ["wisp_light", 2],
        lair: "wisp",
        label: "Wisp-light",
      },
    },
    done: "You brought Elfric his wisp-light, and he paid you in potions and taught you something of his craft.",
  },
  sallows_toads: {
    title: "Toads in the Sallows",
    giver: "Gytha, fishwife of Ashford",
    steps: {
      kill: {
        text: "Mire toads have come up out of the Sallows, the marsh south of Wend Lake, and they are eating Gytha's man Alnoth out of his eel-grounds. Kill three, then tell Gytha at her counter on the lake road.",
        kill: ["mire_toad", 3],
        lairsIn: ["sallows"],
        label: "Toads slain",
      },
    },
    done: "You killed the toads in the Sallows, and Gytha sells to you at a friend's price now.",
  },
  hildas_letter: {
    title: "A Letter for Hedda",
    giver: "Hilda, spinner of Ashford",
    steps: {
      hedda: { text: "Hilda gave you a letter for her sister Hedda, the weaver in Millbrook: at her loom at home, or at the well about midday. Take it to her." },
      hilda: { text: "Hedda has her sister's letter, and sent word back. Tell Hilda: at her wheel in her cottage on Ford Lane, Ashford." },
    },
    done: "You carried letters between Hilda in Ashford and her sister Hedda in Millbrook, the first in three years.",
  },
  wend_spring: {
    title: "The Pack at the Wend Spring",
    giver: "Ealdred, mayor of Ashford",
    steps: {
      kill: {
        text: "A great pack lairs at the Wend spring, up in the Greyfells north-west of Ashford where the Pass climbs toward the Greyspine, led by a wolf bigger than any Ealdred has seen. It is hard country. Kill the pack's leader, then tell Ealdred: at the moot hall by day, at the Ford House of an evening.",
        kill: ["wolf_chief", 1],
        lairsIn: ["greyfells_east"],
        label: "Pack leader slain",
      },
    },
    done: "You killed the leader of the pack at the Wend spring, and the Pass is a little safer. Ealdred paid you from the town's chest.",
  },
  sallows_valerian: {
    title: "A Night's Sleep",
    giver: "Ordric, thatcher of Ashford",
    steps: {
      bring: {
        text: "Ordric the thatcher hasn't slept a whole night since the winter, for the ache in his hands. Ebba told him valerian root, and valerian grows in the Sallows, the marsh south of Wend Lake, and hardly anywhere else; digging it takes some knowledge of plants. Bring him three roots: at the reed beds on the shore of Wend Lake of a morning, on a roof in Ashford of an afternoon, at the Ford House of an evening.",
        bring: ["valerian_root", 3],
        where: ["sallows"],
        label: "Valerian root",
      },
    },
    done: "You brought Ordric valerian root from the Sallows, and he slept the night through for the first time since the winter.",
  },
  woodbine: {
    title: "Woodbine at Dusk",
    giver: "Sabine, the mason's wife in Ashford",
    steps: {
      bring: {
        text: "Sabine misses the woodbine that grew round her mother's door in Hillcrest. Woodbine climbs the hedges and wood edges all over the island, but its flowers open only at dusk and close again after midnight: they can be picked only then. Bring her five, at Brand the mason's house in Ashford, at the market of a morning, or at the well of an afternoon.",
        bring: ["woodbine_flowers", 5],
        label: "Woodbine flowers",
      },
    },
    done: "You brought Sabine woodbine flowers, and she showed you how her mother made them into a cordial.",
  },
  elderberries: {
    title: "Elderberries for the Winter",
    giver: "Wynn, the thatcher's wife in Ashford",
    steps: {
      bring: {
        text: "Wynn makes elderberry rob against the winter colds, and the one elder in Ashford has been picked bare by the children. There are a few more along the Wend River above the town, and in Pine Marsh and Aldermouth Fields; the berries take a little knowledge of plants. Bring her six, at the thatcher's house, or at the market of a morning.",
        bring: ["elderberries", 6],
        where: ["ashford", "wend_valley"],
        label: "Elderberries for the Winter",
      },
    },
    done: "You brought Wynn elderberries, and she taught you her elderberry rob.",
  },
  // ---- Gullhaven ----------------------------------------------------------------------------
  coast_goblins: {
    title: "Goblins on the Coast",
    giver: "Bryce, harbourmaster of Gullhaven",
    steps: {
      kill: {
        text: "Goblins out of the Saltwood have been raiding the fish-racks and the boats drawn up on the shingle along the coast west of Gullhaven. Kill three of them, then tell Bryce: on the docks by day, at the Gull of an evening.",
        kill: ["goblin", 3],
        lairsIn: ["saltwood_coast"],
        label: "Goblins slain",
      },
    },
    done: "You drove the goblins off the Saltwood coast, and Bryce paid you the harbour's bounty.",
  },
  sea_pinks: {
    title: "Thrift for the Sill",
    giver: "Thora, a fisherman's wife of Gullhaven",
    steps: {
      bring: {
        text: "Ulf is taking the boat out to the deep water off Gull Point, and Thora wants sea pinks for the sill, to bring him home: the old charm. Thrift grows on Gullhaven Downs, the salt downs north-east of the village, and nowhere else. Pick four and bring them to her, at her door just east of Gullhaven square.",
        bring: ["sea_pinks", 4],
        where: ["gullhaven_downs_south"],
        label: "Sea pinks",
      },
    },
    done: "You brought Thora sea pinks for her sill, and Ulf came home from the deep water with a full boat.",
  },
  saltwood_webs: {
    title: "Webs in the Saltwood",
    giver: "Ulf, fisherman of Gullhaven",
    steps: {
      kill: {
        text: "Ulf's boy Ketil followed a stray dog into the Saltwood, north-west of the village, and came out white and shaking: giant spiders, nesting deep in the wood where the pines are thickest. Kill three, then tell Ulf: on the docks by day, at the Gull of an evening.",
        kill: ["spider", 3],
        lairsIn: ["saltwood", "saltwood_east", "saltwood_south"],
        label: "Spiders slain",
      },
    },
    done: "You cleared the spiders' nest in the Saltwood, and Ulf gave you the best of his catch and his thanks.",
  },
  downs_wolves: {
    title: "The Pair on the Downs",
    giver: "Wilfred, shepherd of Gullhaven",
    steps: {
      kill: {
        text: "A pair of wolves has been at Wilfred's flock on Gullhaven Downs, between the village and Gull Point. Kill them both, then tell Wilfred: with his sheep on the downs above the village by day, at the Gull of an evening.",
        kill: ["wolf", 2],
        lairsIn: ["gullhaven_downs_south"],
        label: "Wolves slain",
      },
    },
    done: "You killed the pair of wolves on the downs, and Wilfred's daughter Rose gave you a cushion of sea pinks for luck.",
  },
  keel_timber: {
    title: "Timber for a Keel",
    giver: "Osmund, shipwright of Gullhaven",
    steps: {
      bring: {
        text: "Osmund has a new boat on the stocks for Ulf and no sound timber left for her keel. Bring him four lengths of sound timber (a woodcutter's), at his boatyard by the harbour.",
        bring: ["sound_timber", 4],
        label: "Sound timber",
      },
    },
    done: "You brought Osmund timber for Ulf's new keel, and he made you a fine fishing rod in thanks.",
  },
  moonwort_key: {
    title: "The Key That Wasn't",
    giver: "Lettice, the chandler's wife in Gullhaven",
    steps: {
      bring: {
        text: "Lettice has lost the key to her mother's sea-chest, and the lock was made in Aldermouth and won't be forced. The old wives say moonwort opens locks: a small fern that grows on Gullhaven Downs, north-east of the village, found only by night, between ten and four, by a forager who knows what to look for. Bring her two: at the chandlery, in Gullhaven square of a morning, or on the harbour of an afternoon.",
        bring: ["moonwort", 2],
        where: ["gullhaven_downs_east", "gullhaven_downs_south"],
        label: "Moonwort",
      },
    },
    done: "You brought Lettice moonwort, and her mother's chest opened, or Godfrey found the key under the counter: one or the other. She gave you an old brewer's recipe from inside it.",
  },
  // ---- Hillcrest ----------------------------------------------------------------------------
  hill_road_brigands: {
    title: "Brigands on the Hill Road",
    giver: "Rowena, who keeps the store in Hillcrest",
    steps: {
      kill: {
        text: "A brigand camp south of Hillcrest, where the Hill Road runs between Rushmere Fen and the Eastwold, robs the carts bringing Rowena's stock up from Ashford. Kill four of them, then tell Rowena at her counter on the High Street.",
        kill: ["brigand", 4],
        lairsIn: ["rushmere_fen_east"],
        label: "Brigands slain",
      },
    },
    done: "You broke the brigand camp on the Hill Road, and Rowena's carts come through whole.",
  },
  hollin_wolves: {
    title: "Wolves of Hollin Wood",
    giver: "Wybert, forester of Hillcrest",
    steps: {
      kill: {
        text: "A pack runs in Hollin Wood, south-west of Hillcrest along the North Road, and has taken to following travellers. Kill three of them, then tell Wybert: in his cottage on the south road, or at the Shepherd's Rest of an evening.",
        kill: ["wolf", 3],
        lairsIn: ["hollin_wood"],
        label: "Wolves slain",
      },
    },
    done: "You thinned the wolves of Hollin Wood, and Wybert gave you his spare hunting bow.",
  },
  bow_yew: {
    title: "Yew for the Bows",
    giver: "Ailward, bowyer of Hillcrest",
    steps: {
      bring: {
        text: "Ailward has orders for bows from Ashford and no good yew left: staves split from a yew with the sapwood on the back. Bring him three yew staves (a woodcutter's, from a yew tree), at his shop on Back Lane.",
        bring: ["yew_stave", 3],
        label: "Yew staves",
      },
    },
    done: "You brought Ailward yew, and he made you a bow from the best of it.",
  },
  downs_hobgoblins: {
    title: "Hobgoblins on the Downs",
    giver: "Leofwine, shepherd of Hillcrest",
    steps: {
      kill: {
        text: "Hobgoblins have come onto Hillcrest Downs, north of the town, and they kill sheep for sport. It is hard country, far out on the downs, and they wear mail. Kill three of them, then tell Leofwine: with his flock east of the town by day, at the Shepherd's Rest of an evening.",
        kill: ["hobgoblin", 3],
        lairsIn: ["hillcrest_downs_west"],
        label: "Hobgoblins slain",
      },
    },
    done: "You killed the hobgoblins raiding Hillcrest Downs, and Hillcrest's shepherds drank your health for a week.",
  },
  brood_mothers_eye: {
    title: "The Brood Mother's Eye",
    giver: "Gisela, apothecary of Hillcrest",
    steps: {
      bring: {
        text: "Gisela wants a brood mother's eye for her father Oswin's failing sight: the old cure, if it works at all. A brood mother keeps a den of giant spiders deep in the Eastwold, east of the Hill Road. It is hard country. Bring her one eye, at her shop on the High Street.",
        bring: ["brood_mothers_eye", 1],
        label: "Brood mother's eye",
        lair: "brood_mother",
      },
    },
    done: "You brought Gisela a brood mother's eye, and old Oswin can read his recipes again, or says he can.",
  },
  crown_bandits: {
    title: "The Crown Bandits",
    giver: "Captain Edric of the Hillcrest watch",
    steps: {
      kill: {
        text: "The Crown bandits keep a toll gate on the North Road under the Crowns, west of Hillcrest past Crownwood. Their crossbowmen have killed two of Edric's watch. It is the hardest country on the island. Kill three of their crossbowmen, then report to Edric at the watchtower on the crest.",
        kill: ["brigand_crossbow", 3],
        lairsIn: ["greyspine_north"],
        label: "Crossbowmen slain",
      },
    },
    done: "You broke the Crown bandits' crossbowmen at their toll gate under the Crowns, and Edric gave you the watch's thanks and a steel helm.",
  },
  pasqueflowers: {
    title: "Pasqueflowers for the Bees",
    giver: "Elgiva, beekeeper of Hillcrest",
    steps: {
      bring: {
        text: "Elgiva wants pasqueflowers to set by her hives: the bees' first good flower of the year, she says, and they sulk without it. Pasqueflowers grow on Hillcrest Downs, about the town, and nowhere else on the island; there are more out north-west toward the Crowns, but that is dangerous country. It takes some knowledge of plants to find them. Bring her five: at her hives on Back Lane by day, at her hearth of an evening.",
        bring: ["pasqueflower", 5],
        where: ["hillcrest"],
        label: "Pasqueflowers",
      },
    },
    done: "You brought Elgiva pasqueflowers for her hives, and she told you something her bees taught her.",
  },
  winter_root: {
    title: "Winter-Berry Root",
    giver: "Tilda, the oldest woman in Hillcrest",
    steps: {
      bring: {
        text: "Old Tilda's chest is bad every winter, and her mother's cure was winter-berry root: the white root of an old holly, that only a very skilled forager can dig without killing the tree. Holly grows in Hollin Wood, along the North Road south-west of Hillcrest, and here and there in Pine Marsh and Rushmere Fen. Bring her two, at her door on the square, or by her hearth.",
        bring: ["winter_berry_root", 2],
        where: ["hollin_wood"],
        label: "Winter-Berry Root",
      },
    },
    done: "You dug Tilda winter-berry root, and she says she'll see an eighty-fourth winter now, out of spite.",
  },
  flame_sap: {
    title: "A Quench of Fire",
    giver: "Jory, the armourer's apprentice in Hillcrest",
    steps: {
      bring: {
        text: "Jory has heard that a smith who quenches in flame-maple sap makes an edge that never dulls, and he means to surprise Tancred. Flame-maple sap is the red sap that rises in a field maple once in a long while, and only a master forager ever draws it; field maples grow all over the island, in Pine Marsh, the Sallows and the Eastwold among other places. Bring him one, at Tancred's shop on the High Street, or on the crest of an evening.",
        bring: ["flame_maple_sap", 1],
        label: "A Quench of Fire",
      },
    },
    done: "You brought Jory flame-maple sap. Tancred says it's nonsense, and kept the blade.",
  },
  elder_bark: {
    title: "The Elder-Mother's Leave",
    giver: "Gunhild, the shepherd's wife in Hillcrest",
    steps: {
      bring: {
        text: "Gunhild wants a strip of elder-mother's bark to hang in the lambing fold: an old elder's bark, taken only with the Elder-Mother's leave, which only a forager who knows the old ways can do. Elders are few: a clump on Hillcrest Downs, north-east of the town, where wolves run, and others in Pine Marsh, along the Wend River above Ashford, in Aldermouth Fields and one in Ashford. Bring her one, at the shepherd's house, or at the well of a morning.",
        bring: ["elder_mothers_bark", 1],
        where: ["hillcrest_downs_north", "pine_marsh", "wend_valley"],
        label: "The Elder-Mother's Leave",
      },
    },
    done: "You brought Gunhild elder-mother's bark for the lambing fold, and not a lamb was lost that spring.",
  },
  elderflowers: {
    title: "Elderflowers for Fritters",
    giver: "Joan, the baker's wife in Hillcrest",
    steps: {
      bring: {
        text: "Joan wants elderflowers for fritters, and won't go up for them herself. Elders are few and scattered: a clump on Hillcrest Downs, north-east of the town, where wolves run, and others in Pine Marsh, along the Wend River above Ashford, in Aldermouth Fields and one in Ashford. Bring her six heads, at the bakery on the High Street, or at the market about mid-morning.",
        bring: ["elderflowers", 6],
        where: ["hillcrest_downs_north", "pine_marsh", "wend_valley"],
        label: "Elderflowers for Fritters",
      },
    },
    done: "You brought Joan elderflowers, and she taught you her fritters, singing.",
  },
  mock_fowl: {
    title: "Fowl That Grew on a Tree",
    giver: "Avice, the butcher's wife in Hillcrest",
    steps: {
      bring: {
        text: "On fasting days Avice can sell no meat, but the old folk ate chicken-of-the-woods: the yellow shelves that grow on dead and fallen oaks. There are one or two dead oaks in Hollin Wood, more along the Wend River and by Grey Lake; it takes a forager to know the shelf. Bring her three, at the butcher's, or at the well of a morning.",
        bring: ["chicken_of_the_woods", 3],
        where: ["hollin_wood", "wend_valley"],
        label: "Fowl That Grew on a Tree",
      },
    },
    done: "You brought Avice chicken-of-the-woods, and she showed you how to make mock fowl.",
  },
  four_leaf: {
    title: "Nell's Luck",
    giver: "Nell, the drover's girl in Hillcrest",
    steps: {
      bring: {
        text: "Nell wants a four-leaf clover, to win. Clover grows thick on the downs about Hillcrest and Gullhaven, but a four-leaf one turns up once in a great many pickings, and only to a very skilled forager. Bring her one, at the square where she plays.",
        bring: ["four_leaf_clover", 1],
        where: ["hillcrest"],
        label: "Nell's Luck",
      },
    },
    done: "You found Nell a four-leaf clover. She is unbeatable now, and unbearable.",
  },
  poppy_milk: {
    title: "Milk of the Poppy",
    giver: "Lambert, watchman of Hillcrest",
    steps: {
      bring: {
        text: "Lambert's old arrow wound aches through the night watch, and Gisela says milk of the poppy, a little. The milk is drawn from the poppies of the meadows only from late afternoon to early morning, and only by a skilled forager. Bring him two, at the north gate of an evening, or the watchtower by day.",
        bring: ["poppy_milk", 2],
        label: "Milk of the Poppy",
      },
    },
    done: "You brought Lambert poppy milk, and the night watch is a little longer and a little less painful.",
  },
  // ---- Aldermouth ---------------------------------------------------------------------------
  open_pass: {
    title: "Open the Pass",
    giver: "Aethelstan, mayor of Aldermouth",
    steps: {
      troll: {
        text: "The Pass over the Greyspine has been shut a year: a troll holds the bridge where the way up to the clearing at the top of the Pass crosses the Alder River, south of the North Road, east of Aldermouth, and goblins of the warren keep watch on both banks. Kill it (it fears fire, the tales say), then report to Aethelstan: at his house on Quay Street by day, the Anchor of an evening.",
        kill: ["troll", 1],
        lairsIn: ["greyspine_north"],
        label: "Troll slain",
      },
      warren: {
        text: "The troll is dead. Now the goblin warren that waylays the Pass, where the way up from the clearing at the top of the Pass meets the North Road: kill its chief, and the band will scatter. Then tell Aethelstan.",
        kill: ["goblin_chief", 1],
        lairsIn: ["greyspine_north"],
        label: "Goblin chief slain",
      },
    },
    done: "You killed the troll on the Alder bridge and the chief of the Pass's goblin warren, and the Pass is open again: the carts of Aldermouth go over to Ashford.",
  },
  crowns_wyvern: {
    title: "Wings over the Crowns",
    giver: "Sergeant Wymar of the Aldermouth harbour watch",
    steps: {
      kill: {
        text: "A wyvern nests on the crags under the Crowns, east of the Aldermouth fields, and takes cattle from the farms. It fights on the ground, and when hurt it flies, and stings. Kill it, then report to Wymar at the harbour watchtower.",
        kill: ["wyvern", 1],
        lairsIn: ["crowns_east"],
        label: "Wyvern slain",
      },
    },
    done: "You killed the wyvern of the Crowns, and the Aldermouth farms keep their cattle.",
  },
  stone_guardian: {
    title: "The Stone Guardian",
    giver: "Master Bartholomew, armourer of Aldermouth",
    steps: {
      kill: {
        text: "A stone golem stands guard on the Crowns, as it has since before Aldermouth was built, and kills whoever comes near. Bartholomew wants to know what it guards, and swears it can be broken: steel only chips it; crushing blows tell. Break it, then tell him at his shop on the High Street.",
        kill: ["stone_golem", 1],
        lairsIn: ["crowns"],
        label: "Golem broken",
      },
    },
    done: "You broke the stone guardian of the Crowns, and Bartholomew made you a piece of his best plate.",
  },
  north_ogre: {
    title: "The Ogre of the North Coast",
    giver: "Sweyn, fisherman of Aldermouth",
    steps: {
      kill: {
        text: "An ogre lairs on the lonely north coast, east of Aldermouth past the Crowns, north of Crownwood, and smashes the boats the fishermen draw up there. A great wolf pack runs there too. Kill the ogre, then tell Sweyn at Bertrade's, by the harbour.",
        kill: ["ogre", 1],
        lairsIn: ["north_coast"],
        label: "Ogre slain",
      },
    },
    done: "You killed the ogre of the north coast, and Aldermouth's boats fish there again.",
  },
  crowns_gap: {
    title: "The Gap in the Crowns",
    giver: "Sweyn, fisherman of Aldermouth",
    steps: {
      find: {
        text: "From his boat Sweyn has seen a gorge that no one on land knows of, the gap in the Crowns: it opens on the shore where the Crowns meet the sea, at their north-west end, along the beach east from the Aldermouth fields. Black Orm's wreckers went up it fifty years ago with all they took off his father's boat, the Gannet, and must have had a hold in there somewhere, a cave with its mouth out of sight. Find it, and bring back the Gannet's bell if it is still there. Sweyn is on the docks by day and at the inn in Aldermouth of an evening. Go well armed: there are fires up there again at night.",
        bring: ["gannets_bell", 1],
        where: ["crowns/gorge_mouth"],
        label: "The Gannet's bell",
      },
    },
    done: "You found Orm's Hold, hidden in the heart of the Crowns, and brought Sweyn the bell of his father's boat.",
  },
  pattern_book: {
    title: "The Master's Pattern Book",
    giver: "Master Bartholomew, armourer of Aldermouth",
    steps: {
      find: {
        text: "Fifty years ago Black Orm's outlaws robbed the earl's waggon on the North Road, and the pattern book of Bartholomew's own master was on it. They kept what they took in Orm's Hold, a cave in the heart of the Crowns, reached by the gap in the Crowns, on the shore at their north-west end. The best of it will be in Orm's strongbox, at the very back of the lower level, down the stair. It is a hard place: ogres, a troll, and stone men like the one on the slopes. Bring the book to Bartholomew at his shop on the High Street in Aldermouth.",
        bring: ["pattern_book", 1],
        where: ["int_crowns_cave_2/hold_strongbox"],
        label: "The pattern book",
      },
    },
    done: "You brought Bartholomew his master's pattern book out of Black Orm's strongbox, and he made you the helm on its first page.",
  },
  fells_goblins: {
    title: "The Iron Diggings",
    giver: "Osric, the smith of Millbrook",
    steps: {
      kill: {
        text: "Osric's bog iron comes from the diggings under the Greyfells, and a goblin band has run the diggers off. They come down out of the west of the mountains, by the sea crags of the Greyfells, south of where the Grey River meets the sea, and must have a hole up there with its mouth out of sight: look behind things. Kill ten of the band, then tell Osric: at his forge in Millbrook by day, at the Arms of an evening. There are hobgoblins with them, and bears and wolves on the way.",
        kill: ["goblin", 10],
        lairsIn: ["int_greyfells_west"],
        label: "Goblins slain",
      },
    },
    done: "You cleared the goblins out of the Sea Burrows, in the west of the Greyfells, and Osric has his iron again.",
  },
  herbal: {
    title: "Fifty Years of Flowers",
    giver: "Mildrith, the herb-gatherer under the Greyfells",
    steps: {
      find: {
        text: "Mildrith ran from the ettins once and left her basket on the scree, with her herbal in it: fifty years of what grows where. Goblins had the basket before she dared go back. They live in a hole in the west of the mountains, near the sea crags of the Greyfells, south of where the Grey River meets the sea, its mouth hidden behind a mountain. Find the herbal in there, and bring it to her at her hut on the grass under the Greyfells, above Millbrook.",
        bring: ["mildriths_herbal", 1],
        where: ["int_greyfells_west/burrows_basket_chest"],
        label: "Mildrith's herbal",
      },
    },
    done: "You brought Mildrith her herbal out of the Sea Burrows, a little chewed, and she copied you a page of it.",
  },
  alder_wolves: {
    title: "The Den above the Alder",
    giver: "Ailith, huntress of Millbrook",
    steps: {
      kill: {
        text: "A wolf pack has learned to follow the carts through the mountains, and Ailith has tracked it home: to a cave in the Greyspine, on the south bank of the Alder River, a little way north-west of Cold Tarn, where the river leaves the tarn. Keep to the south bank and look for the wolves' valley above the Alder, a pocket in the rocks. Kill five of the pack, then tell Ailith: hunting in Ashford Vale of a morning, at her racks in Millbrook after. The wolves den by the mouth; she never went further in, and thinks something else has.",
        kill: ["wolf", 5],
        lairsIn: ["int_greyspine_cave"],
        label: "Wolves of the den slain",
      },
    },
    done: "You thinned the pack in the Wolves' Cave above the Alder, and Ailith gave you the ring her mother hunted in.",
  },
  mine_ledger: {
    title: "The Last Shift",
    giver: "Wace, lamplighter of Aldermouth",
    steps: {
      find: {
        text: "Wace's father was captain of the old mine in the Greyspine, north of the Alder River, and shut it the day his men broke through into something at the bottom. The old earl's reeve gave out that he had run, and left six men below. His last ledger would say who came up. Go down the North Road from Aldermouth and take the path that turns off south toward the Pass; before the bridge, turn east along the river's north bank to the head of the old mine above the Alder. It is four levels down by ladder, each worse than the last, and the ledger is at the far end of the lowest: take something heavy, for what they woke was stone. Bring it to Wace, on the High Street in Aldermouth at dusk or about the market until late.",
        bring: ["mine_ledger", 1],
        where: ["int_old_mine_4/mine_ledger_chest"],
        label: "The mine's last ledger",
      },
    },
    done: "You brought up the old mine's last ledger. Forty went down and forty came up, and Wace's father was the last of them.",
  },
  old_ettin: {
    title: "The Twelve Spearmen",
    giver: "Aethelstan, mayor of Aldermouth",
    steps: {
      kill: {
        text: "The old earl sent twelve spearmen into the Greyfells after a two-headed giant, and none came back. His wizard killed an ettin; it was the wrong one. The old one, the elder, is still there, in a cave the hobgoblins keep for it, deep in the mountains near the lake crags of the Greyfells, on the west side of Grey Lake, its mouth hidden behind a mountain. It lies at the very end of the lower level, down the stair. Spells hurt it, clubs hardly do, and it throws rocks: keep something between you. Kill it, then tell Aethelstan, at his house, in the square in Aldermouth or at the inn.",
        kill: ["ettin_elder", 1],
        lairsIn: ["int_greyfells_east_2"],
        label: "Ettin elder slain",
      },
    },
    done: "You killed the ettin elder at the bottom of the Giant's Larder, and the old earl's twelve spearmen are avenged.",
  },
  cold_tarn: {
    title: "What Took the Nets",
    giver: "Tostig, net-mender of Aldermouth",
    steps: {
      kill: {
        text: "Three crews of brothers and cousins used to fish Cold Tarn, up in the Greyspine above Rushmere Fen. None of them will go back: something in the deep of it took Tostig's brother out of his boat. Go down through the Pass, and where it leaves the mountains turn east and follow their foot, keeping them on your left, till you are almost at the fen; there a gap in the rocks leads north-west to the tarn, and goblins camp outside it. The thing never leaves deep water. Sunk, it is only a ripple, and nothing can touch it; it comes up to strike, its arms reach as far as a bow, and it drags whoever it catches into the shallows to bite. Cut the arm that holds you, or drink a Potion of Loosing. Kill it, then tell Tostig, by the harbour in Aldermouth.",
        kill: ["kraken", 1],
        lairsIn: ["rushmere_fen_west"],
        label: "Kraken of Cold Tarn slain",
      },
    },
    done: "You killed the kraken of Cold Tarn. The boats are going back up to it, and Tostig gave you his brother's ring.",
  },
  burnt_hall: {
    title: "The Burnt Hall",
    giver: "Aelfgifu, the mage of Aldermouth",
    steps: {
      kill: {
        text: "A dragon lies in the Burnt Hall, a dwarf hall under the Greyspine. Its gate is at the end of the dragon path, which runs west from the clearing at the top of the Pass, down a valley the mountains close round. Behind the gate the deeps go down three levels before the hall: the dwarf road, the dwarves' works, and the caverns the dragon has scorched. It breathes fire the length of its hall: keep stone between you and it, and water puts out a burning cloak. When it coils its tail, get clear. Kill it, then tell Aelfgifu in the Mage's Tower. The dwarf-king's crown is said to lie in its hoard.",
        kill: ["dragon", 1],
        lairsIn: ["int_dragon_lair"],
        label: "Dragon slain",
      },
    },
    done: "You killed the dragon in the Burnt Hall under the Greyspine. The island will tell of it for a hundred years.",
  },
  scorpion_venom: {
    title: "Venom for a Herbalist",
    giver: "Godgifu, herbalist of Aldermouth",
    steps: {
      bring: {
        text: "Godgifu wants giant scorpion venom for her strongest antidote. The scorpions come out on the scree of the Greyfells and the Greyspine by night. Bring her three, at her shop on Back Lane.",
        bring: ["scorpion_venom", 3],
        lair: "giant_scorpion",
        label: "Scorpion venom",
      },
    },
    done: "You brought Godgifu scorpion venom, and she paid you in antidotes and her grandmother's lore.",
  },
  fields_bear: {
    title: "The Bear in the Pines",
    giver: "Aylmer, farmer in the Aldermouth fields",
    steps: {
      kill: {
        text: "A brown bear lives in the pines at the foot of the mountains, east of Aylmer's farm in the Aldermouth fields north-east of the city, and has taken two of his pigs. Kill it, then tell Aylmer at his farm.",
        kill: ["brown_bear", 1],
        lairsIn: ["aldermouth_fields_east"],
        label: "Bear slain",
      },
    },
    done: "You killed the bear east of Aylmer's farm, and his children sleep sound again.",
  },
  surgeons_dwale: {
    title: "Dwale for the Surgeon",
    giver: "Ermengarde, barber-surgeon of Aldermouth",
    steps: {
      bring: {
        text: "Ermengarde makes dwale, the sleeping draught she gives before she cuts, and has run out of its berries. Deadly nightshade grows in the Eastwold, the dark pine forest beyond Rushmere Fen, on the fen's eastern side, and hardly anywhere else; picking the berries takes a forager who knows the plant. Bring her four dwale berries, at her shop on Back Lane. Don't eat them.",
        bring: ["dwale_berries", 4],
        where: ["rushmere_fen_east", "eastwold_north"],
        label: "Dwale berries",
      },
    },
    done: "You brought Ermengarde dwale berries for her sleeping draught, and she taught you a soothing brew of her own.",
  },
  orchid_tubers: {
    title: "Salep for the Master",
    giver: "Rohese, the apothecary's assistant in Aldermouth",
    steps: {
      bring: {
        text: "Master Aelred will drink nothing but salep in the cold months, and Rohese has no orchid tubers left to make it. The marsh orchid grows in Rushmere Fen, on its eastern side by the Hill Road, and in Hollin Wood, and in few other places; digging the tubers takes a skilled forager. Bring her three, at Master Aelred's on the High Street, or at the market about mid-morning.",
        bring: ["orchid_tuber", 3],
        where: ["rushmere_fen_east", "hollin_wood"],
        label: "Orchid tubers",
      },
    },
    done: "You brought Rohese orchid tubers for the master's salep, and she gave you a recipe she copied out of his book.",
  },
  ghostlight: {
    title: "A Light to Read By",
    giver: "Wido, the mage's apprentice in Aldermouth",
    steps: {
      bring: {
        text: "Wido is forbidden candles in the tower after dark, and wants ghostlight caps to read by: the pale toadstools that glow green, found among the toadstools of the pine woods (Saltwood, Greystone Pines, the Eastwold, Hollin Wood) only by night, and only by a very skilled forager. Bring him three, at the Mage's Tower in Aldermouth, or on its steps about midday.",
        bring: ["ghostlight_cap", 3],
        label: "Ghostlight caps",
      },
    },
    done: "You brought Wido ghostlight caps, and he paid you with a recipe copied, without asking, from his mistress's books.",
  },
  fern_seed: {
    title: "The Unseen Seed",
    giver: "Aldwin, scrivener of Aldermouth",
    steps: {
      bring: {
        text: "Aldwin is copying an old herbal that says fern seed, gathered at midnight, makes the bearer unseen, and he would like to know before he copies it again. Fern seed falls from the ferns under the trees only in the dark hours, from eleven to three, and only a very skilled forager finds it. Bring him two, at his desk on Quay Street.",
        bring: ["fern_seed", 2],
        label: "Fern seed",
      },
    },
    done: "You brought Aldwin fern seed. He is still visible. He gave you the herbal's recipe that uses it, which he thinks is less foolish.",
  },
  yew_seed: {
    title: "Bow Trees",
    giver: "Robin, the bowyer's son in Aldermouth",
    steps: {
      bring: {
        text: "Robin means to plant yews, so that in forty years he'll cut his own staves. Yews stand alone and few: along the Wend River above Ashford, by the shore of Grey Lake, in Hollin Wood and Rushmere Fen. Their red berries take a forager who knows the tree, and they are poison: don't eat them. Bring him three: at his father's shop on Back Lane, or shooting at the wash of an afternoon.",
        bring: ["yew_berries", 3],
        where: ["wend_valley", "vale_01"],
        label: "Bow Trees",
      },
    },
    done: "You brought Robin yew berries to plant, and he gave you a sheaf of his father's broadheads.",
  },
  witchwood: {
    title: "Witchwood for the Boat",
    giver: "Mariot, the fisherman's wife in Aldermouth",
    steps: {
      bring: {
        text: "Mariot wants a witchwood twig to nail over the bow of Gerard's boat: a twig of rowan, from the old trees only, that keeps off ill-wishing and drowning. Rowans grow singly all over the island, in Aldermouth Fields and along the Wend River among others, but only a practised forager can tell a witchwood twig. Bring her one: at Gerard's house, or on the harbour in the morning.",
        bring: ["witchwood_twig", 1],
        where: ["aldermouth_fields_east", "wend_valley"],
        label: "Witchwood for the Boat",
      },
    },
    done: "You brought Mariot a witchwood twig, and it is nailed over the bow of Gerard's boat.",
  },
  elm_bark: {
    title: "Elm for a Fever",
    giver: "Cecilia, the miller's wife in Aldermouth",
    steps: {
      bring: {
        text: "Cecilia's mother is down with a fever, and Godgifu says elm gruel: the inner bark of the slippery elm. Elms are few, a tree here and there in Aldermouth itself, in Aldermouth Fields, by Grey Lake and in the Wealds, and stripping the right bark takes some knowledge of trees. Bring her three strips: at the mill, on Mill Lane of a morning, or at the market of an afternoon.",
        bring: ["slippery_elm_bark", 3],
        where: ["aldermouth_fields_east", "aldermouth"],
        label: "Elm for a Fever",
      },
    },
    done: "You brought Cecilia slippery elm bark, and her mother was up and scolding within the week.",
  },
  shore_crabs: {
    title: "Crabs for Bait",
    giver: "Tostig, net-mender of Aldermouth",
    steps: {
      bring: {
        text: "Tostig wants shore crabs: for bait, he says, though he means to eat them. They hide under the barnacled rocks along the shore, the coast north of Aldermouth among other places, and only a forager who knows where to feel finds them. Bring him four, on the harbour where he mends the nets.",
        bring: ["shore_crab", 4],
        where: ["aldermouth_fields_north"],
        label: "Crabs for Bait",
      },
    },
    done: "You brought Tostig shore crabs, and he showed you how to dress one, and told you about the great storm.",
  },
  goosefoot_seed: {
    title: "Goosefoot Seed",
    giver: "Wulfwynn, the farmer's wife in the Aldermouth fields",
    steps: {
      bring: {
        text: "Wulfwynn wants fat-hen seed for her goosefoot porridge, and Osgod has weeded every fat-hen out of their own furrows. It grows only in the ploughed furrows of the Aldermouth fields, and stripping the seed takes a little knowledge of plants. Bring her six, at Osgod's farm in the fields north-east of the city.",
        bring: ["fat_hen_seed", 6],
        where: ["aldermouth_fields_east"],
        label: "Goosefoot Seed",
      },
    },
    done: "You brought Wulfwynn fat-hen seed, and she taught you her goosefoot porridge.",
  },
  dwale_root: {
    title: "The Root of the Dwale",
    giver: "Ermengarde, barber-surgeon of Aldermouth",
    steps: {
      bring: {
        text: "For a long cutting, Ermengarde needs dwale root, not the berries: stronger, and more dangerous. It must be dug from a deadly nightshade in the Eastwold or on the east side of Rushmere Fen, and only a very skilled forager can lift it whole. Bring her two, at her shop on Back Lane. Don't taste it.",
        bring: ["dwale_root", 2],
        where: ["rushmere_fen_east", "eastwold_north"],
        label: "The Root of the Dwale",
      },
    },
    done: "You brought Ermengarde dwale root, and a quarryman kept his life, if not his leg.",
  },
  corncockle: {
    title: "Cockle in the Corn",
    giver: "Ansel, miller of Aldermouth",
    steps: {
      bring: {
        text: "Ansel's flour has been making folk sick, and he knows why: corncockle seed in the corn. He wants a handful to show the farmers what to weed out. Corncockle grows in the sown fields of Aldermouth Fields; the seed takes a forager's eye. Bring him five, at the mill, or at the Anchor of an evening. It is poison.",
        bring: ["corncockle_seed", 5],
        where: ["aldermouth_fields_east", "aldermouth_fields_north"],
        label: "Cockle in the Corn",
      },
    },
    done: "You brought Ansel corncockle seed, and the farmers of the Aldermouth fields are weeding their corn.",
  },
  cherry_gum: {
    title: "Gum for the Ink",
    giver: "Benedict, the scrivener's son in Aldermouth",
    steps: {
      bring: {
        text: "Benedict has spoilt a pot of his father's ink and needs cherry gum to make more before Aldwin finds out: the amber gum that weeps from a wild cherry. Wild cherries are few, one in Aldermouth and a handful in Aldermouth Fields among others, and only a practised forager knows where to look. Bring him two lumps, at the scrivener's on Quay Street, or on the harbour of an afternoon.",
        bring: ["cherry_gum", 2],
        where: ["aldermouth", "aldermouth_fields_east"],
        label: "Gum for the Ink",
      },
    },
    done: "You brought Benedict cherry gum, and Aldwin never knew about the ink.",
  },
  chequers: {
    title: "Chequers for the Store",
    giver: "Agnes, the grocer's wife in Aldermouth",
    steps: {
      bring: {
        text: "Agnes wants chequers, the brown fruit of the wild service tree, which folk pay well for, bletted, in the winter. Wild service trees stand alone and few, in Aldermouth Fields, by Grey Lake and near the towns; it takes some knowledge of trees to find them. Bring her four, at Herlewin's store on the High Street, or at the market about mid-morning.",
        bring: ["chequers", 4],
        where: ["aldermouth_fields_north"],
        label: "Chequers for the Store",
      },
    },
    done: "You brought Agnes chequers, and she taught you chequer pottage, and charged Herlewin for it.",
  },
  iceland_moss: {
    title: "Oswin's Cough",
    giver: "Oswin, Gisela's father in Hillcrest",
    steps: {
      bring: {
        text: "Old Oswin has a winter cough that won't shift, and wants Iceland moss for it: a crisp brown lichen that grows only on the stony ground along the foot of the Greyspine, round Cold Tarn, above Rushmere Fen, and by the Pass. It takes a little knowledge of plants to pick it out. Bring him four, at the apothecary's in Hillcrest, or at the inn late in the afternoon.",
        bring: ["iceland_moss", 4],
        where: ["rushmere_fen_west", "greyfells_east"],
        label: "Iceland moss",
      },
    },
    done: "You brought Oswin Iceland moss for his cough, and he gave you the fever draught he learned with it, fifty years ago.",
  },
  snow_gentian: {
    title: "The Bluest Thing",
    giver: "Master Aelred, the apothecary in Aldermouth",
    steps: {
      bring: {
        text: "Master Aelred wants to see a snow gentian again before he dies, and to brew with it. The deep blue flower grows only in the heart of the Crowns, the mountains east of Aldermouth, in a stony basin among the peaks. The one way in is the gap in the Crowns, a gorge that opens on the shore where they meet the sea, at their north-west end. There is only a handful in all: a master forager's eye is needed, and it is no safe place to go looking. Bring him two, at his shop on the High Street in Aldermouth.",
        bring: ["snow_gentian", 2],
        where: ["crowns/gorge_mouth"],
        label: "Snow gentian",
      },
    },
    done: "You brought Master Aelred two snow gentians out of the Crowns. He put one in a glass, and wrote you out what he does with the other.",
  },
  brimstone: {
    title: "Black Silver",
    giver: "Roland, the swordsmith in Aldermouth",
    steps: {
      bring: {
        text: "Roland wants brimstone to make niello, the black inlay for a hilt he is making. It crusts the scorched rocks about the dragon's gate, in the closed valley west of the top of the Pass in the Greyspine, and nowhere else but in the deeps below it; it takes a practised forager to get it off clean. Bring him three pieces, at his shop on the High Street in Aldermouth, or at the inn of an evening.",
        bring: ["brimstone", 3],
        where: ["greyspine/dragon_gate"],
        label: "Brimstone",
      },
    },
    done: "You brought Roland brimstone from the dragon's own door, and the hilt is inlaid black as a raven.",
  },
  // ---- the Aldermouth sewers (what lies there for them, and on which level: FIXED and BOSSES in sewers.ts)
  margerys_ring: {
    title: "Down the Drain",
    giver: "Margery, washerwoman of Aldermouth",
    steps: {
      find: {
        text: "Margery's mother's ring, thin silver with a heron on it, went down a drain in Aldermouth with the washing. What is lost there fetches up about level 5 of the sewers, in a chest. The way down is the grate by the river. Bring it back to her: at the river of a morning, on Quay Street of an afternoon, at home on Mill Lane of an evening.",
        bring: ["margerys_ring", 1],
        where: ["sewers/grate"],
        label: "Margery's ring",
      },
    },
    done: "You found Margery's mother's ring in the sewers, and it is on her hand again.",
  },
  rat_king: {
    title: "The Rat King",
    giver: "Dodda, the ratcatcher of Aldermouth",
    steps: {
      kill: {
        text: "On level 10 of the sewers under Aldermouth sits a rat as big as a pony, with a crown on, and the others bring it things. Dodda the ratcatcher wants it dead. The way down is the grate by the river. Then tell him: on Back Lane of a morning, the High Street of an afternoon, in the corner of the Anchor of an evening.",
        kill: ["rat_king", 1],
        where: ["sewers/grate"],
        label: "Rat King slain",
      },
    },
    done: "You killed the Rat King on level 10 of the sewers, and Dodda's ferret danced.",
  },
  old_works: {
    title: "The Old Works",
    giver: "Aldwin, scrivener of Aldermouth",
    steps: {
      inscription: {
        text: "The deepest of the sewers under Aldermouth were there before the city. Aldwin the scrivener has heard of a writing on a standing stone on level 30. Take a rubbing of it (click the stone) and bring it to him, at his house on Quay Street. The way down is the grate by the river.",
        bring: ["old_works_rubbing", 1],
        where: ["sewers/grate"],
        label: "Rubbing",
      },
      seal: {
        text: "The writing says that the stones of the sewers walk, so that something at the bottom shall not learn the way up, for as long as the Warden keeps the seal. Aldwin the scrivener would like to see the seal: it is on level 50 of the sewers under Aldermouth, in the chest the Warden of the Old Works stands guard over.",
        bring: ["wardens_seal", 1],
        where: ["sewers/grate"],
        label: "The Warden's seal",
      },
    },
    done: "You brought Aldwin the Warden's seal, and he knows why the sewers change: the makers set the stones walking, to lose something that was looking for the way up. There is always another Warden, and another seal.",
  },
  // ---- The waystones (data/waystones.ts) --------------------------------------------------
  millbrook_waystone: {
    title: "Kit's Lucky Stone",
    giver: "Kit, the smith's boy in Millbrook",
    steps: {
      find: {
        text: "Kit found a stone with a mill-wheel cut in it, in the ring of rocks west of Millbrook. It hummed at him, so he hid it in the chest in the empty wildfowler's hut, west of the Saltwood and south-west of Millbrook, and now he daren't go back for it. Fetch it, and show it to Kit: at the forge in the morning, in Millbrook square of an afternoon.",
        bring: ["millbrook_waystone", 1],
        label: "Stone found",
        where: ["int_fowler_hut/fowler_chest"],
      },
    },
    done: "You fetched Kit's humming stone from the wildfowler's hut, and he gave it to you. Carried into any ring of rocks, it takes you to the ring west of Millbrook.",
  },
  ashford_waystone: {
    title: "The Mason's Pattern",
    giver: "Brand, mason of Ashford",
    steps: {
      find: {
        text: "Brand sent an old carved stone up the Hill Road, to ask in Hillcrest what it was, and goblins had it off the cart. They live in the cave in the south of the Eastwold, north-east of Ashford, a bowshot off the Hill Road. Get the stone out of their takings and bring it to Brand: at his work in Ashford by day, at the Ford House of an evening.",
        bring: ["ashford_waystone", 1],
        label: "Carved stone found",
        where: ["int_root_cave/root_cave_chest_1"],
      },
    },
    done: "You took Brand's carved stone back from the goblins, and once he had copied the cutting he let you keep it. Carried into any ring of rocks, it takes you to the ring east of Ashford.",
  },
  hillcrest_waystone: {
    title: "The Drover's Stone",
    giver: "Cuthred, drover of Hillcrest",
    steps: {
      find: {
        text: "Cuthred lent his grandfather's stone to a shepherd's lad, who ran from two bears and left his bag behind. It is in the cave in the west of Hillcrest Downs, north-west of Hillcrest, and so are the bears. Find the stone and bring it to Cuthred: in his yard in Hillcrest by day, at the Shepherd's Rest of an evening.",
        bring: ["hillcrest_waystone", 1],
        label: "Drover's stone found",
        where: ["int_chalk_cave/chalk_cave_chest_1"],
      },
    },
    done: "You brought the drover's stone out from under the bears, and Cuthred gave it to you. Carried into any ring of rocks, it takes you to the ring north of Hillcrest.",
  },
  gullhaven_waystone: {
    title: "The Weight in the Net",
    giver: "Ysolde, net-maker of Gullhaven",
    steps: {
      bring: {
        text: "A carved stone came up in one of Ysolde's nets, and she will trade it for something to proof the nets with: six lumps of pine resin. Pines give it, in the Saltwood west of Gullhaven and in most woods. Bring it to her: at the boatyard in Gullhaven in the morning, by the harbour of an afternoon.",
        bring: ["pine_resin", 6],
        label: "Pine resin",
        where: ["saltwood_east", "saltwood"],
      },
    },
    done: "You brought Ysolde pine resin for her nets, and she gave you the stone that came up in one. Carried into any ring of rocks, it takes you to the ring north-east of Gullhaven.",
  },
  aldermouth_waystone: {
    title: "Home Before Dark",
    giver: "Osgod, farmer in Aldermouth Fields",
    steps: {
      kill: {
        text: "Osgod's father grazed cattle in the Wealds, south-east of Aldermouth, and came home by a carved stone and a ring of rocks. Hobgoblins walk there now. Kill three of the band in the south of the Wealds, toward Grey Lake, then tell Osgod, at his farm in Aldermouth Fields, north-east of the city, and the stone is yours.",
        kill: ["hobgoblin", 3],
        lairsIn: ["grey_lake"],
        label: "Hobgoblins slain",
      },
    },
    done: "You cleared the hobgoblins from the Wealds, and Osgod gave you his father's stone. Carried into any ring of rocks, it takes you to the ring south of Aldermouth.",
  },
  // ---- Townsfolk's errands ---------------------------------------------------------------
  night_lights: {
    title: "Lights in the Dark",
    giver: "Peter, watchman of Aldermouth",
    steps: {
      kill: {
        text: "Peter of the night watch has seen lights on the rough ground south of Mill Lane in Aldermouth, west of the rock ring south of Aldermouth: three goblins, one with a sword. Kill them, then tell Peter: at the harbour in the afternoon, at the North Road out of the city from evening until the small hours.",
        kill: ["goblin", 3],
        lairsIn: ["aldermouth"],
        label: "Goblins slain",
      },
    },
    done: "You put out the goblins' lights south of Aldermouth, and Peter paid you with a whip-round from the guardroom.",
  },
  earls_silk: {
    title: "Silk for the Earl's Table",
    giver: "Hildegard, the mayor's wife in Aldermouth",
    steps: {
      bring: {
        text: "The earl is to dine with the mayor of Aldermouth, and Hildegard wants a border of spider silk on her table linen. Giant spiders spin it, in Hollin Wood and the Eastwold. Bring her four skeins: at home on the city square, at the market by the bank before noon, or on Quay Street in the afternoon.",
        bring: ["spider_silk", 4],
        lair: "spider",
        lairsIn: ["hollin_wood", "eastwold_north", "eastwold_east", "eastwold_south"],
        label: "Spider silk",
      },
    },
    done: "You brought Hildegard spider silk for the earl's table, and she gave you the shoes she danced in the summer she decided on Aethelstan.",
  },
  eel_bait: {
    title: "Worms or Bread",
    giver: "Leofgar, eel-man of Aldermouth",
    steps: {
      leof: { text: "Leofgar and Leof, the eel-catcher in Ashford, have quarrelled over bait for eleven years without meeting. Ask Leof to his face, worms or bread: he is at his traps where the Wend River runs into Wend Lake by day, and at the inn in Ashford of an evening." },
      leofgar: { text: "Leof says neither: a dead eel, cut small. Take his answer to Leofgar in Aldermouth: at his traps where the Alder River meets the sea, or at home about midday and of an evening." },
    },
    done: "You carried Leof's answer to Leofgar: neither worms nor bread. Leofgar has tried bread himself, once, in the dark. Don't tell Leof.",
  },
  mayors_chair: {
    title: "The Mayor's Chair",
    giver: "Aldith, the mayor's wife in Ashford",
    steps: {
      bring: {
        text: "Aldith wants two sheepskins for Ealdred's hard chair in the moot hall, and he isn't to know. Wulfrun the clothier sells them, on the High Street in Hillcrest, up the Hill Road from Ashford. Bring them to Aldith: at home, at the market in the morning, or by Hilda's door in the afternoon.",
        bring: ["sheepskin", 2],
        where: ["int_hill_clothier/counter"],
        label: "Sheepskins",
      },
    },
    done: "You fetched two sheepskins from Hillcrest for the mayor's chair, and Ealdred hasn't noticed, or says he hasn't.",
  },
  sweet_floors: {
    title: "Sweet Floors",
    giver: "Alice, the carpenter's wife in Aldermouth",
    steps: {
      bring: {
        text: "Alice is tired of sawdust, and wants four heads of meadowsweet to strew on her floors. It grows by the water: a little by the river at Aldermouth, and more along the streams under the Crowns. It is slow to grow again. Bring it to Alice in Aldermouth: at the market in the morning, on Mill Lane in the afternoon, or at home.",
        bring: ["meadowsweet", 4],
        where: ["aldermouth", "greyspine_north"],
        label: "Meadowsweet",
      },
    },
    done: "You brought Alice meadowsweet for her floors, and for a week the carpenter's house smelled of June.",
  },
  rope_yarn: {
    title: "A Line That Won't Rot",
    giver: "Beatrix, the rope-maker's wife in Aldermouth",
    steps: {
      bring: {
        text: "Beatrix wants six hanks of nettle fibre to spin into a light line that won't rot in salt water. Nettles grow on rough ground all about Aldermouth, but only a practised forager strips the fibre from them. Bring it to Beatrix in Aldermouth: at the market in the morning, or at home on Mill Lane.",
        bring: ["nettle_fibre", 6],
        where: ["aldermouth"],
        label: "Nettle fibre",
      },
    },
    done: "You stripped nettles for Beatrix, and Warin walked backwards till Tuesday.",
  },
  heron_pinks: {
    title: "Pinks for the Heron",
    giver: "Orabel, Dame Isabel's maid in Aldermouth",
    steps: {
      bring: {
        text: "Orabel wants four sea pinks to put on Dame Isabel's sill, on the day her husband's ship was lost. They grow on Gullhaven Downs, the salt downs north-east of Gullhaven. Bring them to Orabel in Aldermouth: at the market in the morning, or at Dame Isabel's on Quay Street. Not a word to her lady.",
        bring: ["sea_pinks", 4],
        where: ["gullhaven_downs_south"],
        label: "Sea pinks",
      },
    },
    done: "You brought sea pinks for Dame Isabel's sill. She said nothing, and stood there a while, and asked for the good linen.",
  },
  curing_salt: {
    title: "Salt for the Hams",
    giver: "Cecily, the butcher's wife in Ashford",
    steps: {
      bring: {
        text: "Cecily wants six lumps of rock salt to cure the winter's hams. Mildrith sells it at the herb-gatherer's hut under the Greyfells, above Millbrook, and it can be knocked off the crags of the Greyfells and the Greyspine. Bring it to Cecily in Ashford: at the butcher's, or at the well late in the morning.",
        bring: ["rock_salt", 6],
        where: ["int_herb_hut/home"],
        label: "Rock salt",
      },
    },
    done: "You brought Cecily rock salt off the mountain. The hams are saved, and you can make a pie that stands up by itself.",
  },
  elinors_hive: {
    title: "A Small Hive",
    giver: "Elinor, the mason's girl in Ashford",
    steps: {
      elgiva: { text: "Elinor wants to keep bees, and nobody will ask her grandmother. Ask Elgiva, the beekeeper on Back Lane in Hillcrest, if Elinor can have a hive. Three days in every eight Elgiva is away with the wool-cart, to the Holly Bush and Ashford." },
      elinor: { text: "Elgiva has kept a small hive with Elinor's name on it since she was born. Tell Elinor: she plays on the square in Ashford by day, and is at home in the mason's house of an evening." },
    },
    done: "You told Elinor there is a hive in Hillcrest with her name on it. All of Ashford knows by now.",
  },
  piers_tusk: {
    title: "A Soldier's Tusk",
    giver: "Piers, the butcher's boy in Ashford",
    steps: {
      bring: {
        text: "Piers wants a boar's tusk to wear on a string, as Dunstan did in the wars. There are wild boar in the Wend valley, north-west of Ashford; not every one has a tusk worth taking. Bring it to Piers in Ashford: on the square in the morning, or by Dunstan's bench in the afternoon.",
        bring: ["boar_tusk", 1],
        lair: "wild_boar",
        lairsIn: ["wend_valley"],
        label: "Boar's tusk",
      },
    },
    done: "You brought Piers a boar's tusk. He has not been killed once since.",
  },
  captains_cloak: {
    title: "The Captain's Cloak",
    giver: "Hal, the butcher's boy in Hillcrest",
    steps: {
      bring: {
        text: "Hal is captain of the watch, when he and Nell play at it, and wants a wolf pelt for a cloak. Wolves run in Hollin Wood, south-west of Hillcrest along the North Road; a pelt comes off more surely with a skinning knife. Bring it to Hal in Hillcrest, where he plays by the square.",
        bring: ["wolf_pelt", 1],
        lair: "wolf",
        lairsIn: ["hollin_wood"],
        label: "Wolf pelt",
      },
    },
    done: "You brought Hal a wolf pelt for a cloak. Nell bit him anyway.",
  },
  foresters_boy: {
    title: "The Forester's Boy",
    giver: "Tibbe, potboy at the Holly Bush",
    steps: {
      wybert: { text: "Tibbe wants to be a forester, and dares not ask. Ask Wybert if he would take him on: he rides Hollin Wood by day, and is at the Shepherd's Rest in Hillcrest of an evening." },
      tibbe: { text: "Wybert will have Tibbe when he is fourteen, if he can tell every tree in the wood by its bark. Tell Tibbe, at the Holly Bush on the Hill Road." },
    },
    done: "You carried Wybert's answer to Tibbe, who is learning the trees by their bark, and spilling a good deal of ale.",
  },
  bounty: {
    title: "Goblin Ears",
    giver: "Aldous, in Millbrook square",
    standing: true,
    steps: { open: { text: "Aldous pays a bounty on goblin ears, five copper apiece: he is in Millbrook square by day and at the Arms of an evening. Goblins come down out of Greystone Pines, east over the Ash River." } },
  },
  silk: {
    title: "Thread for a Weaver",
    giver: "Hedda, in her cottage",
    standing: true,
    steps: { open: { text: "Hedda buys spider silk, and pays well for it. The spiders in the cave under the Greyfells have plenty." } },
  },
  rat_tails: {
    title: "Rat Tails",
    giver: "Dodda, the ratcatcher of Aldermouth",
    standing: true,
    steps: { open: { text: "Dodda the ratcatcher pays for rat tails: he is on Back Lane of a morning, the High Street of an afternoon, and in the corner of the Anchor of an evening. The sewers under Aldermouth, down the grate by the river, are full of them." } },
  },
  pelts: {
    title: "Wolf Pelts",
    giver: "Bram, the pig farmer in Millbrook",
    standing: true,
    steps: { open: { text: "Bram buys wolf pelts. The wolves run in Greystone Pines; one with a torn ear took his pig." } },
  },
};
