# The island: towns, people and quests

A gazetteer of who is where. Mechanics are in [people.md](people.md) and [quests.md](quests.md);
map rules and the building catalogue are in `maps/MAPMAKING.md`. Every lived-in building has an
interior, and every person has ties, a day, gifts and their own lines. Ties reach between towns.

## Millbrook

The starting village, safe country (`maps/vale_03.toml`). Its 15 people are in `src/people/`.

- **The Millbrook Arms** (`int_hall`, the two-storey house north-east of the square; the mayor has the
  stone hall): the tavern, never shut. Maud keeps the bar at night and from 15:00 and sleeps the
  morning while her daughter Annot serves; her son Tom. Food and drink to take away (bread, pies,
  cheese, ale, cider, mead, potions), an ale or hot supper there and then, gossip, and who in the
  room wants help. Old Wystan sits by the fire from 13:00 and says nothing until stood a drink. Of an
  evening Aldous and Osric take the long table, Bram the middle one. A stair in the west corner leads
  to the chambers (`int_hall_chambers`, back down by the stairhead) where family and lodgers sleep;
  Maud rents out the spare bed for 3c, yours for good once paid, free from opinion 40.
- **Trade**: Osric the smith (arms and armour, buys them too; mail only for friends),
  Gilbert the pedlar (a little of everything; buys anything cheaply, rare simples for more; scrolls,
  staffs, wands, recipes), Hedda the weaver (buys dye plants and fibre, sells nothing), Maud and Annot
  (food and drink), and the trade teachers Edwin (on the Ashford dock), Godric (Greystone Pines) and
  Ailith the huntress (racks at the south edge).
- **Folk**: Aldous the mayor, Kit (Osric's boy), Bram the pig farmer and his son Hob the groom
  (riding), old Wystan (Ailith's father), Rafe the sellsword and Gilbert lodging at the Arms; Edwin
  is Maud's father; Godric is Osric's brother.
- **Quests** (starters): Aldous's goblin-ear bounty (the band keeps to the north of Greystone
  Pines, half-way up to the Greyspine), "Spiders in the Cave" (four cave spiders and a hunting
  spider; pays a Short Sword too) then "A Wolf at the Flock"; Hedda's boundary stone (talk Bram
  round); Annot's dead father's horn (in the old camp's chest in the cave); Bram's "Rats at the
  Midden"; Maud's "Nettles for the Pot"; Osric's iron diggings (`fells_goblins`: ten of the goblins of the Sea
  Burrows, in the west of the Greyfells; not a starter: 4; a mail coif; sets `fells_goblins_killed`);
  Ailith's wolves of the Wolves' Cave above the Alder (`alder_wolves`: five; not a starter: 5; the wolfbane ring; sets
  `alder_wolves_thinned`);
  Kit's lucky stone (`millbrook_waystone`: a waystone, [quests.md](quests.md)); Wystan's torn-eared grey and its pack in Greystone Pines; Gilbert's parcel for Osric. Standing
  offers: Hedda buys spider silk, Bram wolf pelts. Early recipes: the starters teach one each
  (the stone, the horn, the rats, the nettles; who teaches what is in [cooking.md](cooking.md#lore-in-conversations)).
- **Visitors**: Hick the tinker and Wenlock the palmer lodge at the Arms on their rounds; Oswy the
  carter brings barley from Ashford by day. Millbrook folk know the wider island: Aldous the roads,
  Maud who comes through, Gilbert Hick, Osric his masters and the charcoal burners, Edwin his family
  in Gullhaven and Ashford.
- **Standing empty**: the old weighhouse on the lane south, for sale by Aldous ([company.md](company.md)).

## Ashford

The market town at the Wend ford, east of Millbrook along the Old Road (`maps/ashford.toml`, laid out by
`tools/town_layout.py`; interiors `int_ash_*`). 34 people in `src/people/ashford/`.

- **The Ford House** (Leofric, innkeeper; Edith the cook sells dish recipes; Wenna serves, and has
  the bar all night). Most of
  the town drinks there of an evening.
- **Market Street**: Thurstan's general store, Mildred's bakery, Elfric the apothecary (potions,
  cures, potion recipes; buys herbs and odd things), Godwin the armourer, Sigeric the weaponsmith
  (bows from Hillcrest), Hamo the butcher (buys meat and hides). Gytha the fishwife on the lake road.
- **Folk**: Ealdred the mayor (moot hall), Wulfstan the toll-keeper, Oswy the carter (carts beds, furnaces and the like to the player's buildings), Hilda the
  spinner (Hedda's sister), Brand the mason (makes the player's buildings larger), Cola the shepherd, old Ebba (two brewing hints), Leof
  the eel-catcher, Ordric the thatcher, Dunstan the old soldier (Wystan's comrade), Hereward the
  boatman, and families.
- **Quests**: Wulfstan's brigands on the Old Road, Cola's wolves at the fold, Elfric's wisp-light,
  Gytha's toads in the Sallows, Hilda's letter to Hedda, Ealdred's pack at the Wend spring (hard
  Greyfells, from level 4), Ordric's valerian from the Sallows, Sabine's woodbine (picked at dusk),
  Wynn's elderberries, Brand's carved stone (`ashford_waystone`), Aldith's sheepskins from Hillcrest for Ealdred's chair (`mayors_chair`),
  Cecily's rock salt from Mildrith or the crags (`curing_salt`; her raised pie), Piers's boar tusk from the Wend valley
  (`piers_tusk`), and Elinor's question for her grandmother Elgiva in Hillcrest (`elinors_hive`; clover cakes).
- **Small trade**: Cuthbert, Thurstan's boy, buys claws, tusks and goblin ears and sells what he finds; Ivetta shows a
  friend her berry tart.
- **Standing empty**: the masons' lodge at the end of Ford Lane, Brand's, built for the crew who
  rebuilt the bridge ([company.md](company.md)).

## Hillcrest

The wool town on the downs at the end of the Hill Road, north of Ashford (`maps/hillcrest.toml`,
`int_hill_*`). 35 people in `src/people/hillcrest/`.

- **The Shepherd's Rest** (Swithun, Leofric's cousin; Elfleda the cook sells dish recipes; Alric
  serves, and has the bar all night): mutton stew.
- **High Street**: Rowena's general store, Baldric the weaponsmith, Tancred the armourer (the best
  plate, for friends), Wulfrun the clothier (buys fleece; her husband Eadric the fuller does every kind of work on the player's buildings), Gisela the apothecary, Roger the butcher.
  Bennet's bakery by the square; Ailward the bowyer on Back Lane (buys yew).
- **Folk**: Ranulf the mayor, Captain Edric and Lambert of the watch (watchtower on the crest),
  Cuthred the drover, Mother Elgiva the beekeeper (Sabine of Ashford's mother; brewing
  hints from her bees), Leofwine the shepherd, Merewyn the dairywoman (sells cheese; buys nettle tops, ramsons, thyme and may blossom), Wybert the forester (rides Hollin Wood),
  old Tilda, Gamel the hedger, and families.
- **Quests**: Rowena's brigands on the Hill Road, Wybert's wolves of Hollin Wood, Ailward's yew, and
  into hard country: Leofwine's hobgoblins on the north downs, Gisela's brood mother's eye (deep
  Eastwold), Edric's Crown bandits on the North Road under the Crowns (from level 5). Plants:
  Elgiva's pasqueflowers from Hillcrest Downs, Tilda's winter-berry root (Hollin Wood holly), Jory's
  flame-maple sap, Gunhild's elder-mother's bark, Joan's elderflowers, Avice's chicken-of-the-woods,
  Nell's four-leaf clover, Lambert's poppy milk, Oswin's Iceland moss from the Greyspine's foot.
  Cuthred's grandfather's stone (`hillcrest_waystone`). Hal's wolf pelt from Hollin Wood (`captains_cloak`).
- **Alys**, Cuthred's wife, shows a friend the oatcakes she packs for him.
- **Standing empty**: the wool house at the top of Back Lane, the town's, sold by Ranulf
  ([company.md](company.md)).

## Aldermouth

The earl's port where the Alder River meets the sea, beyond the hardest road (`maps/aldermouth.toml`,
`int_ald_*`). 55 people, plus 5 on the two farms in `aldermouth_fields_east`, in
`src/people/aldermouth/`. It has a shop of every kind.

- **The Anchor** on the square (Fulk; Petronel the cook sells recipes; their daughter Avelina
  serves, and has the bar all night).
- **Square and Quay Street**: Gervase's bank (buys gems, gold and rare things, the
  dwarf-king's crown above all; clerk Simon), the mayor Aethelstan, Hugo the wine-merchant,
  Aldwin the scrivener (the dwarves and the dragon), Dame Isabel, the Mage's Tower (Aelfgifu:
  scrolls, staffs, wands; apprentice Wido).
- **Harbour**: Bertrade the fishwife (Thora's sister) and her husband Sweyn the fisherman, the
  harbour watch (Sergeant Wymar, Peter), Eustace's boatyard (tackle, timber; Osmund's old master; journeyman Jocelyn, who makes the player's buildings larger and builds beds), fishers'
  shacks west of Bridge Street.
- **High Street**: Herlewin's general store, Master Aelred the apothecary (every potion; taught
  Elfric and Oswin), Amice the clothier, Walter's bakehouse, Roland the swordsmith, Master
  Bartholomew the armourer (Osric's old master). Rainald, Amice's husband, makes clothes up from cloth the player brings
  (`src/data/tailoring.ts`).
- **Back Lane and Mill Lane**: Herbert the butcher, Drogo the tanner, Ermengarde the
  barber-surgeon, Hamon the bowyer (Ailward's brother; the war bow), Godgifu the herbalist (Mother
  Gode's granddaughter; her grandmother's brewing hints), Wace the lamplighter (son of the old mine's last captain), Margery the washerwoman, Hubert the
  carpenter, Ansel the miller, Warin the rope-maker (brings and sets up furnaces, anvils and the like), Muriel the seamstress (sells plain clothes of her own, buys old ones and thread).
- **The mill** (`ald_mill`): Ansel's, by itself on the Alder's south bank above the town: a stone tower with sails, and a wheel in
  a millrace cut from the river, reached by a path from the High Street's end and a footbridge. He grinds there by day; his boy plays about it of a morning.
- **Quests** (the hardest): Aethelstan's "Open the Pass" (the troll on the Pass's bridge, then
  the goblin warren's chief; level 6; sets `pass_open`), Wymar's wyvern on the Crowns (5),
  Bartholomew's stone guardian (7; the black breastplate) and after it his master's pattern book, in the
  strongbox at the back of Orm's Hold (8; the gilded helm), Sweyn's ogre on the north coast (6) and his
  father's boat's bell (`crowns_gap`: find the gap in the Crowns and Orm's Hold; 7; the storm amulet; sets
  `orms_hold_found`), Aethelstan's ettin elder at the bottom of the Giant's Larder, by Grey Lake (`old_ettin`: 9; the
  Giant-Slayer; sets `old_ettin_slain`), Tostig's kraken in Cold Tarn, that took his brother (`cold_tarn`: 9; his
  brother's Ring of the Eel; sets `kraken_slain`; Ermengarde tells how two men got loose of it, Sweyn and Leof why
  nobody fishes there), Wace's father's last ledger, from the bottom of the Old Mine (`mine_ledger`:
  7; the glowstone pendant; sets `mine_ledger_read`),
  Godgifu's scorpion venom (5), Aylmer's bear by his farm, Aelfgifu's dragon in the Burnt Hall, below the dragon's deeps (9; she tells what is in the deeps and how it fights).
  Osgod's hobgoblins in the Wealds (`aldermouth_waystone`; 5).
  Easier: Peter's goblins south of the city (`night_lights`), Hildegard's spider silk for the earl's visit (`earls_silk`; her
  dancing shoes), and Leofgar's question for Leof of Ashford about bait (`eel_bait`). Leofgar also trades in eels, where the Alder meets the sea.
  Alice's meadowsweet for her floors (`sweet_floors`), Beatrix's nettle fibre (`rope_yarn`), and Orabel's sea pinks from
  Gullhaven Downs for Dame Isabel's sill (`heron_pinks`).
- **Small trade**: Ida sells her sausages and buys herbs for them; Clarice sells clothes she has tired of and buys rings
  and pendants; Emmeline shows a friend her flower cakes.
  Plants: Ermengarde's dwale berries (the Eastwold), then the root, Rohese's orchid tubers (Rushmere
  Fen), Wido's ghostlight caps and Aldwin's fern seed (both by night), Robin's yew berries, Mariot's
  witchwood twig, Cecilia's slippery elm bark, Tostig's shore crabs, Wulfwynn's fat-hen seed, Ansel's
  corncockle seed, Benedict's cherry gum, Agnes's chequers, Aelred's snow gentians from the basin in the Crowns (7, and a
  master forager), Roland's brimstone from the dragon's gate, or the deeps below it (6, and a practised forager).
- **The sewers**, down the grate on the river front (`ald_grate`): endless, and never the same twice. Why is what
  people disagree on: a curse (Peter), the tide (Leofgar), rats (Dodda), magic left running (Wido). The truth, that Aldwin reads
  off a stone on level 30 and the seal on level 50: whoever built the Old Works, before the city and before the dwarves of the
  Greyfells, dug down to something in the water, and set the stones walking so that it should never learn the way up. The
  Warden keeps that lock, and there is always another (`old_works_read` once told). Fulk, Dodda, Peter and
  Jordan remark on how deep the player has been (10, 25, 50). The quests are in [quests.md](quests.md).
- **Standing empty**: Heron House at the end of the High Street, the counting-house of Dame Isabel's
  late husband Captain Geoffrey, named for his ship; she sells it ([company.md](company.md)).

## Gullhaven

The fishing village at the end of the Salt Road, south-west of Ashford (`maps/gullhaven.toml`,
placed by hand; `int_gull_*`). 16 people in `src/people/gullhaven/`. The Salt Road comes into the
square from the east, past Wilfred's cottage, and the Saltwood path from the west; Bryce's cottage
stands east of the Gull, its door to the harbour.

- **The Gull** (Ragna, Edwin's sister; her son Haldor serves, and has the bar all night): fish stew.
- **Trade**: Thora sells the catch from her door and buys fish; Godfrey's chandlery; Mother Agatha
  the herbwife (cures; buys herbs and shore goods; tells a friend the signs of mind and warding);
  Osmund's boatyard (tackle; buys timber), where his daughter Ysolde makes nets.
- **Folk**: Ulf the fisherman (Hereward's brother) and his boy Ketil, old Aelfwine, Hugh the salter,
  Bryce the harbourmaster and Matilda, Wilfred the shepherd and his daughter Rose.
- **Quests**: Bryce's goblins on the Saltwood coast, Thora's sea pinks (thrift grows only on the
  downs above), Ulf's spiders in the deep Saltwood, Wilfred's wolf pair, Osmund's keel timber,
  Lettice's moonwort (on the downs, by night), Ysolde's pine resin (`gullhaven_waystone`).
- **Standing empty**: the net loft by Hugh's shack, his drowned brother's; Hugh sells it
  ([company.md](company.md)).

## The country between (`src/people/country/`)

- **The shore of Grey Lake** (`vale_01`): a cottage (`int_player_home`, once old Thurkil
  the fisher's, now gone to Ashford), locked until the player buys it from Aldous in Millbrook
  ([company.md](company.md)). The chest by the bed holds the
  recipes Thurkil left (`CHEST_CONTENTS.home_chest`: Fish in Leaves, Dandelion Pottage, Purging);
  smoke racks and a jetty outside.
- **The charcoal burners** in Greystone Pines (`vale_02`): Cynric (clamps by night) and Leofrun (by
  day); charcoal and firewood.
- **The empty huts**: five lone huts nobody lives in, each with a chest its owner gave up, and someone who tells why.
  Snell the wildfowler, who could not net another goose (`fowler_hut`; Bram in Millbrook). Tovi the peat-cutter, driven out by
  the fen and a toad (`peat_hut`; Leof in Ashford). Thorold the poacher, gone after a white hart four years since
  (`trapper_hut`; Wybert in Hillcrest). Goda, who sought silver at Glasswater and took ship (`silver_hut`; Hubert in
  Aldermouth). Cenric the beacon-keeper, who burned his own furniture to keep the light (`beacon_hut`; Aelfwine in Gullhaven).
- **Who tells of the small caves**: Wilfred (the Downs Cave), Leofwine (the Chalk Cave), Oswy (the Root Cave), Hugh (the
  Shore Cave).
- **The Holly Bush** (`hollin_wood`, on the Hill Road), a wayside inn: Wigmund (up all night),
  Aediva the cook (who minds it in the morning), their boy Tibbe.
- **The hermitage** on Gull Point: Brother Cuthwin keeps Saint Brannoc's well; blesses travellers
  (a full mend) and tells a friend the signs of warding and vigour.
- **The swineherd** in the Saltwood: Huna (sells pork) and his mother Wynflaed (wants saltcaps).
- **The herb-gatherer's hut** on the grass under the Greyfells, above Millbrook (`greyfells`, `int_herb_hut`): Mildrith
  gathers moss, lichen and salt off the mountains; sells them and her recipes, buys herbs, tells what stone
  is good for in the pot and where each range's own plant grows.
- **Travellers** on rounds: Hick the tinker (eight days: Millbrook, Ashford, Gullhaven twice,
  Ashford, the Holly Bush, Hillcrest, Ashford; buys anything cheaply), Dudda the wool-carter (four
  days, Hillcrest–Ashford by the Holly Bush), Wenlock the palmer (six days, Millbrook to Gull Point
  and back).
- **Quests** in the country, each for a plant found in one place, or only at some hours: Leofrun's
  cloudberries from Pine Marsh, Wynflaed's saltcaps, Dudda's truelove berry from Hollin Wood (for
  Merewyn of Hillcrest), Wenlock's dewmoss (picked at dawn),
  Mildrith's mountain pansies from the Greyfells. And her herbal, that the goblins of the Sea Burrows had with her
  basket (`herbal`; 5; a strong mending recipe). And one to carry a question: Tibbe's, to Wybert (`foresters_boy`).
- **Visits**: Elgiva rides with Dudda to her daughter Sabine in Ashford three days in eight; Ulf
  spends one day in seven with Hereward in Ashford.

## Who would work for you

Townsfolk who will come and work for the player's company ([people.md](people.md), Townsfolk who work for you),
once they like the player a little:

| Town | At any time | Once their quest is done |
|---|---|---|
| Millbrook | Kit (child) | Tom (the horn) |
| Ashford | Tobin (child), Edwy | |
| Gullhaven | Ketil (child), Rose | Ulf (the Saltwood webs): the fisherman |
| Hillcrest | Ivo (child), Odo, Lucy | |
| Aldermouth | Jordan and Cerdic (children), Juetta | Sweyn (the north ogre): a fisherman; Edda (the bear) |
