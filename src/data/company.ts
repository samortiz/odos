// The player's company (src/company/company.ts): the empty buildings that can be bought, one in
// every town and the cottage on Grey Lake. Who sells each and for how much, and how many people it
// sleeps; where those who work there spend the day; and what the company pays by. `npm run maps`
// (tools/census.ts) checks each building against its map and rooms, and the days like anyone's.

import type { BuildingDef } from "../company/company";
import type { SheetKey } from "../defs";

export const BUILDINGS: Record<string, BuildingDef> = {
  player_home: {
    name: "the Grey Lake Cottage", map: "vale_01", rooms: ["int_player_home"],
    flag: "player_home_bought", seller: "aldous", price: 400, bunks: 1, beds: { now: 0, larger: 2 }, larger: 300,
    seats: ["int_player_home/seat_1", "int_player_home/seat_2", "int_player_home/seat_3"],
    stands: ["int_player_home/home"], walks: ["vale_01/grey_lake_shore"],
  },
  gull_loft: {
    name: "the Net Loft", town: "gullhaven", map: "gullhaven", rooms: ["int_gull_loft"],
    flag: "bought_gull_loft", seller: "hugh", price: 900, bunks: 3, beds: { now: 0, larger: 3 }, larger: 600,
    seats: ["int_gull_loft/seat_1", "int_gull_loft/seat_2", "int_gull_loft/seat_3", "int_gull_loft/seat_4", "int_gull_loft/seat_5", "int_gull_loft/seat_6"],
    stands: ["int_gull_loft/home", "int_gull_loft/bunks"], walks: ["gullhaven/harbour", "gullhaven/square", "gullhaven/green"],
  },
  mill_weighhouse: {
    name: "the Old Weighhouse", town: "millbrook", map: "vale_03", rooms: ["int_mill_weighhouse"],
    flag: "bought_mill_weighhouse", seller: "aldous", price: 1200, bunks: 3, beds: { now: 0, larger: 3 }, larger: 800,
    seats: ["int_mill_weighhouse/seat_1", "int_mill_weighhouse/seat_2", "int_mill_weighhouse/seat_3",
      "int_mill_weighhouse/seat_4", "int_mill_weighhouse/seat_5", "int_mill_weighhouse/seat_6"],
    stands: ["int_mill_weighhouse/home", "int_mill_weighhouse/counter"], walks: ["vale_03/market", "vale_03/square", "vale_03/well"],
  },
  ash_lodge: {
    name: "the Masons' Lodge", town: "ashford", map: "ashford", rooms: ["int_ash_lodge", "int_ash_lodge_upper"],
    flag: "bought_ash_lodge", seller: "brand", price: 2500, bunks: 5, beds: { now: 1, larger: 4 }, larger: 1500,
    seats: ["int_ash_lodge/seat_1", "int_ash_lodge/seat_2", "int_ash_lodge/seat_3", "int_ash_lodge/seat_4", "int_ash_lodge/seat_5",
      "int_ash_lodge/seat_6", "int_ash_lodge/seat_7", "int_ash_lodge/seat_8", "int_ash_lodge/seat_9"],
    stands: ["int_ash_lodge/home", "int_ash_lodge_upper/bunks"], walks: ["ashford/square", "ashford/dock", "ashford/market_b"],
  },
  hill_woolhouse: {
    name: "the Wool House", town: "hillcrest", map: "hillcrest", rooms: ["int_hill_woolhouse", "int_hill_woolhouse_upper"],
    flag: "bought_hill_woolhouse", seller: "ranulf", price: 3000, bunks: 6, beds: { now: 1, larger: 4 }, larger: 1800,
    seats: ["int_hill_woolhouse/seat_1", "int_hill_woolhouse/seat_2", "int_hill_woolhouse/seat_3", "int_hill_woolhouse/seat_4",
      "int_hill_woolhouse_upper/seat_5", "int_hill_woolhouse_upper/seat_6", "int_hill_woolhouse_upper/seat_7",
      "int_hill_woolhouse/seat_8", "int_hill_woolhouse/seat_9", "int_hill_woolhouse/seat_10"],
    stands: ["int_hill_woolhouse/home", "int_hill_woolhouse_upper/bunks"], walks: ["hillcrest/square", "hillcrest/market", "hillcrest/well"],
  },
  ald_heron: {
    name: "Heron House", town: "aldermouth", map: "aldermouth", rooms: ["int_ald_heron", "int_ald_heron_upper"],
    flag: "bought_ald_heron", seller: "isabel", price: 8000, bunks: 10, beds: { now: 1, larger: 6 }, larger: 4500,
    seats: ["int_ald_heron/seat_1", "int_ald_heron/seat_2", "int_ald_heron/seat_3", "int_ald_heron/seat_4", "int_ald_heron/seat_5",
      "int_ald_heron/seat_6", "int_ald_heron_upper/seat_7", "int_ald_heron_upper/seat_8", "int_ald_heron_upper/seat_9", "int_ald_heron_upper/seat_10",
      "int_ald_heron/seat_11", "int_ald_heron_upper/seat_12", "int_ald_heron_upper/seat_13", "int_ald_heron_upper/seat_14", "int_ald_heron_upper/seat_15",
      "int_ald_heron/seat_16"],
    stands: ["int_ald_heron/home", "int_ald_heron_upper/bunks"], walks: ["aldermouth/quay", "aldermouth/square", "aldermouth/high_street", "aldermouth/market_b"],
  },
};

/** What is part of a building of the player's, by asset, and stays where it is when they move its furniture (furnish.ts):
 *  a stair, a stairhead, a window. (Walls are told by their kind.) */
export const HOUSE_FIXED = ["prp_124", "prp_125", "prp_214"];

/** What work on a building costs and takes (company/works.ts). Making one larger is priced by the building (`larger`
 *  above); a thing to work at (data/fixtures.ts) costs its worth and `fitting` of it more, to bring and set up. */
export const WORKS = {
  larger: { days: 3 },
  bed: { price: 150, days: 1 },
  fixture: { fitting: 0.15, days: 1 },
};

const FITTINGS = ["house_furnace", "anvil", "gem_table", "bowyers_bench", "enchanting_table"];

/** Who does what work on the player's buildings, by person: `larger`, `bed`, or a thing they set up. Each kind is
 *  to be had in three towns or more (tools/census.ts). What they say is in their files (people/works.ts). */
export const BUILDERS: Record<string, string[]> = {
  jocelyn: ["larger", "bed"],
  warin: FITTINGS,
  brand: ["larger"],
  oswy: ["bed", ...FITTINGS],
  eadric: ["larger", "bed", ...FITTINGS],
};

/** The hours kept by those with no work to go to: up and at the table, out for a turn, back about
 *  the room, at the table for the evening, and to bed. Bunks take them in turn. */
export const IDLE_HOURS: { up: number; out: number; back: number; sit: number; bed: number }[] = [
  { up: 6.5, out: 9, back: 11, sit: 17.5, bed: 22 },
  { up: 7, out: 13, back: 15, sit: 18, bed: 22.5 },
  { up: 7.5, out: 15.5, back: 17, sit: 18.5, bed: 23 },
];

/** The sheet a townsperson who works for the player is drawn on, by their own: the same clothes, with room
 *  for what they are issued to hold. Children have none, and hold nothing. */
export const ARMED: Partial<Record<SheetKey, SheetKey>> = {
  labourer: "labourer_armed", farmer: "farmer_armed", lad: "lad_armed", village_maid: "village_maid_armed",
};

export const COMPANY = {
  /** The hour wages are paid. */
  payHour: 20,
  /** Opinion a wage paid on the day is worth, until they think this well of the player; and one
   *  paid late, in full. */
  paidSway: 1,
  content: 25,
  lateSway: 3,
  /** A raise: this much more of the wage, and the opinion it is worth. */
  raise: 0.1,
  raiseSway: 5,
  /** What townsfolk have of their own when they come to work (it isn't drawn: they look as they always do). */
  clothes: { body: "woad_tunic", feet: "pale_turnshoes" },
  /** When people set out on a day whose first step says no earlier or later. */
  dayStart: 6,
  /** The least sleep, in hours, that a schedule should leave people. */
  sleep: 7,
  /** How fast people travel on plain ground, metres a real second: a steady run. */
  pace: 3.6,
  /** How far about a place people work, metres: the least, the most, and unless changed (and for
   *  a hunt). */
  range: { least: 5, most: 60, usual: 20, hunt: 60 },
  /** How much of what the player would get done in the time they do, by kind of work. */
  rates: { forage: 0.5, fish: 0.5, chop: 1, hunt: 1.15 },
  /** The share of a patch's plants that foragers leave. */
  leave: 0.05,
  /** How long foragers wait, in hours, to look again for what only shows at another time. */
  look: 0.5,
  /** Hours a cook or brewer, as a beginner, stands over each pot (less with practice: PACE): `any` for
   *  any pot, and an hour more for every `per` copper that what it makes is worth. A potion of middling
   *  worth takes a beginner about half an hour. */
  pot: { cook: { any: 0.4, per: 60 }, brew: { any: 0.15, per: 130 } },
  /** Trading: the hours a visit to a shopkeeper takes, how long they wait for one who is
   *  asleep, and the opinion of the player under which nobody will deal with the player's people. */
  trade: { time: 0.25, wait: 2, shunned: -40 },
  /** What people may run into out there (company/danger.ts, company/skirmish.ts). */
  danger: {
    /** The chance that a blow in a fight worked out finds its mark: tuned until these fights come
     *  out as the real ones do (game.company.trial). */
    hit: 0.75,
    /** The same for a blow at someone running away. */
    running: 0.6,
    /** How often someone badly hurt, with nothing to drink, holds back rather than strike. */
    hangBack: 0.5,
    /** The chance of meeting foes whose ground a way runs right through, and on a road as a share
     *  of that; and of their coming on people at work there, each time it is asked (`every` hours). */
    met: { way: 0.45, work: 0.15 },
    road: 0.4,
    every: 0.5,
    /** People out by themselves come to the help of others of the company's who meet foes this near, metres. */
    help: 40,
    /** Creatures further than this from a way or a place of work, metres, never matter. */
    sight: 30,
    /** People count themselves outmatched unless they would win this share of such fights with
     *  nobody dead, as they judge it from so many tries. */
    outmatched: 0.75,
    trials: 24,
    /** The share of their HP that people mend an hour: in a bed, and in a camp. */
    mend: { bed: 0.1, camp: 0.04 },
    /** Below this share of their HP, people stay at home. */
    home: 0.5,
    /** What those who saw one of their own die think the less of the player by. */
    mourning: 10,
  },
  /** Hunting: the seconds it takes a keen hunter to find game on its own ground; the chance to bring down
   *  a beast that runs from them, with a bow (more for each level) and without; and hours before
   *  those that got away have settled. */
  hunt: { search: 30, shot: 0.35, level: 0.04, hand: 0.1, bolts: 2 },
  /** A notice for hands, posted at an inn (company/notices.ts). */
  notices: {
    /** Copper a day, paid as it is posted; the days it can stay up for, and the most it can ask for: people, and
     *  skills. */
    cost: 2,
    days: [3, 7, 14],
    people: 4,
    skills: 3,
    /** The chance that an afternoon brings someone, at the going rate for what is asked; it goes up and
     *  down by this power of the pay over the going rate, and is never more than `most`. */
    chance: 0.4,
    power: 2.5,
    most: 0.75,
    /** How many are looked at for one whom the pay would suit; how many ask for more than was offered, and how much
     *  more. The rest come down to what is offered by so much at most. */
    tries: 5,
    dear: 0.25,
    dearBy: 0.2,
    under: 0.2,
    /** Nights they wait for an answer. */
    nights: [2, 4] as [number, number],
  },
  /** Townsfolk who would work for the player (PersonDef.work): how well they must think of them first, unless
   *  theirs says otherwise. */
  liking: 10,
  /** How far people are to be counted on (company/character.ts): a steadiness from 0 to 1, of which their rank and
   *  temper have their own share (RANKS, TEMPERS). */
  character: {
    /** That of townsfolk, with neither; how much anyone's own is above or below; what the best and worst mood would
     *  make of it; and its bounds. */
    townsfolk: 0.8,
    spread: 0.1,
    mood: 0.35,
    least: 0.2,
    most: 0.97,
    /** The chance of each on a morning, for someone not steady at all: less in step with how steady they are. */
    slips: { late: 0.3, slack: 0.22, absent: 0.1 },
    /** How late, in hours; and how fast someone who is slack gets on, and an outing that has not slept. */
    late: [0.5, 2] as [number, number],
    slack: 0.55,
    tired: 0.8,
    /** The chance that someone not steady at all runs from a fight they can't win: less, the likelier they are to. */
    nerve: 0.8,
    /** What they think of it: too little sleep, a night in the open for want of money, and meeting foes
     *  with nothing in their hands. */
    unslept: 2,
    open: 2,
    unarmed: 3,
    /** With an opinion as low as this they speak of leaving; after that, the chance each evening that someone not
     *  steady at all does. */
    unhappy: -15,
    quit: 0.4,
    /** They ask for more every so many days, if they are worth this much more than their wage by now; wait so many
     *  for an answer; and mind being refused. */
    ask: { every: 10, worth: 1.12, wait: 4, refused: 6 },
    /** How it is put, from so steady; and the days out before the player can say. */
    words: [[0.88, "As steady as they come"], [0.78, "Steady"], [0.66, "Steady enough"], [0.5, "Comes and goes"], [0, "Not to be counted on"]] as [number, string][],
    known: 3,
  },
  /** Alerts (company/report.ts): how many days they wait at the desk, how many at most, and the hour of the
   *  evening's line on screen. */
  alerts: { days: 5, most: 30, hour: 21 },
  /** Days reports are kept, the days they are kept whole, and the most lines in one. */
  reports: 7,
  whole: 2,
  lines: 40,
};
