// The desk's Reports page, and the top of its Overview: what wants the player's attention, with links to where
// it can be seen to, and the week's money. The desk (desk.ts) puts them in its window and hands on clicks:
// data-report="<what>", with whatever it is about in data-v. Docs: docs/company.md, Alerts and Reports.

import { BUILDINGS, COMPANY } from "../data/company";
import { dateText } from "../daytime";
import { iconSvg } from "../icons";
import { esc } from "../itemtext";
import { personOf } from "../people";
import { ITEMS, coinText } from "../rpg";
import type { People } from "../talk";
import { upperFirst } from "../talk";
import { type Company, type Report, outingWho } from "./company";
import { innName, names } from "./ledger";
import { applicants } from "./notices";
import { ALERT_KINDS, type Alert, type Book, GOOD, type Sums, addSums, gain, noSums, worth } from "./report";
import { clockText } from "./schedule";
import type { Staff } from "./staff";

export interface ReportHost {
  people: People;
  staff: Staff;
  /** The buildings looked at. */
  looked(): string[];
  /** Turns the desk to a page: "people/<id>", "store/<building>", "plans/<id>", "reports/<id>" (of a person, or an outing), "hiring". */
  go(to: string): void;
  moved(text?: string, good?: boolean): void;
  draw(): void;
}

/** Something to be seen to: how it is put, and what can be done about it. */
interface Matter {
  text: string;
  when?: number;
  good?: boolean;
  links: string[];
}

const BY = [["day", "By day"], ["outing", "By who went"], ["building", "By building"]] as const;
/** Days back that the sums can go; none: all there ever were (by building only, which is all that is kept). */
const SPANS: [number, string][] = [[1, "Today"], [COMPANY.reports, `${COMPANY.reports} days`], [0, "Ever"]];

const button = (what: string, name: string, v = "", more = "") => `<span class="go" data-report="${what}" data-v="${esc(v)}" ${more}>${name}</span>`;
const go = (to: string, name: string) => button("go", name, to);
const tab = (what: string, v: string | number, name: string, on: boolean) => `<span class="tab${on ? " on" : ""}" data-report="${what}" data-v="${v}">${name}</span>`;
/** Copper, with its sign. */
const signed = (n: number) => `${n < 0 ? "−" : ""}${coinText(Math.abs(Math.round(n)))}`;

export class ReportPage {
  private by: (typeof BY)[number][0] = "day";
  private span: number = COMPANY.reports;
  /** Whose reports are shown (a person id); none: everyone's. */
  private who = "";
  /** Days opened, or shut, against what they are to begin with: the last two that have any are open. */
  private readonly turned = new Set<number>();

  constructor(private readonly host: ReportHost) {}

  private get company(): Company {
    return this.host.people.company;
  }

  private get clock(): number {
    return this.host.people.clock;
  }

  /** Shows the reports of one person, or of the first of those who were out together. */
  show(id: string): void {
    [this.who] = outingWho(id);
  }

  // ------------------------------------------------------------ what wants attention

  /** What is simply so, and wants doing. */
  private standing(): Matter[] {
    const { company, clock } = this;
    const { staff, people } = this.host;
    const out: Matter[] = [];
    const all = company.staff();
    const tills = Object.values(company.buildings).reduce((n, b) => n + b.coins, 0);
    if (company.topUp) {
      if (all.length && tills < staff.bill()) out.push({ text: `The next wages come to ${coinText(staff.bill())}, and there is ${coinText(tills)} in your tills together: the rest will come from your purse`, links: [go("store/", "Add money")] });
    } else {
      for (const [id, b] of Object.entries(company.buildings)) {
        const bill = staff.bill(id);
        if (b.coins < bill) out.push({ text: `The next wages at ${BUILDINGS[id].name} are ${coinText(bill)}, and its till has ${coinText(b.coins)}`, links: [go(`store/${id}`, "Add money")] });
      }
    }
    for (const e of all) {
      const { name } = personOf(e.id);
      if (e.wants) out.push({ text: `${name} asks for ${coinText(e.wants)} a day, in place of ${coinText(e.wage)}`, links: [button("yes", "Yes", e.id), button("no", "No", e.id), go(`people/${e.id}`, "Their page")] });
      const { hp, max } = staff.health(e.id, clock);
      if (hp < max * COMPANY.danger.home && !company.outWith(e.id)) out.push({ text: `${name} is too badly hurt to go out (${hp} of ${max} HP)`, links: [go(`people/${e.id}`, "Their page")] });
    }
    const idle = all.filter((e) => !e.plan && !company.outWith(e.id)).map((e) => e.id);
    if (idle.length) out.push({ text: `${names(idle)} ${idle.length > 1 ? "have" : "has"} no schedule`, links: [go(idle.length > 1 ? "people" : `people/${idle[0]}`, idle.length > 1 ? "People" : "Their page")] });
    const waiting = applicants(people);
    if (waiting.length) {
      const inns = [...new Set(waiting.map((s) => innName(s.stay!.inn)))].join(", ").replace(/, ([^,]*)$/, " and $1");
      out.push({ text: `${names(waiting.map((s) => s.id))} ${waiting.length > 1 ? "have" : "has"} come about your notice, at ${inns}`, good: true, links: [go("hiring", "Hiring")] });
    }
    return out;
  }

  private linksOf(a: Alert): string[] {
    const { company } = this;
    const them = (a.outing ? outingWho(a.outing) : []).map((id) => company.employees[id]).filter(Boolean);
    const reported = a.outing && company.reports.some((r) => r.outing === a.outing);
    const out: string[] = [];
    if (a.who && company.employees[a.who]) out.push(go(`people/${a.who}`, "Their page"));
    if (a.kind === "unpaid" || (a.kind === "leaving" && !a.who)) out.push(go(`store/${a.building}`, "Add money"));
    if (reported && a.kind !== "absent") out.push(go(`reports/${a.outing}`, "Report"));
    if (them.length && a.kind === "met") out.push(go(`people/${them[0].id}`, "Orders"));
    if (them[0]?.plan && (a.kind === "wrong" || a.kind === "bare")) out.push(go(`plans/${them[0].plan}`, "Schedule"));
    if (a.kind === "left" || a.kind === "dead") out.push(go("hiring", "Hiring"));
    return out;
  }

  /** The top of the Overview. Those who have come about a notice are told of as they stand (`standing`). */
  attentionHtml(): string {
    const order = (a: Alert) => ALERT_KINDS.indexOf(a.kind);
    const alerts = this.company.alerts.filter((a) => a.kind !== "applicant").sort((a, b) => Math.floor(b.at / 24) - Math.floor(a.at / 24) || order(a) - order(b) || b.at - a.at);
    const row = (m: Matter, id = "") => `<div class="matter${m.good ? " good" : ""}"><i>${m.good ? "✓" : "!"}</i><div>${esc(m.text)}${m.when === undefined ? "" : `<small>${esc(dateText(m.when))}, ${clockText(m.when)}</small>`}</div>
      <div class="btns">${m.links.join("")}${id ? `<a data-report="drop" data-v="${id}" title="Done with it">✕</a>` : ""}</div></div>`;
    const rows = [...this.standing().map((m) => row(m)), ...alerts.map((a) => row({ text: a.text, when: a.at, good: GOOD.includes(a.kind), links: this.linksOf(a) }, String(a.id)))];
    if (!rows.length) return "";
    return `<h3>Needs attention <small>${rows.length}</small>${alerts.length > 1 ? ` ${button("dropall", "Clear what is past")}` : ""}</h3><div class="list matters" data-list="matters">${rows.join("")}</div>`;
  }

  /** The week's money, in a line. */
  weekHtml(): string {
    if (!this.company.books.length) return "";
    const s = this.sums(this.company.books.filter((b) => b.day > this.today - 7));
    return `<p class="week">These 7 days: in ${coinText(s.in)} · out ${coinText(s.out)} · goods ${signed(s.got - s.gone)} · <b>${gain(s) < 0 ? "loss" : "profit"} ${signed(Math.abs(gain(s)))}</b></p>`;
  }

  // ------------------------------------------------------------ the page

  private get today(): number {
    return Math.floor(this.clock / 24);
  }

  private sums(books: Book[]): Sums {
    return books.reduce((all, b) => addSums(all, b), noSums());
  }

  html(): string {
    return `${this.booksHtml()}${this.daysHtml()}`;
  }

  private booksHtml(): string {
    const { company, today } = this;
    const looked = this.host.looked();
    const ever = !this.span;
    const by = ever ? "building" : this.by;
    const books = company.books.filter((b) => looked.includes(b.building) && (ever || b.day > today - this.span));
    const rows = new Map<string, { name: string; order: number; sums: Sums }>();
    const of = (key: string, name: string, order: number) => {
      let r = rows.get(key);
      if (!r) rows.set(key, (r = { name, order, sums: noSums() }));
      return r.sums;
    };
    for (const b of books) {
      if (by === "day") addSums(of(String(b.day), dateText(b.day * 24), -b.day), b);
      else if (by === "building") addSums(of(b.building, upperFirst(BUILDINGS[b.building].name), 0), b);
      else addSums(of(b.outing ?? `~${b.building}`, b.outing ? b.name! : `Wages and costs, ${BUILDINGS[b.building].name}`, b.outing ? 0 : 1), b);
    }
    if (ever) for (const [id, s] of Object.entries(company.totals)) if (looked.includes(id)) addSums(of(id, upperFirst(BUILDINGS[id].name), 0), s);
    const list = [...rows.values()].sort((a, b) => a.order - b.order);
    const cells = (s: Sums) => `<td>${coinText(s.in)}</td><td>${coinText(s.wages)}</td><td>${coinText(s.out - s.wages)}</td><td>${coinText(s.got)}</td><td>${coinText(s.gone)}</td><td class="${gain(s) < 0 ? "loss" : "gain"}">${signed(gain(s))}</td>`;
    const all = list.reduce((t, r) => addSums(t, r.sums), noSums());
    const stock = company.goods(looked);
    const tills = looked.reduce((n, id) => n + company.buildings[id].coins, 0);
    const count = Object.values(stock).reduce((a, b) => a + b, 0);
    return `<h3>Money and goods</h3><div class="spans">${SPANS.map(([n, name]) => tab("span", n, name, n === this.span)).join("")}${ever ? "" : `<em></em>${BY.map(([id, name]) => tab("by", id, name, id === by)).join("")}`}</div>
      ${list.length ? `<div class="list sums" data-list="sums"><table class="holdings plain books"><thead><tr><th></th><th title="For goods sold, and found on foes">Money in</th><th>Wages</th><th title="Goods bought, beds and notices">Other costs</th><th title="What goods gathered, made and bought are worth">Goods in</th><th title="What goods sold, and used in the pot, were worth">Goods out</th><th title="Money in, less money out, and the goods there are more or fewer of">Gain</th></tr></thead>
        <tbody>${list.map((r) => `<tr><td><b>${esc(r.name)}</b></td>${cells(r.sums)}</tr>`).join("")}</tbody>
        ${list.length > 1 ? `<tfoot><tr><td>Together</td>${cells(all)}</tr></tfoot>` : ""}</table></div>` : `<p class="empty">Nothing in the books.</p>`}
      <p class="week">On hand now: ${count.toLocaleString("en")} thing${count === 1 ? "" : "s"}, worth ${coinText(worth(stock))}, and ${coinText(tills)} in the till${looked.length > 1 ? "s" : ""}</p>`;
  }

  private daysHtml(): string {
    const { company, clock } = this;
    const looked = this.host.looked();
    const buildingOf = (r: Report) => outingWho(r.outing).map((id) => company.employees[id]?.building).find(Boolean);
    const here = company.reports.filter((r) => looked.includes(buildingOf(r) ?? looked[0]));
    const went = new Set(here.flatMap((r) => outingWho(r.outing)));
    const people = company.staff().filter((e) => went.has(e.id)).map((e): [string, string] => [e.id, personOf(e.id).name]);
    if (!people.some(([id]) => id === this.who)) this.who = "";
    const days = new Map<number, Report[]>();
    for (const r of here) if (!this.who || outingWho(r.outing).includes(this.who)) days.set(r.day, [...(days.get(r.day) ?? []), { ...r, lines: r.lines.filter((l) => l.from <= clock) }]);
    const order = [...days.keys()].sort((a, b) => b - a);
    const html = order.map((day, i) => {
      const open = (i < 2) !== this.turned.has(day);
      const reports = days.get(day)!;
      const bad = reports.reduce((n, r) => n + r.lines.filter((l) => l.bad).length, 0);
      return `<h4 data-report="day" data-v="${day}">${open ? "▾" : "▸"} ${esc(dateText(day * 24))}${bad ? ` <small class="bad">${bad} thing${bad > 1 ? "s" : ""} went wrong</small>` : ""}</h4>${open ? reports.map((r) => this.reportHtml(r)).join("") : ""}`;
    }).join("");
    return `<h3>What your people did <small>these last ${COMPANY.reports} days</small></h3>${people.length > 1 ? `<div class="spans">${[["", "Everyone"], ...people].map(([id, name]) => tab("who", id, esc(name), id === this.who)).join("")}</div>` : ""}
      <div class="list reports" data-list="reports">${html || `<p class="empty">Nothing to report yet.</p>`}</div>`;
  }

  private reportHtml(r: Report): string {
    return `<div class="report"><b>${esc(r.name)}</b><table><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead>${r.lines.map((l) => `<tr class="${l.bad ? "bad" : ""}"><td>${clockText(l.from)}${l.to - l.from > 0.02 ? ` – ${clockText(l.to)}` : ""}</td><td>${esc(l.who ?? r.name)}</td>
      <td>${esc(l.text)}${l.goods && Object.keys(l.goods).length ? `<div class="got">${Object.entries(l.goods).map(([id, n]) => `<span data-item="${id}">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}${n}</span>`).join("")}</div>` : ""}</td></tr>`).join("")
      || `<tr><td></td><td></td><td class="dim">Nothing yet</td></tr>`}</table></div>`;
  }

  // ------------------------------------------------------------ actions

  click(what: string, v: string): void {
    const { company } = this;
    if (what === "go") return this.host.go(v);
    if (what === "yes" || what === "no") {
      const { name } = personOf(v);
      this.host.staff.answer(v, what === "yes");
      return this.host.moved(what === "yes" ? `${name} is paid ${coinText(this.host.staff.terms(v).wage)} a day now` : `${name} took it as well as could be hoped`, what === "yes");
    }
    if (what === "drop") company.alerts = company.alerts.filter((a) => a.id !== Number(v));
    else if (what === "dropall") company.alerts = company.alerts.filter((a) => a.kind === "applicant");
    else if (what === "by") this.by = v as typeof this.by;
    else if (what === "span") this.span = Number(v);
    else if (what === "who") this.who = v;
    else if (what === "day") {
      const day = Number(v);
      if (!this.turned.delete(day)) this.turned.add(day);
    }
    if (what.startsWith("drop")) this.host.moved();
    else this.host.draw();
  }
}
