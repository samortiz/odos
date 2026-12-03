// Quests: the jobs townsfolk give. Each is a set of steps; conversations move a quest from
// step to step with the `quest` effect (talk.ts), and test where it stands with the `quest`
// and `questReady` conditions. A step may ask for kills of a kind, counted from when the
// step began. "done" is the finished step of every quest. Standing offers (a bounty, a
// buyer for some goods) never finish: they stay listed as long as the offer holds.
// Where each quest stands is saved with what people remember (People in talk.ts), and the
// character panel lists them (the Quests tab). The overworld map marks where each wants the
// player next (questmarks.ts).

export interface QuestStep {
  /** What to do now, as the quest log says it. */
  text: string;
  /** Kill this many of a kind (defs.ts key) from the start of the step. */
  kill?: [kind: string, n: number];
  /** Bring this many of an item (rpg.ts ITEMS key): ready while the player carries them. */
  bring?: [item: string, n: number];
  /** What the count is called in the log ("Spiders slain"). */
  label?: string;
  /** Where to go, marked on the overworld map ("<map>/<spot or place id>"); without it the
   *  marks are worked out from the step (questmarks.ts): the people who answer it, or the
   *  nearest lairs of the kind to kill. */
  where?: string[];
  /** For a step that brings something a creature carries: the kind whose lairs to mark. */
  lair?: string;
  /** The maps whose lairs are meant (map ids), when the quest names where the creatures are:
   *  otherwise the nearest lairs to the giver are marked, which may be some other band. */
  lairsIn?: string[];
}

export interface QuestDef {
  title: string;
  /** Who gave it, and where they are found. */
  giver: string;
  /** A standing offer: listed apart, and never finished. */
  standing?: boolean;
  steps: Record<string, QuestStep>;
  /** How it ended, for the finished list. */
  done?: string;
}

export const QUESTS: Record<string, QuestDef> = {
  cave: {
    title: "Spiders in the Cave",
    giver: "Aldous, mayor of Millbrook",
    steps: {
      kill: {
        text: "Four cave spiders have made a nest in the cave under the Greyfells, west of Millbrook where the lane runs out, and the children dare each other to go in. Kill all four, then go back to Aldous in Millbrook square.",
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
        text: "Rats as big as cats are at the midden behind Millbrook's barn, and getting into Bram's feed. They come out only after dark. Kill three of them, then tell Bram: with his pigs below the barn by day, at the Arms of an evening. Mind their bites: rats carry filth fever.",
        kill: ["giant_rat", 3],
        lairsIn: ["vale_03"],
        label: "Rats slain",
      },
    },
    done: "You killed the rats at the midden, and Bram paid you, with a side of bacon.",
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
        text: "Wolves come down off Rushmere Fen into the Wend valley, north of Ashford, and Cola has lost three ewes this month. Kill three wolves, then tell Cola: with his flock on the downs east of the town by day, at the Ford House of an evening.",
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
        text: "Ulf's boy Ketil followed a stray dog into the Saltwood, north-west of the village, and came out white and shaking: giant spiders, nesting deep in the wood toward the south-west coast. Kill three, then tell Ulf: on the docks by day, at the Gull of an evening.",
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
    done: "You brought Gisela a brood mother's eye, and old Oswin can read his receipts again, or says he can.",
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
  // ---- Aldermouth ---------------------------------------------------------------------------
  open_pass: {
    title: "Open the Pass",
    giver: "Aethelstan, mayor of Aldermouth",
    steps: {
      troll: {
        text: "The Pass over the Greyspine has been shut a year: a troll lairs under the bridge where the way up to the clearing at the top of the Pass crosses the Alder River, south of the North Road, east of Aldermouth. Kill it (it fears fire, the tales say), then report to Aethelstan: at his house on Quay Street by day, the Anchor of an evening.",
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
    done: "You killed the troll under the Alder bridge and the chief of the Pass's goblin warren, and the Pass is open again: the carts of Aldermouth go over to Ashford.",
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
  burnt_hall: {
    title: "The Burnt Hall",
    giver: "Aelfgifu, the mage of Aldermouth",
    steps: {
      kill: {
        text: "A dragon lies in the Burnt Hall, a dwarf hall under the Greyspine. Its gate is at the end of the dragon path, which runs west from the clearing at the top of the Pass, down a valley the mountains close round. It breathes fire: keep stone between you and it, and water puts out a burning cloak. Kill it, then tell Aelfgifu in the Mage's Tower. The dwarf-king's crown is said to lie in its hoard.",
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
  pelts: {
    title: "Wolf Pelts",
    giver: "Bram, the pig farmer in Millbrook",
    standing: true,
    steps: { open: { text: "Bram buys wolf pelts. The wolves run in Greystone Pines; one with a torn ear took his pig." } },
  },
};

/** Where a quest stands: its step, and kills of the step's kind when the step began. */
export interface QuestState {
  step: string;
  since?: number;
  /** Abandoned by the player: out of the quest log and off the map until taken up again from
   *  the almanac (or carried on in a conversation, which takes it up again). */
  dropped?: boolean;
}
