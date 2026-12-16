// Notices for hands: what the player posts at an inn from the desk (hirepage.ts), and who comes about
// them. Docs: docs/company.md, Notices.
//
// Each afternoon a notice may bring someone, likelier the better its pay is for what it asks (the going
// rate: goingRate). They are made for it (makeStranger, `aim`): people like those at the inns, with what was
// asked for or better besides; a few ask a little more than was offered. Nobody is there before they come; then they have one of
// the inn's places `kept` for them (data/hirelings.ts) for a few nights, and are visitors like any
// other (visitors.ts), whom the player can talk to there or take on from the desk. While a death-fee is
// owed at the inn nobody comes.

import { COMPANY } from "../data/company";
import { CALLINGS, INNS, STAYS } from "../data/hirelings";
import { rates, train } from "../hiring";
import { PEOPLE } from "../people";
import { Hero, SKILLS, type SkillId } from "../rpg";
import { type Stranger, makeStranger, strangerDef } from "../strangers";
import type { People } from "../talk";
import { between, departure, holder } from "../visitors";

/** A notice, as saved. An inn has one of the player's at a time. */
export interface Notice {
  /** A key of INNS. */
  inn: string;
  /** How many more people it is for. */
  people: number;
  /** The skills asked for, and from what level. */
  skills: Partial<Record<SkillId, number>>;
  /** The most the player will pay, copper a day. */
  pay: number;
  /** The clocks it was posted at, it comes down at, and the next afternoon may bring someone. */
  posted: number;
  until: number;
  next: number;
}

const N = COMPANY.notices;
const noon = (clock: number) => Math.floor(clock / 24) * 24 + 12;

/** The skills a notice can ask for: those that people for hire have. */
export const ASKED = (Object.keys(SKILLS) as SkillId[]).filter((s) => Object.values(CALLINGS).some((c) => c.skills[s]));

/** What someone made up would ask to work for the player's company. */
function wageOf(s: Stranger): number {
  const comp = strangerDef(s).companion!;
  const kit = new Hero();
  kit.worn = { ...comp.worn };
  train(kit, comp);
  return rates(s.id, comp, kit, true).wage;
}

const going = new Map<string, number>();

/** About what people with these skills ask a day: the middle of some made up to ask it. */
export function goingRate(inn: string, skills: Notice["skills"]): number {
  const key = `${inn}|${JSON.stringify(Object.entries(skills).sort())}`;
  let rate = going.get(key);
  if (rate === undefined) {
    let seed = 7;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const all = Array.from({ length: 15 }, () => wageOf(makeStranger(rng, { inn, aim: skills }))).sort((a, b) => a - b);
    going.set(key, (rate = all[7]));
  }
  return rate;
}

/** The chance that an afternoon brings someone. */
export function chanceOf(n: Pick<Notice, "inn" | "skills" | "pay">): number {
  return Math.min(N.most, N.chance * (n.pay / goingRate(n.inn, n.skills)) ** N.power);
}

/** What it costs to post a notice for so many days. */
export const noticeCost = (days: number): number => N.cost * days;

/** A death-fee is owed at an inn: nobody there signs on with the player. */
export const barredAt = (people: People, inn: string): boolean => people.wergilds.some((w) => w.inn === INNS[inn].keeper);

/** The next afternoon's hour for someone to come after a clock. */
function afternoon(rng: () => number, after: number): number {
  const day = noon(after) > after ? noon(after) : noon(after) + 24;
  return day - 12 + between(rng, STAYS.comeHour);
}

/** Posts a notice (its cost is the desk's to take), in place of any there. */
export function post(people: People, rng: () => number, n: Pick<Notice, "inn" | "people" | "skills" | "pay">, days: number): void {
  const { company, clock } = people;
  takeDown(people, n.inn);
  company.notices.push({ ...n, skills: { ...n.skills }, posted: clock, until: clock + days * 24, next: afternoon(rng, clock) });
}

export function takeDown(people: People, inn: string): void {
  people.company.notices = people.company.notices.filter((n) => n.inn !== inn);
}

/** Someone who has come about a notice, and waits at the inn to hear. */
export function applying(people: People, id: string): Stranger | undefined {
  const s = people.strangers[id];
  return s?.stay && INNS[s.stay.inn]?.places[s.stay.place]?.kept ? s : undefined;
}

/** Everyone waiting to hear. */
export const applicants = (people: People): Stranger[] => Object.values(people.strangers).filter((s) => applying(people, s.id));

/** Someone is being taken on: if they came about a notice it has one fewer to find, and comes down with the last. */
export function answered(people: People, id: string): void {
  const inn = applying(people, id)?.stay!.inn;
  const n = people.company.notices.find((x) => x.inn === inn);
  if (n && --n.people <= 0) takeDown(people, n.inn);
}

/** The player doesn't want them: they go on their way. */
export function turnDown(people: People, id: string): void {
  const s = applying(people, id);
  if (s) s.stay = undefined;
}

/** Someone to answer a notice, or null if those who would have come want more than it pays. */
function applicant(people: People, rng: () => number, n: Notice): Stranger | null {
  const most = Math.max(1, Math.floor(n.pay * (rng() < N.dear ? 1 + N.dearBy * rng() : 1)));
  // What people can do differs, and so what they ask: the first of several whom the pay would suit.
  for (let i = 0; i < N.tries; i++) {
    const s = makeStranger(rng, { inn: n.inn, aim: n.skills, taken: Object.values(people.strangers), keeperName: (id) => PEOPLE[id].name });
    const asks = wageOf(s);
    if (asks <= most) return s;
    // (A little under, as what they ask is rounded.) A copy: their definition has been made from this one.
    const less = { ...s, ask: Math.floor((s.ask * (most + 0.4) * 100) / asks) / 100 };
    if (less.ask >= s.ask * (1 - N.under) && wageOf(less) <= most) return less;
  }
  return null;
}

/**
 * Brings the notices up to the clock: who has come about them, and those whose days are over come down.
 * Returns those who came and are there now.
 */
export function tendNotices(people: People, rng: () => number): Stranger[] {
  const { company, clock } = people;
  const came: Stranger[] = [];
  for (const n of [...company.notices]) {
    if (!INNS[n.inn]) takeDown(people, n.inn);
    for (; n.next <= clock && n.next < n.until; n.next = afternoon(rng, n.next)) {
      const place = INNS[n.inn].places.findIndex((p, i) => p.kept && !holder(people, n.inn, i));
      if (place < 0 || barredAt(people, n.inn) || rng() >= chanceOf(n)) continue;
      const s = applicant(people, rng, n);
      const until = departure(rng, n.next, N.nights);
      if (!s || until <= clock) continue;  // (or they have come and gone)
      s.stay = { inn: n.inn, place, until };
      people.strangers[s.id] = s;
      came.push(s);
    }
    if (n.until <= clock) takeDown(people, n.inn);
  }
  return came;
}
