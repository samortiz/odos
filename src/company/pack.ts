// The company's reports and books as they are saved: short, for a full company writes a great many lines, and mostly
// the same ones every day. Every name, text and thing is put once in a list of words, and what uses it has its
// place there; times are minutes of the day the page is of. `npm run companystats -- --size` measures what it comes to.

import type { Report, ReportLine } from "./company";
import type { Book } from "./report";

/** A line: from, how long, its text; then 1 if it went wrong (2: of goods put away), and WHO more if who did it comes next;
 *  and its goods (thing, how many, thing...). */
type PackedLine = number[];
export interface Pages {
  words: string[];
  /** Outing, name, day, then its lines. */
  reports: [number, number, number, PackedLine[]][];
  /** Day, building, outing and its name (−1: the building's own), then in, out, wages, got and gone. */
  books: number[][];
}

const MINUTES = 60;
const WHO = 4;

export function packPages(reports: Report[], books: Book[]): Pages {
  const words: string[] = [];
  const places = new Map<string, number>();
  const put = (w: string) => {
    let i = places.get(w);
    if (i === undefined) {
      places.set(w, (i = words.length));
      words.push(w);
    }
    return i;
  };
  return {
    reports: reports.map((r) => [put(r.outing), put(r.name), r.day, r.lines.map((l) => {
      const from = Math.round((l.from - r.day * 24) * MINUTES);
      const line = [from, Math.round((l.to - r.day * 24) * MINUTES) - from, put(l.text)];
      const goods = l.goods && Object.entries(l.goods).flatMap(([item, n]) => [put(item), n]);
      return l.bad || goods || l.who ? [...line, (l.bad ? 1 : l.stowed ? 2 : 0) + (l.who ? WHO : 0), ...(l.who ? [put(l.who)] : []), ...(goods ?? [])] : line;
    })]),
    books: books.map((b) => [b.day, put(b.building), b.outing ? put(b.outing) : -1, b.name ? put(b.name) : -1, b.in, b.out, b.wages, b.got, b.gone].map((n) => Math.round(n))),
    words,
  };
}

export function unpackPages({ words, reports, books }: Pages): { reports: Report[]; books: Book[] } {
  return {
    reports: reports.map(([outing, name, day, lines]) => ({
      outing: words[outing], name: words[name], day,
      lines: lines.map(([from, long, text, marks = 0, ...goods]) => {
        const bad = marks % WHO;
        const line: ReportLine = { from: day * 24 + from / MINUTES, to: day * 24 + (from + long) / MINUTES, text: words[text] };
        if (marks >= WHO) line.who = words[goods.shift()!];
        if (bad === 1) line.bad = true;
        if (bad === 2) line.stowed = true;
        if (goods.length) {
          line.goods = {};
          for (let i = 0; i < goods.length; i += 2) line.goods[words[goods[i]]] = goods[i + 1];
        }
        return line;
      }),
    })),
    books: books.map(([day, building, outing, name, i, out, wages, got, gone]) => ({
      day, building: words[building], ...(outing < 0 ? {} : { outing: words[outing] }), ...(name < 0 ? {} : { name: words[name] }), in: i, out, wages, got, gone,
    })),
  };
}
