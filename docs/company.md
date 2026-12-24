# The company

The player can buy buildings, take people on to work from them, and send those out to forage,
fish and cut wood. Ideas not built yet are in [design/odos_todo.md](design/odos_todo.md) (Company ideas).
The code is `src/company/`, the lists `src/data/company.ts`.

## Buildings

- **What is for sale** is `BUILDINGS`: one in every town and the cottage on Grey Lake, with its map,
  rooms, door flag, seller, price and bunks. Where each stands: [world.md](world.md).
- **Buying**: each has a seller, who has an answer with the `building` effect
  ([people.md](people.md)). It takes the price, makes the building the player's
  (`People.company`, `Company.buy`) and sets its flag, which its door needs. Until then the door is
  locked and says who to ask. An innkeeper in each town knows which house stands empty.
- **Sleeping**: the bed `owner_bed` is the player's. Bunks (`bunk_1` and on) are for employees, one
  each, so their number is how many the building holds. The player can't sleep in them.
- **The store**: each building has one chest, which opens its store and holds any
  number of things. It is kept as a count by item and shown as squares that scroll, always with a
  free row. What the chest held before, and any other that has stood in the
  building (`Chests.on`), joins the store when the chest or the desk is opened. The chest can
  be moved about ([player.md](player.md)).
- **Things to work at** (`src/data/fixtures.ts`): an item with `fixture` can be set up in a building of the player's: "Set it up…" in the
  bag's menu, then a click where it goes (R turns it). It must stand clear, off doorways and places people use, and leave a way
  to the doors, beds, desk, chest and everything else set up (`Game.shutsOff`). A click opens its window (`src/workshop.ts`), which has Move
  it and Take it down. Kept by map in `Chests.fixtures` and added after the map's own props when the room loads, so those keep their numbers.
  Leave a clear corner of about 1.5 m for one in every building for sale.
- **The till**: each building holds money too, put in and taken out at its desk.

### Moving furniture (`src/furnish.ts`)

- **How**: "Move the furniture" on the desk's Overview, or B in any room of the player's, upstairs too (`Game.furnish`). A click picks a piece up and the
  next sets it down, anywhere in the room; R turns it, a right click leaves it; B or Esc ends it.
- **What**: everything in the room, things to work at too, but walls and what is in `HOUSE_FIXED` (`src/data/company.ts`: stairs, windows). Hearths and
  hangings go along the two far walls and turn to them; rugs lie anywhere. A thing too near another goes to the nearest place it fits (`Game.placeFor`).
- **What stops it**: something in the way, a doorway, a stairhead, or shutting off a door, a bed, the desk, the chest, a thing to work at or a
  place people use (`Game.shutsOff`, over the floor that can be walked: `floorFrom`).
- **People's places go with it** (`Piece.holds`): beds, seats, and where someone stands before a hearth or a counter. Whoever is in or on it goes too
  (`Living.refurnished`). Those at a table turn to face one if theirs was moved (`settleSpots`). Read `Region.spots` and `Region.faces`, not the map's data.
- **Saved** with the chests (`Chests.move`), by map and the piece's id, or its asset and which of them it is in the room's list (`Piece.key`).

### Improving a building (`src/company/works.ts`)

- **Who does it** is `BUILDERS` (`src/data/company.ts`): Jocelyn, Warin, Brand, Oswy and Eadric between them make a building
  larger, put in beds, and bring and set up things to work at. Each of these is sold by three people in three towns or more
  (the census checks). Prices and days: `WORKS`, and `larger` in `BUILDINGS`. A builder needs no skill of the player's for a
  thing to work at, and asks more for it than the craft's teacher, who only hands it over ([skills.md](skills.md)).
- **How it goes**: the answer with the `improve` effect takes the price and notes the work in `Owned.works`. It is done when its days
  are up and the player is not in that building (`Game.tendWorks`), with a `built` alert. The desk's Overview shows what is under way.
- **Larger**: each room has a second map, `<room>_larger`, with `larger = "<room>"`. It is loaded in the room's place and goes by its
  name (`roomFile`, `Game.roomsChanged`), so what is kept by map and spot goes on as it was. The outside stays the same.
- **Beds**: `beds` in `BUILDINGS` is how many more there is room for, as bought (`now`) and in all once larger. A room's map has every one of
  them, and those not bought are left out as it loads (`roomAsBuilt`). `Company.bunks` is how many a building sleeps: use it, not
  `BuildingDef.bunks`, for a building the player owns.
- **Coming in afterwards** (`Game.settleRoom`): what was brought is set up on the ground floor, back to a far wall if it can be. What the player had set up or moved
  where something new stands, or shuts something off, is moved: furniture back to where the house has it, if it can be. What there is no room for goes in the store.

## The people

An **employee** (`Company.employees`, rules in `src/company/staff.ts`) is someone who works for the player from one
building: its bunk is their bed, its till pays them, its store equips them. Nobody is in the party
and the company at once. Numbers are in `COMPANY` (`src/data/company.ts`).

- **Taking someone on**: anyone made up for hire ([party.md](party.md)) has an answer for it wherever
  a bunk is free (the `employer` condition), then one for each building with room (`bunk`; `bunkOptions`
  in `src/people/work.ts`), and the
  `employ` effect signs them on. It costs nothing. A death-fee owed at their inn bars it, as for the
  party, and so does having walked out on the player. Their place at the inn is free again.
- **What they ask** is `rates` with `company` set: as in the party, but fishing and Trading are paid for
  too (`PAY.unpaidCompany`), and a little more for the place (`PAY.company`). The wage agreed holds until the
  player raises it, or grants them what they ask (below).
- **Gear**: what is their own and what is lent them goes as in the party ([party.md](party.md), Their own and
  what you lend). Townsfolk have `COMPANY.clothes`. At a desk, things come from their building's store and go
  back to it; face to face ("Let's see to your gear and your bag.", wherever they are met), from the player's bag and
  back to it. Out at work, the same window shows the pack those out together share (`Fitting.pack`, `Outing.pack`)
  and what is in their purse: things can be taken from the pack and put in it. What is put in goes with them as if they had come by it,
  to be sold or brought home. Their Equip and Arrows squares work as in the party, in fights and hunts worked out too
  (a hunt is shot with whichever weapon does it best). A fisher brings no rod, and nobody brings potions: those must be found for them.
- **Pay** falls due at `COMPANY.payHour` each day, from their building's till. With the box on the People
  page ticked (`Company.topUp`), what a till lacks comes from the other tills, then the purse. Money put
  in later pays what is owed at once. Unpaid, they mind more each day, and after `LEAVE_LATE` more
  they go, with a warning the day before. A day they did not turn up for is not paid.
- **Leaving**: let go, fed up or gone to the party, all they were lent goes to the store (to the player's bag, if
  they join the party), and they are remembered for what they are owed. They go back to their inn (`backToInn`). Moving
  between company and party is by talking; joining the party costs what it always does.
- **Dying**: for good, as a companion, with the same wergild. What they were lent goes back to the store.

### Notices (`src/company/notices.ts`)

A notice is posted at an inn from the desk's Hiring page: how many people, which skills and from what
level, the most the player will pay, and for how many days, at so much a day (`COMPANY.notices`). An inn has
one of the player's at a time.

- **Each afternoon it may bring someone**, likelier the better the pay is beside `goingRate`: what the
  middle one of some people made up to ask it would want. While a wergild is owed at the inn nobody comes.
- **Who comes** is made up as at the inns (`makeStranger`, `aim`), of any calling and with its usual skills, and has each
  skill asked for at that level or better. Callings that have the skill answer more often, and the rank is one that can be
  that good. Some ask a little more than was offered.
- **Nobody is there before they come.** They then have one of the inn's two places `kept` for them (`INNS`),
  and are visitors like any other ([party.md](party.md)) for a few nights. Taken on, from the desk or in
  person (the `applicant` condition gives them another first line), they are one fewer for the notice to find.
- What the innkeeper says of one at the desk is their temper's (`TEMPERS`, `word`).

### Townsfolk

A chosen few townsfolk would work for the player too, if they like them and, for some, once their quest is
done: those with a `work` definition. Writing one: [people.md](people.md), Townsfolk who work for you.

- They are no one's companion until they are taken on. From then on `personOf` gives them a `companion`
  definition made from `work` (`workerDef`, `src/hiring.ts`), so all that deals with employees treats them as any other.
- **They look the same.** Adults are drawn from a sheet of their own clothes that also has what they hold
  (`ARMED`), in their own colour variant; armour protects them and isn't drawn (`CompanionDef.plain`).
  `Living.recast` changes one for the other where they stand.
- **Children** keep their sheet. They forage, carry, buy and sell; any other work they are too young for
  (`unable`), they run from any fight, and are never killed, so there is no wergild for them.
- Let go, or fed up, they go back to their own day.

### Their day

**Their day** comes from the company: `companyDay` (`src/company/days.ts`) gives each bunk a seat of its
own (`seats`), a place to stand and one to walk to (`stands`, `walks`), at the hours in `IDLE_HOURS`.
`personOf` and `folk` (`src/people/index.ts`) put it in place of the person's own, and are the one place
that settles whose day it is: never read `day` from `PEOPLE` for someone who could be employed. Someone
who is out has no day (`dayGiven` is null): the ledger says where they are
until they are home (In sight, below).

## Character

How far someone is to be counted on (`src/company/character.ts`; the numbers are `COMPANY.character`, and `steady`
for each rank and temper in `src/data/hirelings.ts`).

- **Steadiness**, from 0 to 1, comes of their rank, their temper, something of their own, and their opinion of the
  player. The player sees it only in words, on the People page, once they have been out a few days, beside their
  record: how often they were late, slack or absent, or lost heart.
- **Each morning** that people set out from home settles it for each of them (`morning`): most often nothing; or they
  are late, and the others wait; or slack, and do less all day; or do not turn up, and are not paid. The chance is seeded by
  person and day, like all of the ledger's.
- **Losing heart** (`Danger.unnerved`): before a fight, the less steady and the worse the odds, the likelier someone runs
  while the others stand. If nobody stands, all of them have run.
- **Mood** is their opinion of the player. Up: pay on time, a raise. Down: pay late, a death, too little sleep, a
  night in the open for want of money, meeting foes with no weapon, a raise refused. Those with less than
  `COMPANY.sleep` hours behind them are slow the next day, too.
- **Quitting**: an unhappy one (`unhappy`) says so, as an alert, and from the next evening may go, the sooner the less steady they
  are. Cheered up in time, they stay. One who is out sees the day through first and hands in their gear.
- **Asking for more**: every so often one who could get a good deal more elsewhere by now asks for it (`ask`). The desk shows
  it, with yes and no. No answer is a no.

## Schedules

A **schedule** (`Company.plans`, shapes and rules in `src/company/schedule.ts`) is one or more days, which then
repeat, each a list of steps. Each employee keeps one of their own (`Employee.plan`), or none, and stays at home. Any
number of people can keep the same one.

- **Going together**: people of one building who keep the same schedule set out together, however many they are, unless
  one is told to go alone (`Employee.alone`; a tick on their page, on at first). Whoever is at home waits for the rest
  of them who are still away (`Company.awaits`).
- **An outing** (`Company.outings`, `Outing`) is those who set out together, or the one who did, from setting out until they are home,
  with one pack, as big as need be, and one purse. Nobody is in two. Home again, what is left in the pack goes in the store and
  the purse in the till (`Company.comeHome`), and the outing is no more.
- **Steps**: go to a place; forage, fish or cut wood about a place until an hour; brew or cook; pick up goods and
  money at a building of the player's, or drop them off; buy from a shopkeeper, or sell to one; wait; rest.
  Every day ends with a rest: at home, in another building of theirs, at an inn or in a camp. A building in a step can be "where they live" (`HOME`), so that one schedule
  does for people of different buildings.
- **What to bring** (a work step's `only`, `src/company/wishes.ts`): things by name, or *wishes*, any one of which will do.
  Foragers can be asked for everything recipes ask for by its kind: kind, where it grows, colour, hours, scarcity,
  what the kitchen calls it. A new sort of recipe slot or dish need should have its wish there. Fishers are told which fish
  to keep, and where they should sooner cast (`haunt:`, the haunts of [skills.md](skills.md)): they make do with other water if there is none such.
- **Times**: they go to a step's place as soon as the one before is done, and begin no earlier than
  the step's `from`; only at a "go" do they wait first and set off at it. Work ends at its `until`, or when there is
  no more to be had. A day begins at `COMPANY.dayStart`, or sooner if its first step says so (`dayBegins`).
- **What goes wrong** is noted in the report, and they go on with the next step: nobody who can do the work
  or has the tool for it (a rod, in their Equip squares or bag, which they take up to fish, so they can hold a weapon too; any axe), no way there, or too late to be there before it ends.
- **Changes** to a schedule take effect from the next morning: the day under way goes on as it was (`Shift.steps`).
  Someone given another schedule, or told to go alone, while they are away for the night leaves the others in the morning and
  goes home before they begin on it. Nobody who is out can be given gear from a desk, asked there for it back, or moved; they
  can be let go, and the last of an outing to go leaves what it carried in the store.

**The ledger** (`src/company/ledger.ts`) works out what people do from the clock alone, with none of their
maps loaded:

- Each outing has its own clock (`Outing.at`), and so has each one at home (`Employee.at`). `tend(clock)` has whoever is furthest behind do their next small thing
  (one plant, one cast, one load of wood, one way walked) until all have caught up. The clock may creep or leap:
  a week by sleeping, by waiting or at one go gives the same to the last root. Keep it so: no `Math.random`
  and no `game.rng` there, only the seeds from outing, day and count, and nothing that depends on when `tend` is called.
- `Game.tendCompany` runs it in turn with the wages (`Staff.due`), every frame and after a night's sleep.
- An outing whose map's work data is not here yet waits, and catches up. So plants grow back and water fills only
  up to whoever is furthest behind (`Ledger.settled`).
- **Work** goes by the player's own rules at each one's level, and each practises by it. What they get done in the time is
  scaled by `COMPANY.rates` (for foragers only the gathering: they walk between plants at `COMPANY.pace`). Plants they pick are the real ones, gone for the player too, and the last
  `COMPANY.leave` of a patch is left. A forager picks whatever a plant gives that day, so people sent for
  roots bring some seeds too; what is not wanted only makes a plant less worth going to. Fish not wanted are put back.
- **Fishing from the shore** (`Ledger.shore`): they cast from any shore within the step's circle, whatever water it is on and
  whichever map it lies over, first where the water is like what was asked for. With no shore in the circle they go to the nearest. They go straight to the
  water's edge (`Ledger.ground`), and wait there if it is too early to begin.
- **At the pot** (`brew`, `cook`): one or more things from the player's journal, in a building of theirs, until so many of each are made
  or there is nothing left to make them of; they make what there is least of so far. Or any recipe the player knows, what is worth
  most first, and so many in all. "As many as they can" goes on until the hour given, or else until bedtime (`potsEnd`), which leaves
  them `COMPANY.sleep` hours. No pot is begun that would not be done in time. They use what they carry, then the store, but for what is to be left
  in it (`keep`), and carry what they make. Whoever of them is best at it stands over the pot, at their level
  (`craft`), and learns by it. A pot takes longer the more what it makes is worth (`COMPANY.pot`), and less with practice (`PACE`).
- **Where to work** (`goodSpot`, for new schedules): where there is most for the walk, away from fierce bands; for a hunt, the
  game worth most (`Danger.goodHunt`), over a wider ring (`COMPANY.range.hunt`).
- **Trade** (`buy`, `sell`): by the same sums as the player's (`Market`, [people.md](people.md), Shops), and the same
  stock: forty hares sold to the butcher bring down what he pays the player, until it wears off. The best trader
  of them does the talking, at their own Trading, to a shopkeeper who neither likes nor dislikes them: the player's
  friendship gives them nothing, and wares kept for friends or offered for a reason (`opinion`, `if`) are not sold
  to them. Each thing can have a least or a most to trade it at. What they earn stays in their purse
  until a "drop off" that hands in the money.
- **Finding the shopkeeper** (`Ledger.meet`): they go where that person's day has them, home or tavern too, and wait
  `COMPANY.trade.wait` hours at most for one who is asleep. Someone dead, travelling with the player, or
  who thinks as ill of the player as `COMPANY.trade.shunned` won't be traded with.
- **Nights away** (`lodge`): an inn takes its bed price (`INNS`) a head out of the purse; without the money, or if
  the keeper hates the player, they sleep in the open. A camp, anywhere on the map, is free.
- **Ways** (`src/company/routes.ts`): the shortest chain of ways out over the island, map parts and all, then each
  map's own ground. They run at `COMPANY.pace`, slower where the ground is.
- **Reports** (`Company.reports`): what was got and what went wrong, not every step: `COMPANY.lines` a day at most, kept
  `COMPANY.reports` days; after the first `COMPANY.whole` only lines with goods and what went wrong. Foraging, fishing and
  cutting wood give a line for each one who gathered anything, with what they gathered (`Shift.each`); a hunt a line
  for each kind killed and one for each thing brought back; the pot, trades and fights their own. Walking, resting as
  planned, picking up, unloading and coming home are not written down, but a drop-off with nothing to leave is, and so
  is everything off the schedule (turning back, running, being called home). A line says who did it (`ReportLine.who`)
  when that was not everyone who set out.

**To try it out** (dev server): F7 gives the player two buildings, people with gear, and a schedule they keep
(`makeCompany` in `debug.ts`), and `game.company.skip(24)` in the console lets so many hours pass.

## Danger

People who are out meet the maps' own creatures (`src/company/danger.ts`; the tuning is `COMPANY.danger` and
`COMPANY.hunt` in `src/data/company.ts`).

- **Meeting foes**: each band whose ground a way passes has a chance to come on them, smaller on a road
  and for creatures too slow to catch people. At work they look about them every so often. Only those
  alive (`People.wild`, shared rules in `src/wilds.ts`), awake and fierce count.
- **Orders** are each one's own (their page, `Employee.orders`): fight, fight unless outmatched (the default), or run; and where
  to make for (those out together who were told different places go home). They are outmatched when too few of some trial fights are won with nobody dead. After
  running, a death, or being badly hurt, the rest of the day is off, and it is an alert.
- **Helping each other**: any others of the company's within `COMPANY.danger.help` metres come to help, together or not, whatever
  building they are of (`Danger.inReach`), but for those with a fight of their own, those on their way to safety, and those who would only run.
  The odds are judged for all of them together. What the foes had goes to the ones who met them.
- **The fight** is worked out blow by blow (`skirmish.ts`) from the real one's numbers. Where people stand
  is not worked out: `hit` stands for it. To check it, `await game.company.trial({ people: ["sellsword"],
  foes: ["wolf", "wolf"] })` in the console, on open ground, fights it both ways.
- **Hurts** (`Employee.hurt`, `Staff.health`) mend in a bed, slower in a camp, and not at work. Those below
  the share `home` stay behind.
- **Death**: those left carry home what the dead one was lent and think less of the player. With nobody left,
  the bodies lie where they fell with the pack and purse (`People.bodies`). The death-fee is owed.
- **Children** (`CompanionDef.child`) always run and are never killed: beaten, they have 1 HP left (`Character.spared`),
  their foes let them be, and they go home hurt.
- **Great beasts** (`CharacterDef.great`) and their packs are never met unless a Hunt step names them.
- **Hunting** (the Hunt step): game that runs is shot at; anything else is fought by the orders. Carcasses
  are dressed by whoever has the craft and a knife. They go for what is worth most for the time it takes and
  the chance that they bring it down (`prize`, `aim`). Hunting grounds may be indoors.
- **Quests**: what they kill counts (`People.killed`), and stays dead as long as what the player kills.

## The desk

Clicking the `company_desk` in a building of the player's opens the desk (`src/company/desk.ts`)
over the whole game view. The game waits while it is open; Esc closes it.

- **The drop-down** chooses which building is looked at, or all of them together. Any can be looked at
  from any desk, but goods and money move only in the building the player is in.
- **Overview**: what needs attention (Alerts, below) and the week's money; every building they own, with its bunks taken, till, goods and what those are worth (an item's
  `value`, not what a shop would pay), and what everyone with work is doing now.
- **Store**: the building's goods beside the bag, with one search, sort and kind for both (the bag's own
  tabs, `itemTab`), and the till. Squares of arrows equipped are not in the bag, so are not shown.
- **People**: who works there, the schedule each keeps (chosen there and then), what they are best at, their mood, steadiness, wage and what they are owed. A row
  opens a page for one of them: their work (schedule, whether they stay with others who keep it, orders, what they carry, and in
  red what neither they nor those who go with them can do of it), their character sheet beside their building's store, to dress them from it,
  fill their bag and take things back (by click or drag), pay what is owed
  from the purse, raise their wage, move them to another building, let them go. All of it works from any desk.
- **Hiring** (`src/company/hirepage.ts`): who has come about the notices, to take on or turn down; the notices
  posted, and one to write; and who is for hire at each inn whose keeper the player has talked with.
- **Schedules**: who keeps it, with a click to give it to someone or take it away; days along the top, a day's steps with their worked-out times, the chosen step's settings, and
  the map with the route and the rings worked in. A click on the map moves the chosen step there. In
  red is what can't be done; the times are the ledger's own sums (`timing`), for the most people who go together by it.
  Kinds of plant can always be asked for, things by name only once they are in the almanac, recipes once the player
  knows them, shopkeepers once the player has traded with them, and inns once they have talked with the keeper.
  New schedules begin ready-made, near the building: a day of one kind of work, a day's fishing and a sale, two
  days' trade with another town, or nothing. A recipe or shop nobody knows yet is left to choose.
- **Reports** (`src/company/reportpage.ts`): money and goods by day, by who went or by building, over a span of days, with the stock on
  hand; and what people did, day by day, all of them or one: when, who and what.
- Schedules, and the work part of People, are `src/company/planpages.ts`; the map is the book's (`IslandMap.drawWith`).

## Alerts and the books

`src/company/report.ts`.

- **Alerts** (`Company.alerts`, put there by `Company.tell`): someone dead, gone or thinking of it, wages unpaid, people
  driven home, a step of a schedule that could not be kept, someone who did not turn up, an answer to a notice, nothing
  left to gather, a quest's hunt done. They wait at the desk `COMPANY.alerts.days` days or until they are ticked off. What went wrong
  every day the same is one alert.
- **What is simply so** is not stored but worked out when the desk is looked at (`ReportPage.standing`): a till too low for the next wages,
  a raise asked for, someone too hurt to go out, people with no schedule, people waiting at an inn.
- Each has links to where it is seen to: the report, their orders, the schedule, the person's page, the till.
- **Away from the desk**, the gravest that is new shows as one line on screen of an evening, with how many
  more there are (`Company.news`, `Game.tendNews`): at most one a day, and never in a fight or a conversation. Small things
  (`QUIET`) only show at the desk. Nothing else of the company's says a line on screen by itself: use `tell`.
- **The books** (`Company.books`): a page a day for each outing, and one for each building's own costs (wages, notices). Money
  in and out, and the worth of goods got and gone. Whatever moves an outing's money or goods must `enter` it. Pages older
  than the reports are added into `Company.totals`, by building.

## Balance

`npm run companystats` (`tools/companystats.ts`) works out what people make over a month in every town, for each kind of
work and rank, by the real ledger with nothing drawn: what each brings in for every copper of wages. There is no
fixed target for wages; what each work and town brings in varies, and is tuned by hand as needed. A building should
pay for itself in three to five weeks. Run it after changing wages, `COMPANY.rates`, `COMPANY.pot`, prices, shops, recipes
or where things grow.

- Its options (one town, one kind of work, days, `--size` for the save...) are in
  [architecture.md](architecture.md#stats-tools).
- With `--size`, a company should stay under 60 KB of save.
- What suits a town differs, and is meant to: there is little to cut or hunt right by Gullhaven, and nobody in
  Millbrook buys fish. Brewing pays best, for one who knows the best recipes. A pedlar needs a guard on the road and
  goods for both ways.

## In sight

Near the player those who are out are seen: real people who walk the road, work, sit in camp, fight and can be spoken to.

- **The ledger stays in charge.** `whereabouts(ledger, outing, clock)` (`src/company/whereabouts.ts`) says where each
  of an outing is and what they do at an hour. `Live` (`src/company/live.ts`) gives each one on a live map, or in the
  room the player is in, an errand there, and their `WorkerBrain` (`src/ai.ts`) carries it out. They never change
  what the ledger has worked out, so a day comes out the same watched or not, but for fights and for what the player does.
- **Coming and going.** They come into sight by a door or a way off the live maps, or from a place off the screen,
  and leave the same way. Those more than `LOST` metres behind with nobody looking are put where they should be,
  as everyone is after the clock leaps (a sleep). Coming home, they go back to their own day.
- **Work** goes at the ledger's times: a plant goes when the one kneeling at it is done (`picked`), not before.
- **Fights are the exception**: one that comes about in sight is fought for real (`Outing.fight`), and the ledger
  waits for it. Foes that come up to them join in, whatever chance has to say. Each outing in it has
  a `Fray`, with the same `lead` for all who came to help the same one. When it ends, its hours, hurts
  and dead go into the day. If the player leaves (another map, a loaded save), the rest of it is worked out
  from where it stood (`Danger.finish`). Creatures go for them as they do for the player's side.
- **Their kills** give the player the quest count and no XP or loot: what the dead had goes in the outing's pack.
- **Talking** to one on the road: what they are doing, what they carry, and "go home", which ends their day (`Ledger.recall`).
- **On the island map** each outing has a blue badge, red in a fight, with their names and errand on hover.

## Adding a building

1. Place it on its map with an `id`, and a door with `needs = "bought_<id>"` and a `shut` line that
   says who to ask. In a town laid out by `tools/town_layout.py`, the line goes in its `FOR_SALE`.
2. Write its rooms (`int_<id>`, and `int_<id>_upper` with the bunks if it has two storeys) by the
   list in `maps/MAPMAKING.md` §6, with the `owner_bed`, the bunks, the `company_desk`, a hearth, a
   table and one chest (on the ground floor). Give each bunk a seat at a table: spots `seat_1` and on, with a `face`.
   Write the same rooms made larger (`int_<id>_larger`...), with every bed it could have (Improving a building, above): the
   floor grows toward the near sides, and what stands along the far walls stays where it is. Keep what the smaller room has in the same
  order, and put new pieces after others of their asset: moved furniture is known by it.
3. Add it to `BUILDINGS`, with its `beds`, `larger`, `seats` (one for every bed it could have), `stands` and `walks`, give its seller the answer, and have somebody mention that it is empty.

`npm run maps` checks all of it but the mention (`checkBuildings` in `tools/census.ts`, and `checkDays`
for the day of every bunk).

## Working unseen

What people need to work on a map that is not loaded:

- **The rules** are the player's own: `src/work.ts`, and `src/fished.ts` for water fished out. Both take
  the `rng` and the clock from whoever asks.
- **The work data**, `public/assets/maps/work/<map>.json`, is written by `npm run maps`
  (`tools/work.ts`) for each outdoor map and each indoor one with creatures (the cave and the dragon's
  lair). `loadWork(map)` in `src/workdata.ts` fetches and reads one. It has:
  - `plants`: every plant to gather from and tree to cut, with its number in the map's prop list, which
    is what `People.foraged` keys it by. Only those someone can get to are in it.
  - `fishing`: places to stand and cast, each with what the water is like there, for a beginner's line.
    The best of the water is taken first, and they are 6 m or more apart.
  - `spawns`: the wild, by group; their slots are `People.wild`'s. Ambushes are not in it.
  - the ground, a cell a metre: open or not, and how fast it is walked. `WorkMap.way(from, to)` finds a
    way over it with the game's own path search, between any two points.
- Where a map's ground is cut in parts by mountains or water, `world.json` gives each way out its `part`:
  only ways on the same part can be walked between, and a route has to go round by another map.
- `npm run maps` reads each file back (`checkWork`): a plant that is not the prop of its number stops the
  build, and a spot nobody can walk to from any way out is a warning.

## Saving

`Company.toJSON` (buildings, employees, `topUp`, outings, schedules, notices, alerts, and the reports and books as short as
they go: `src/company/pack.ts`) is saved with the people; what an employee can do and has
on them is their kit (`People.kits`), as a companion's is (`odos.people`, and in each save slot). A building whose
flag is set is the player's on loading, even if the save has no company in it.
