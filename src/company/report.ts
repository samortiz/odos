// What the player is told of their company, and its books. Docs: docs/company.md, Alerts and Reports.
//
// An alert is something that happened (Company.tell): it waits at the desk until it is waved away or is
// some days old. What is simply so and wants doing (a till too low for tomorrow's wages, someone waiting for
// an answer) is no alert but worked out when it is looked at (the desk's `standing`), so it is never out of
// date. Away from the desk, the serious alerts of a day come as one line in the evening (`news`).
//
// The books (Company.books) have a page for each outing a day, and for each building's wages and costs.
// After COMPANY.reports days they are added to the building's totals, as the reports are dropped.

import { COMPANY } from "../data/company";
import { ITEMS } from "../rpg";
import type { Company, Goods } from "./company";

/** The gravest first: the one the evening's line says. */
export const ALERT_KINDS = ["dead", "left", "leaving", "unpaid", "met", "wrong", "absent", "hunt", "applicant", "built", "bare"] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

/** Those that are only to be seen at the desk; and good news. */
const QUIET: AlertKind[] = ["bare", "absent"];
export const GOOD: AlertKind[] = ["hunt", "applicant", "built"];
/** Those that are said once while they go on being so. */
const LASTING: AlertKind[] = ["wrong", "bare"];

export interface Alert {
  id: number;
  at: number;
  kind: AlertKind;
  text: string;
  /** What it is about, and so where its links lead: who was out together (outingId), or one person. */
  outing?: string;
  who?: string;
  building?: string;
}

/** Adds something that has happened. The same trouble again is not news: the old alert is brought up to date. */
export function tell(c: Company, clock: number, a: Omit<Alert, "id" | "at">): void {
  const old = LASTING.includes(a.kind) && c.alerts.find((b) => b.kind === a.kind && b.outing === a.outing && b.text === a.text);
  if (old) old.at = clock;
  else c.alerts.push({ id: ++c.told, at: clock, ...a });
  c.alerts = c.alerts.filter((b) => b.at > clock - COMPANY.alerts.days * 24).slice(-COMPANY.alerts.most);
}

/** The evening's line, once its hour has come: one for all the serious things since the last; null if there is
 *  nothing to say. */
export function news(c: Company, clock: number): { text: string; good: boolean } | null {
  const hour = COMPANY.alerts.hour;
  const evening = Math.floor((clock - hour) / 24) * 24 + hour;
  if (c.newsAt >= evening) return null;
  c.newsAt = clock;
  const fresh = c.alerts.filter((a) => a.id > c.heard && !QUIET.includes(a.kind));
  c.heard = c.told;
  if (!fresh.length) return null;
  const [first, ...rest] = fresh.sort((a, b) => ALERT_KINDS.indexOf(a.kind) - ALERT_KINDS.indexOf(b.kind));
  const more = rest.length ? `. ${rest.length === 1 ? "One more thing" : `${rest.length} more things`} to see at your desk` : "";
  return { text: first.text + more, good: fresh.every((a) => GOOD.includes(a.kind)) };
}

/** The player has been to a desk: what is there is no longer news. */
export function heard(c: Company): void {
  c.heard = c.told;
}

// ------------------------------------------------------------------ books

/** Copper in and out (`wages` is part of `out`), and the worth of goods come by and used up. */
export interface Sums {
  in: number;
  out: number;
  wages: number;
  got: number;
  gone: number;
}

/** A page: an outing's day, or (without one) what a building paid that day. */
export interface Book extends Sums {
  day: number;
  building: string;
  outing?: string;
  name?: string;
}

export const noSums = (): Sums => ({ in: 0, out: 0, wages: 0, got: 0, gone: 0 });
export function addSums(to: Sums, by: Partial<Sums>): Sums {
  for (const k of ["in", "out", "wages", "got", "gone"] as const) to[k] += by[k] ?? 0;
  return to;
}

export const worth = (goods: Goods): number => Object.entries(goods).reduce((n, [item, k]) => n + (ITEMS[item]?.value ?? 0) * k, 0);

/** What is left when all is said: money made, and the goods there are more of. */
export const gain = (s: Sums): number => s.in - s.out + s.got - s.gone;

export function enter(c: Company, day: number, of: { building: string; outing?: string; name?: string }, sums: Partial<Sums>): void {
  let page = c.books.find((b) => b.day === day && b.building === of.building && b.outing === of.outing);
  if (!page) c.books.push((page = { day, ...of, ...noSums() }));
  addSums(page, sums);
}

/** Goes over to a new day: of reports a few days old only what was got and what went wrong is kept, old ones are dropped, and old pages go into the totals. */
export function foldBooks(c: Company, today: number): void {
  const since = today - COMPANY.reports;
  c.reports = c.reports.filter((r) => r.day > since);
  for (const r of c.reports) if (r.day <= today - COMPANY.whole) r.lines = r.lines.filter((l) => l.bad || (!l.stowed && l.goods && Object.keys(l.goods).length));
  for (const b of c.books) if (b.day <= since) addSums((c.totals[b.building] ??= noSums()), b);
  c.books = c.books.filter((b) => b.day > since);
}
