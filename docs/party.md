# Party (`src/party.ts`)

Some people travel with you. Nobody joins unasked: they offer, or you ask, and they come only if
you agree there (the `join` effect). Some come for good, some until a quest is done. In the
Millbrook Arms, Tom (Maud's son) joins for Annot's horn quest and goes home after (later, if he
likes you, for the company), and Rafe the sellsword hires out by the day.

- **Following and fighting** (`CompanionBrain` in `ai.ts`): a few steps behind, through exits and
  doors; they fight whatever is hostile near you or them, or what you attack, and sneak when you do.
  Badly hurt (below `BADLY_HURT`, until somewhat better), they back off from every foe near,
  toward you where they can, and fight only if cornered; a bow they go on using from a distance.
- **Orders** (`ORDERS` in `party.ts`, `MemberState.order`): on the Party page each is told what to do in a fight, until told
  otherwise. As they see fit (what is described here); attack my target (whoever you are sent at or last hurt, `Game.focus`;
  others only when upon them); close in (blade in hand); keep at range (bow or spells, giving ground); stay back (6 m from every foe,
  shooting or casting only from there); see to the wounded (as stay back, healing anyone under 80% and casting nothing else; only for
  those who know a healing spell); flee (10 m from every foe, fighting only if cornered). Badly hurt, they back off whatever they were told.
- **Skills** (`CompanionDef.skills`, `schools`, `spells`, `me`): what they can do when first met.
  They count in their fighting as the player's do, and grow the same way (`train` in
  `src/hiring.ts` never takes away what was learned on the road).
- **Trades**: someone within 10 m who is better than you at foraging, woodcutting, butchery,
  skinning, cooking or brewing lends a hand: the work is done at their level, even if you were never taught it
  (`Trades.level`). The tool is yours, and both of you get the practice. Fishing and Trading are yours alone.
- **Magic** (`src/membermagic.ts` chooses, `memberCast` in `game.ts` casts): they heal you and each
  other in and out of fights, put on a ward before a hard one, and otherwise cast whatever does most
  for its ME, never where it would strike a bystander. Whoever is better at magic than with the
  weapon in hand keeps their distance; out of ME, they fight with the weapon. Their ME comes back
  as yours does. Rafe knows Mend.
- **Death** is for good: a member killed is dead (`Memory.dead`, and `Memory.fell` for one who
  died travelling with you), and the Party tab says where the body lies. It stays there with
  what you lent them (`People.bodies`), through saves and journeys, until you click it to take that. What
  was their own stays on them; with nothing lent, there is no body to go back for.
  - **Wergild**: the death-fee agreed when they signed on, with any wages owing, is then owed
    (`People.wergilds`) to their family (`kin`), or with none to the keeper of the inn they hired
    out from (`inn`). It is paid in full, in conversation (the `wergild` effect). Until then
    nobody paid who hires out from that inn signs on (the `barred` condition). The Party tab
    lists what is owed. Tom comes unpaid and has none.
  - Those who knew them think less of you (`mourned`), and can say so (the `dead`, `alive` and
    `fell` conditions): Maud and Annot have words for Tom.
  - A quest that can't go on without them fails: `docs/quests.md`.
- **Gear**: drawn in what they wear and their own colours (`companion.look`: hair, skin, cape,
  blanket), fighting with its stats like you (a `Hero` kit in `People.kits`). Their `looks.kind`
  names their sheet, any of the `adventurer` kinds: the explorer's own, and five of other builds
  with the same animations and gear layers (`sprite_generator/README.md`, People for hire), so any
  gear shows on anyone. A sheet loads only once someone who uses it comes. They eat and
  drink from their bags when hurt, a potion in a fight, and use cures when ailing.
- **Equip and Arrows** (`Hero.ready`, `Hero.arrows`; the same for the player's company): four squares each on their
  sheet, as the player has. All in them is lent.
  - **Equip** holds main-hand things they take up by themselves. In a fight (`Hero.armFor`, `takeArms` in
    `src/membermagic.ts`) it is a bow, or a charged staff or wand, for foes further off and a blade for those at close
    quarters (`BLADE_AT`, `BOW_AT` in `ai.ts`): what they hold if it is of that sort, else the best of that sort in the
    squares. A shield is slung while a bow is out. The fight over, they hold what they did. Who fights by magic
    doesn't change weapons. What is taken up is `Hero.drawn`, and `Hero.gear` is what they wear with it in hand: rules
    about fighting and looks read `gear`, not `worn`.
  - **Arrows**: their bow shoots the first square first. They gather most up again (`ARROW_SPENT` in
    `src/data/combat.ts` is the share lost), and with none they shoot plain ones of their own, without end.
- **The Party tab**: each member's health, ME, skills, mood, terms and what you owe, and the box
  to pay wages automatically.
  **Gear & bag**, or "Let's see to your gear and your bag." in conversation, shows their character sheet beside your bag
  (within 6 m, and not while those they are out with are fighting): click your item to give one (Shift: the stack), theirs to
  take one, drag to change what they wear; better gear is put on at once, and other weapons, tools and arrows
  go in their Equip and Arrows squares while there is room. **Part ways** (after a yes/no) sends them home, to be found there again
  (someone made up, at their inn).
- **Mood** is their opinion of you. Gifts (in conversation), wages paid and fights won raise
  it; late wages lower it. Below −10 they grumble; at −30 they leave. Leave
  owing them and they want paying before anything else.
- **Hiring** costs their own fee, which covers the day they join; nothing for their gear. They say the
  sign-up fee, the daily wage and the death-fee together before you agree; under the answer that
  signs them on, the conversation box shows their level, skills, spells, own gear and terms. Someone not
  `paid` (Tom) comes for nothing.
- **Rates** (`rates` in `src/hiring.ts`, numbers in `src/data/hiring.ts`): the wage is worked out
  from level, skills, schools and spells, experts asking far more than beginners (about a tenth of what
  a player as good takes in a day), and varies
  from person to person (or by their own `ask`). The fee and wergild follow from the wage. What was agreed
  on signing (`MemberState.wage`, `wergild`) holds until they leave; having learned more by then,
  they ask more the next time.
- **Their own and what you lend** (`src/fitting.ts`, the same for the player's company): what they come
  wearing is their own (`Hero.fixed`, marked with a lock) and can't be taken off them. It is little: a fighter's
  weapon and a piece or more of armour by rank, others' plain clothes, and never anything in the bag.
  Everything else is yours to give, and moving it changes nothing in how they feel.
  - **Bettering their own**: only something better for them (`Hero.worth`) can take the place of their own, after
    a warning. It is then theirs for good, and the old piece comes to your bag. A two-handed weapon can't
    push out a shield of their own.
  - **Leaving**, for any reason, they keep their own and hand back all you lent them (your bag never
    fills). Hired again, they come with the same. Anyone who has left has the flag `served`.
- **Pay** is a flat wage in copper a day, with no share of the loot. It falls due as each game day
  ends (midnight by the clock; slept through, they ask on waking).
  - **Pay wages automatically each day** (Party tab, on at first, `People.autoPay`): paid from the
    purse in full as it falls due, or as soon as the purse runs to it.
  - Otherwise they ask for it: once no foe is within 15 m and nothing else is open, they start the
    conversation at their `dues` node ("Rafe wants a word"). Pay (what the purse holds, the oldest
    day first), promise (`wait`: they say no more that day, for a little goodwill, more each time),
    or let them go. Walking off costs goodwill and they ask again in two minutes. You can also pay
    from the tab. A conversation someone else starts waits for held keys to be released
    (`startTalk(npc, from)`).
  - Unpaid, they complain, whatever they think of you. A day late they give a last warning
    (`dues_last`); two days late (`LEAVE_LATE`) they leave unhappy. A promise doesn't put that off.
  - What you owe someone who has left is kept (`Memory.debt`, their flag `unpaid`): `{owed}`, the
    `owed` condition and `pay` work on it, so their conversation can ask for it.

## People for hire

Besides those written by hand, people for hire are made up as they are needed (`makeStranger` in
`src/strangers.ts`, from the lists in `src/data/hirelings.ts`): a build and colours, a name, an age,
where they come from, a calling (farmhand, sellsword, hunter, hedge-wizard, healer, cook, pedlar, fisher...), a rank at it
(`RANKS`: green, able, seasoned, master), a temper, and from those their level, skills, spells, gear
(`pieces` of armour by rank, `PLAIN_PIECES` of clothing for the trades) and terms. Rank is drawn first, by how common each is at the inn, then a calling. Their sheet, name
and calling fit their age.

- **They are people like any other**: `strangerDef` makes a `PersonDef` of one, and `personOf`
  (`src/people/index.ts`) finds one by id. Use it, not `PEOPLE[id]`, wherever an id might be
  theirs, or someone's day is wanted (the company may have given them another); loops over `PEOPLE` are over those written by hand. So the party, conversations, gifts,
  the almanac, bodies and wergild treat them all alike. Their wergild goes to the keeper of the inn
  they hire out from (`INNS`), who takes it through the answers in `src/people/inn.ts`.
- **What they say** is one shared conversation (`hirelingTalk` in `src/people/hireling.ts`): the
  voice is their temper's (`VOICES`), and what they tell of themselves their calling's (`TALES`).
  A new temper or calling needs its lines there. Five callings live by a trade and fight only if they must:
  cook, brewer, pedlar (Trading), fisher and forager, for the player's company above all.
- **Saving**: what was drawn is kept in `People.strangers`, so someone met stays who they were when
  the lists change. Once they have moved on, those you never talked with, hired or struck are
  forgotten, almanac entry and all (`People.forget`); the others stay in the almanac.
- **To try some out**: on the dev server F4 brings four round you (`Game.addStranger`), and
  `game.callStrangers(6, { rank: "master", calling: "healer" })` in the console chooses. They go
  when you leave the map.

### Visitors at the inns (`src/visitors.ts`, `INNS` and `STAYS` in `src/data/hirelings.ts`)

That is where they are found. Each of the six inns has three places for visitors, a seat, a bed and
somewhere to walk that nobody else's day uses, and each place is held by one person for hire. Two more
(`kept`) stay empty but for those who answer the player's notices ([company.md](company.md), Notices).

- **Coming and going**: they stay one to seven nights, and set out of a morning; the next one comes
  one afternoon soon after, as they do when someone is hired or killed. It is worked out from the
  clock alone (`tendVisitors`, as days are looked at), so it goes on while you are away or asleep,
  and is saved, unmet visitors and all.
- **Their day** (`visitorDay`) is an ordinary one (`docs/people.md`): in their seat but for a turn
  about the town, each place's at another hour, and in bed at night. `PersonDef.day` is there only
  while they have a place, so loops over people's days go over `folk()`, not `PEOPLE`.
- **Who comes** is each inn's `ranks` and `callings`: beginners at Millbrook, the skilled and dear
  in Aldermouth, hunters at Hillcrest, fishers at Gullhaven, pedlars at the Holly Bush.
- **Leaving the party** alive, they make for the inn they hired out from (`backToInn`): at once from
  the same town, else after some hours on the road. They stay a few days, in a stranger's place if
  all are taken, and can be hired again; then they move on for good. Whoever walked out on you
  (`left_unhappy`) is there too, but won't sign on again. (Rafe, who lives at the Arms, can still be
  won round.)
- **Working for the player's company** instead of travelling is asked of the same people, in the same
  conversation: [company.md](company.md), The people. Temper and rank also say how far they are to be counted on there
  (`steady`; Character, in the same doc); in the party they always do as they should.
- **Asking**: every innkeeper says who is staying and wants work, what they ask, and where they are
  now (`lodgersOption` and `lodgersNode` in `src/people/inn.ts`; `{lodgers}`, the `lodgers`
  condition).

A new inn needs an entry in `INNS`, the five seats and beds in its maps, and `lodgers` lines for
its keeper.

`npm run maps` checks some of every calling and rank as it does everyone else, and that no name in
the lists is already someone's.

## Writing a companion

Give the person a `companion` definition (looks, with `hose` and `shoes` for legs and feet with nothing on,
level, what they wear of their own (`worn`), skills and spells, whether they are `paid`, who their wergild goes to (`kin`, `inn`), who mourns them, pride, and lines for each occasion), `looks: { kind: "adventurer" }` (or another build) and a day; use the `join`, `leave`, `pay` and
`wait` effects and the `party`, `room` and `owed` conditions in their conversation. An
answer that does `join` shows the fee after its words and takes it; their lines say the terms with
`{fee}`, `{gear}` (what is their own), `{skills}`, `{wage}` and `{wergild}`, never as
written numbers. Whoever is owed a wergild needs an answer that does `wergild`; in their lines
`{wergild}` is the sum and `{fallen}` who it is for. Anyone else's line that speaks of them as
living needs a variant for when they are dead. Once they are in the party an answer should open their gear (`SEE_GEAR` in `src/people/work.ts`, the `fit`
effect). Anyone with a wage needs a `dues` node, and should have a `dues_last`.
`npm run maps` checks that anyone who joins has a companion definition, real kit, spells they
can cast, a `dues` node where needed, and someone to take the wergild.
