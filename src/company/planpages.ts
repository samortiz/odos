// The desk's pages for work: Schedules (a list of them, who keeps each, and the editor: a day's steps with their times,
// the chosen step's settings, and the map with the route and the places), and, for the People page, what each of them is to
// do: their schedule, whether they go with others who keep it, and their orders. The desk (desk.ts) puts them in its
// window and hands on clicks and changes. Docs: docs/company.md, Schedules.
//
// What can be clicked has data-work="<what>", and what can be filled in data-set="<what>", with
// whatever it is about in data-v. Everything is drawn again after each change.

import { BUILDINGS, COMPANY } from "../data/company";
import { DEFS } from "../data/creatures";
import { FISH } from "../data/fish";
import { HABITAT } from "../data/forage";
import { INNS } from "../data/hirelings";
import { dateText } from "../daytime";
import type { SheetKey } from "../defs";
import { abilities } from "../hiring";
import { iconSvg } from "../icons";
import type { Vec2 } from "../iso";
import { type IslandMap, type MapView, mapControls } from "../islandmap";
import { esc } from "../itemtext";
import type { Pt } from "../mapdata";
import { areaOf } from "../journal";
import { PEOPLE, personOf } from "../people";
import { CRAFT_SKILL, type Mode, goesIn, isIngredient, keyResult, keyText, lacking } from "../recipes";
import { COPPER_PER_SILVER, ITEMS, SILVER_PER_GOLD, coinText } from "../rpg";
import type { WorldIndex } from "../schedule";
import type { People } from "../talk";
import { upperFirst } from "../talk";
import type { Company, Employee, Goods, Meet } from "./company";
import { MONSTERS, ORDERS, huntable, hunted, huntsGreat } from "./danger";
import { type Ledger, RECKON, byMake, innName, names, openWares, unable } from "./ledger";
import type { Way } from "./routes";
import {
  type DealStep, type GoodsWish, HOME, type Lodging, type Named, type PlaceRef, type Plan, type PotStep, type Spot, type Step, type StepOf, type WorkStep,
  type Timetable, type TradeWish, type WorkKind, buildingOf, clockText, dayBegins, isDeal, isPot, isWork, lodgingPlace, placeOfStep, potsEnd, timetable,
} from "./schedule";
import { HAUNT_WISHES, forageWishes, wishName } from "./wishes";
import type { Staff } from "./staff";

/** What the pages need from the game. */
export interface PagesHost {
  people: People;
  staff: Staff;
  ledger: Ledger;
  islandMap: IslandMap;
  world: WorldIndex;
  /** The buildings looked at, and the one the desk is in. */
  looked(): string[];
  here(): string;
  /** Something was changed: saved, and drawn again, with a word on it. */
  moved(text?: string, good?: boolean): void;
  draw(): void;
}

const NAMES: Record<Step["do"], string> = {
  go: "Go to", forage: "Forage", fish: "Fish", chop: "Cut wood", hunt: "Hunt", brew: "Brew", cook: "Cook", pickup: "Pick up", dropoff: "Drop off", buy: "Buy",
  sell: "Sell", wait: "Wait", rest: "Rest",
};
const ICONS: Record<Step["do"], string> = { go: "→", forage: "❧", fish: "≈", chop: "⚒", hunt: "➶", brew: "⚗", cook: "♨", pickup: "↑", dropoff: "↓", buy: "+", sell: "¤", wait: "◷", rest: "☾" };
const WOODS = ["firewood", "sound_timber", "yew_stave"];
/** What a schedule can be begun with: a day of some work, or a day or two with trade in it. */
type Ready = WorkKind | "market" | "trade" | "empty";
const READY: [what: Ready, name: string, title: string][] = [
  ["forage", "Forage and home", "Foraging"], ["fish", "Fish and home", "Fishing"], ["chop", "Cut wood and home", "Woodcutting"], ["hunt", "Hunt and home", "Hunting"],
  ["market", "Fish and sell", "Fish for market"], ["trade", "Two days' trade", "Trade"], ["empty", "An empty day", ""],
];
const MEETS: [Meet, string][] = [["unless_outmatched", "Fight, unless outmatched"], ["fight", "Fight to the end"], ["run", "Run"]];
/** Pots' worth a new step at the pot asks for. */
const POTS = 6;

const option = (value: string, name: string, on = false) => `<option value="${esc(value)}"${on ? " selected" : ""}>${esc(name)}</option>`;
const button = (work: string, name: string, v: string | number = "", more = "") => `<span class="go" data-work="${work}" data-v="${esc(String(v))}" ${more}>${name}</span>`;
const goodsText = (goods: Goods) => Object.entries(goods).map(([i, n]) => `${n} ${ITEMS[i].name.toLowerCase()}`).join(", ");
/** How long, in words: "2 h 10". */
const spanText = (hours: number) => {
  const m = Math.round(hours * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`;
};

export class PlanPages {
  private plan: string | null = null;
  private day = 0;
  private step = 0;
  /** The schedule the player has been asked whether they mean to throw away. */
  private sure: string | null = null;
  /** The map under the editor: one canvas, put into each page drawn. */
  private readonly canvas = document.createElement("canvas");
  private readonly view: MapView = { zoom: 1, cx: 0, cy: 0 };
  private mouse: Vec2 | null = null;
  /** The schedule and day the map was last set to show the whole of. */
  private fitted = "";
  /** The page was drawn while some times, or the way between two places, were not known yet. */
  private waiting = false;

  constructor(private readonly host: PagesHost) {
    const { islandMap } = host;
    mapControls(this.canvas, {
      pan: (dx, dy) => islandMap.mapPan(dx, dy, this.canvas, this.view),
      zoom: (by, at) => islandMap.mapZoom(by, at, this.canvas, this.view),
      click: (x, y) => this.pick(x, y),
      hover: (at) => (this.mouse = at),
    });
  }

  private get company(): Company {
    return this.host.people.company;
  }

  private get clock(): number {
    return this.host.people.clock;
  }

  /** The desk is opened, or turned to another page. */
  turn(): void {
    this.sure = null;
    this.fitted = "";
    // Its maps' work data is wanted soon.
    for (const b of Object.keys(this.company.buildings)) this.host.ledger.routes.work(BUILDINGS[b].map);
  }

  /** Opens a schedule in the editor. */
  openPlan(id: string): void {
    if (this.company.plans[id]) this.open(id);
  }

  html(): string {
    this.waiting = false;
    return this.plansHtml();
  }

  /** The page is in the window: the map goes in its place. */
  drawn(root: HTMLElement): void {
    const box = root.querySelector(".planmap");
    if (!box) return;
    box.append(this.canvas);
    const key = `${this.plan}/${this.day}`;
    if (this.fitted === key) return;
    this.fitted = key;
    const p = this.company.plans[this.plan!];
    this.host.islandMap.mapFit(this.daySpots(p, this.day).map((s) => this.world(s)), this.canvas, this.view);
  }

  /** Every frame while the desk is open. */
  update(): void {
    if (this.waiting && !this.host.ledger.routes.loading) {
      const at = document.activeElement;
      if (at instanceof HTMLInputElement || at instanceof HTMLSelectElement) return;
      this.waiting = false;
      this.host.draw();
    }
    if (this.canvas.isConnected) this.drawMap();
  }

  // ------------------------------------------------------------ what each is to do

  /** A word on what everyone with work to do is at, for the overview: those who are out together in one line, and those
   *  at home who will set out together, or wait for the same people. */
  todayHtml(): string {
    const { company } = this;
    const groups = new Map<string, string[]>();
    for (const e of company.staff()) {
      const out = company.outWith(e.id);
      if (!out && !e.plan) continue;
      const key = out ? out.id : `${e.building}/${e.plan}/${this.statusText(e.id)}${e.alone ? `/${e.id}` : ""}`;
      groups.set(key, [...(groups.get(key) ?? []), e.id]);
    }
    if (!groups.size) return "";
    return `<h3>Your people today</h3><div class="list today" data-list="today"><table class="holdings"><tbody>${[...groups.values()].map((ids) => {
      const e = company.employees[ids[0]];
      return `<tr data-who="${e.id}" title="Open ${ids.length > 1 ? "the first one's" : "their"} page"><td><b>${esc(names(ids))}</b><small>${esc([upperFirst(BUILDINGS[e.building].name), e.plan ? company.plans[e.plan].name : ""].filter(Boolean).join(" · "))}</small></td>
        <td>${esc(this.statusText(e.id))}</td><td>${esc(this.carried(e.id))}</td></tr>`;
    }).join("")}</tbody></table></div>`;
  }

  /** What someone has with them, between them all, if they are out. */
  private carried(id: string): string {
    const c = this.company.outWith(id);
    const what = c ? [goodsText(c.pack), c.purse ? coinText(c.purse) : ""].filter(Boolean) : [];
    return what.length ? `Carrying ${what.join(", and ")}` : "";
  }

  /** What someone is doing now, and until when. */
  statusText(id: string): string {
    const { text, until } = this.host.ledger.statusOf(id, this.clock);
    const day = until === undefined ? 0 : Math.floor(until / 24) - Math.floor(this.clock / 24);
    const when = until === undefined ? "" : `${day === 1 ? " tomorrow" : day > 1 ? ` in ${day} days` : ""} ${/setting out|set off/.test(text) ? "at" : "until"} ${clockText(until)}`;
    return text + when;
  }

  /** Why someone can't do some of the work on their schedule, when nobody who goes with them can either. */
  private lacks(e: Employee): string[] {
    const { staff } = this.host;
    const ids = [e, ...this.company.mates(e)].map((m) => m.id);
    const works = new Set((e.plan ? this.company.plans[e.plan]?.days ?? [] : []).flat().flatMap((s) => (isWork(s) ? [s.do] : [])));
    return [...works].flatMap((w) => {
      const why = ids.map((id) => unable(id, staff.who(id).kit, w));
      return why.some((x) => !x) ? [] : [`${NAMES[w]}: ${ids.map((id, i) => `${personOf(id).name} ${why[i]}`).join(", ")}`];
    });
  }

  /** The list of schedules to give someone, as it stands for them. */
  planSelect(e: Employee): string {
    return `<select data-set="plan" data-v="${e.id}" title="The schedule they keep">${option("", "None: stays at home", !e.plan)}${Object.values(this.company.plans).map((p) => option(p.id, p.name, p.id === e.plan)).join("")}</select>`;
  }

  /** Someone's work, on their page: their schedule, with whom, and their orders. */
  workHtml(e: Employee): string {
    const { company } = this;
    const orders = e.orders ?? ORDERS;
    const mates = company.mates(e).map((m) => m.id);
    const others = company.staff(e.building).filter((m) => m !== e && m.plan && m.plan === e.plan);
    const out = company.outWith(e.id);
    const from = e.plan && (out ? out.plan !== e.plan : e.planFrom > Math.floor(this.clock / 24)) ? ` <small>${out ? "once they are home" : `from ${esc(dateText(e.planFrom * 24))}`}</small>` : "";
    const who = !e.plan ? "" : e.alone ? `Goes alone${others.length ? `, though ${names(others.map((m) => m.id))} ${others.length > 1 ? "keep" : "keeps"} the same schedule` : ""}.`
      : mates.length ? `Goes with ${names(mates)}.` : others.length ? `${names(others.map((m) => m.id))} ${others.length > 1 ? "keep" : "keeps"} the same schedule, but ${others.length > 1 ? "go" : "goes"} alone.` : "Nobody else here keeps this schedule.";
    return `<div class="duty"><h3>Work</h3><p>${esc(this.statusText(e.id))}${this.carried(e.id) ? `<br>${esc(this.carried(e.id))}` : ""}</p>
      <label>Schedule ${this.planSelect(e)}${from}</label>
      <div class="topup" data-work="together" data-v="${e.id}" title="Those who work from the same building, keep the same schedule and have this ticked set out together, with one pack and one purse"><i class="box${e.alone ? "" : " on"}">${e.alone ? "" : "✓"}</i>Stays with others who keep the same schedule</div>
      ${who ? `<p class="dim">${esc(who)}</p>` : ""}${this.lacks(e).map((w) => `<p class="bad">${esc(w)}</p>`).join("")}
      <label>Meeting foes <select data-set="meet" data-v="${e.id}" title="Others of yours who are near come to help, unless they are to run">${MEETS.map(([m, name]) => option(m, name, m === orders.meet)).join("")}</select></label>
      <label>If it goes badly, make for <select data-set="fallback" data-v="${e.id}" title="Where they go when they have had to run, or are badly hurt, for the rest of the day. Those out together with different orders go home">${[HOME, ...Object.keys(company.buildings).filter((b) => b !== e.building)].map((b) => option(b, b === HOME ? "home" : BUILDINGS[b].name, b === orders.fallBack)).join("")}</select></label>
      ${e.plan ? `<div class="btns">${button("openplan", "Look at the schedule", e.plan)}</div>` : ""}</div>`;
  }

  // ------------------------------------------------------------ schedules

  /** Whom a schedule is worked out for: those who set out together by it (the most there are of them), of the building
   *  looked at if any there keep it. */
  private homeOf(p: Plan): { home: string; ids: string[]; from?: number } {
    const { company } = this;
    const looked = this.host.looked();
    const keep = company.staff().filter((e) => e.plan === p.id);
    const near = keep.filter((e) => looked.includes(e.building));
    const sets = (near.length ? near : keep).map((e) => [e, ...company.mates(e)]).sort((a, b) => b.length - a.length);
    const [first] = sets[0] ?? [];
    return { home: first?.building ?? (looked.length === 1 ? looked[0] : this.host.here()), ids: (sets[0] ?? []).map((e) => e.id), from: first?.planFrom };
  }

  /** Where they are as a day begins: where the last one of the schedule ended. */
  private startOf(p: Plan, day: number, home: string): Spot {
    const last = day ? p.days[day - 1].at(-1) : undefined;
    const { routes } = this.host.ledger;
    const at = last?.do === "rest" ? lodgingPlace(last.at) : null;
    return at && !("building" in at && !BUILDINGS[buildingOf(at.building, home)]) ? routes.spot(at, home) : routes.door(home);
  }

  /** The number of the day that a schedule's day is next kept on (shopkeepers' days go by it). */
  private dateOf(p: Plan, day: number, from?: number): number {
    const today = Math.floor(this.clock / 24);
    let date = Math.max(today, from ?? 0);
    while (from !== undefined && (date - from) % p.days.length !== day) date++;
    return date;
  }

  /** A day worked out by the ledger's own sums: its times, and each step's place and the way there from the
   *  one before (null: none, or not known yet). */
  private outline(p: Plan, day: number): { table: Timetable; ways: { to: Spot | null; way: Way | null }[] } {
    const steps = p.days[day];
    const { home, ids, from: first } = this.homeOf(p);
    const { ledger } = this.host;
    const midnight = this.dateOf(p, day, first) * 24;
    const ways: { to: Spot | null; way: Way | null }[] = steps.map(() => ({ to: null, way: null }));
    let from = this.startOf(p, day, home);
    const table = timetable(steps, dayBegins(steps), (b) => this.company.owns(b), (i, t) => {
      const trip = ledger.trip(steps[i], from, midnight, t, home, ids);
      if (trip === undefined) this.waiting = true;
      if (!trip || typeof trip === "string" || !placeOfStep(steps[i])) return trip;
      ways[i] = { to: trip.to, way: ledger.routes.way(from, trip.to) ?? null };
      from = trip.to;
      return trip;
    });
    // What can't be done is still shown where it would be.
    steps.forEach((s, i) => {
      const at = placeOfStep(s);
      if (ways[i].to || !at || "who" in at || ("building" in at && !BUILDINGS[buildingOf(at.building, home)]) || ("inn" in at && !INNS[at.inn])) return;
      ways[i].to = ledger.routes.spot(at, home);
    });
    return { table, ways };
  }

  private placeName(p: PlaceRef): string {
    if ("who" in p) return PEOPLE[p.who]?.name ?? "somebody";
    if ("inn" in p) return INNS[p.inn] ? innName(p.inn) : "an inn";
    return "building" in p ? (p.building === HOME ? "home" : BUILDINGS[p.building]?.name ?? "nowhere") : p.name;
  }

  private stepText(s: Step): string {
    if (s.do === "wait") return "Wait where they are";
    const place = this.placeName(placeOfStep(s)!);
    if (s.do === "rest") return typeof s.at === "object" && "camp" in s.at ? `Camp at ${place}` : `Rest at ${place}`;
    if (isDeal(s)) return `${NAMES[s.do]} ${s.do === "buy" ? "from" : "to"} ${place}`;
    if (isPot(s)) {
      const { n, recipes } = s;
      if (!recipes?.length) return `${NAMES[s.do]} at ${place}`;
      if (recipes === "any") return `${NAMES[s.do]} ${n === "all" ? "whatever they can" : `${n} of anything`} at ${place}`;
      const kinds = new Set(recipes.map((key) => this.makes(key)));
      const [one] = kinds;
      return `${NAMES[s.do]} ${kinds.size > 1 ? `${n === "all" ? "all they can" : `${n} each`} of ${kinds.size} things` : n === "all" ? `all the ${one} they can` : `${n} × ${one}`} at ${place}`;
    }
    if (s.do === "go") return place === "home" ? "Go home" : `Go to ${place}`;
    return `${NAMES[s.do]} at ${place}`;
  }

  /** What a step is about, in a line. */
  private stepMore(s: Step): string {
    if (isWork(s)) return `${this.wantsText(s.do, s.only)}, within ${s.range} m`;
    const list = (goods: TradeWish[]) => goods.map((g) => `${g.n === "all" ? "all" : g.n} ${ITEMS[g.item]?.name.toLowerCase()}${g.limit ? ` at ${s.do === "buy" ? "most" : "least"} ${coinText(g.limit)}` : ""}`).join(", ");
    if (isPot(s)) return (!s.recipes?.length ? "Nothing chosen" : s.recipes === "any" ? "Any recipe you know" : s.recipes.length === 1 ? keyText(s.recipes[0]) : [...new Set(s.recipes.map((key) => this.makes(key)))].join(", "))
      + (s.until !== undefined ? `, until ${clockText(s.until)}` : "");
    if (isDeal(s)) return s.goods === "found" ? "What they have got" : list(s.goods) || "Nothing chosen";
    if (s.do === "pickup") return [list(s.goods), s.coins ? coinText(s.coins) : ""].filter(Boolean).join(", and ") || "Nothing chosen";
    if (s.do === "dropoff") return `${s.goods === "found" ? "What they have got" : s.goods === "all" ? "All they carry" : list(s.goods) || "No goods"}${s.coins ? ", and the money" : ""}`;
    return "";
  }

  private wantsText(work: WorkKind, only?: string[]): string {
    if (work === "hunt") return only?.length ? only.map((o) => (o === MONSTERS ? "What preys on people" : DEFS[o as SheetKey]?.name ?? o)).join(", ") : "Wild game";
    if (!only?.length) return work === "forage" ? "Whatever grows there" : work === "fish" ? "Whatever bites" : "Any wood";
    return only.map(wishName).join(", ");
  }

  /** What a recipe makes, by its key. */
  private makes(key: string): string {
    return ITEMS[keyResult(key) ?? ""]?.name ?? "something";
  }

  private plansHtml(): string {
    const plans = Object.values(this.company.plans);
    if (!this.plan || !this.company.plans[this.plan]) {
      this.plan = plans[0]?.id ?? null;
      this.day = this.step = 0;
    }
    const p = this.plan ? this.company.plans[this.plan] : null;
    const add = `<div class="btns"><span class="dim">New schedule:</span>${READY.map(([what, name]) => button("addplan", name, what)).join("")}</div>`;
    if (!p) return `<h3>Schedules</h3>${add}<p class="empty">No schedules yet. Begin with one of these, and change it as you like. Any number of people can keep the same one.</p>`;
    this.day = Math.min(this.day, p.days.length - 1);
    const steps = p.days[this.day];
    this.step = Math.min(this.step, steps.length - 1);
    const { table } = this.outline(p, this.day);
    const { home, ids } = this.homeOf(p);
    const rows = table.rows.map(({ step, timing, fault, warning }, i) => {
      const when = !timing ? "" : step.do === "rest" ? clockText(timing.begin) : step.do === "go" ? `${clockText(timing.leave)} – ${clockText(timing.arrive)}`
        : timing.end > timing.begin ? `${clockText(timing.begin)} – ${clockText(timing.end)}` : clockText(timing.begin);
      const walk = timing && step.do !== "go" && timing.arrive - timing.leave > 0.02 ? `${spanText(timing.arrive - timing.leave)} on the way` : "";
      const note = fault ? `<small class="bad">${esc(fault)}</small>` : warning ? `<small class="heed">${esc(warning)}</small>` : "";
      return `<div class="row stage${i === this.step ? " on" : ""}${fault ? " wrong" : ""}" data-work="step" data-v="${i}"><span class="when">${when || "·"}</span><i>${ICONS[step.do]}</i>
        <div class="nm"><b>${esc(this.stepText(step))}</b><small>${[walk, esc(this.stepMore(step))].filter(Boolean).join(" · ")}</small>${note}</div></div>`;
    }).join("");
    const nextBegins = dayBegins(p.days[(this.day + 1) % p.days.length]) + 24;
    const sleep = table.rest === null ? null : nextBegins - table.rest;
    const tired = sleep !== null && sleep < COMPANY.sleep
      ? `<p class="bad">${sleep > 0 ? `They have only ${spanText(sleep)} to rest before the next day begins` : "They are not back before the next day begins"}</p>` : "";
    const days = p.days.map((_, i) => `<span class="tab${i === this.day ? " on" : ""}" data-work="day" data-v="${i}">Day ${i + 1}</span>`).join("");
    return `<div class="planhead">${plans.length > 1 ? `<select data-set="openplan">${plans.map((x) => option(x.id, x.name, x === p)).join("")}</select>` : ""}
        <input data-set="planname" value="${esc(p.name)}" maxlength="40" spellcheck="false" title="Its name">
        ${button("copyplan", "Copy")}${this.sure === p.id ? `${button("dropplan", "Throw it away: yes").replace('"go"', '"go danger"')}${button("keep", "No")}` : button("ask", "Throw it away…", p.id)}${add}</div>${this.keepersHtml(p)}
      <nav class="days">${days}${button("addday", "Copy this day to a new one")}${p.days.length > 1 ? button("dropday", "Take this day out") : ""}
        <span class="dim">${p.days.length > 1 ? "Then it begins again. " : "Every day the same. "}Worked out from ${esc(BUILDINGS[home].name)}${ids.length ? `, for ${esc(names(ids))}` : ""}.</span></nav>
      <div class="editor"><section><div class="list steps" data-list="steps">${rows}</div>${tired}
          <div class="btns adds"><span class="dim">Add:</span>${(Object.keys(NAMES) as Step["do"][]).filter((d) => d !== "rest").map((d) => button("addstep", NAMES[d], d)).join("")}</div></section>
        <section class="set">${this.settingsHtml(steps[this.step])}</section>
        <section class="planmap"></section></div>`;
  }

  /** Everyone in the buildings looked at, to be given the schedule or not. */
  private keepersHtml(p: Plan): string {
    const { company } = this;
    const all = this.host.looked().flatMap((b) => company.staff(b));
    const more = company.staff().filter((e) => e.plan === p.id && !all.includes(e)).length;
    const chips = all.map((e) => {
      const other = e.plan && e.plan !== p.id ? company.plans[e.plan].name : "";
      const best = abilities(this.host.staff.who(e.id).kit).skills.slice(0, 3).map((s) => `${s.name} ${s.level}`).join(", ") || "No skills to speak of";
      return `<span class="tab${e.plan === p.id ? " on" : ""}" data-work="give" data-v="${e.id}" title="${esc(`${best}.${other ? ` Keeps ${other} now.` : ""}${e.alone ? " Goes alone." : ""}`)}">${esc(personOf(e.id).name)}${other ? ` <small>${esc(other)}</small>` : ""}</span>`;
    }).join("");
    return `<div class="chips keepers"><span class="dim">Kept by</span>${chips || `<span class="dim">nobody: no one works here yet</span>`}${more ? `<span class="dim">and ${more} elsewhere</span>` : ""}</div>`;
  }

  private hours(set: string, value: number | undefined, none: string): string {
    const all = Array.from({ length: 48 }, (_, i) => (i + (set === "until" ? 1 : 0)) / 2);
    if (value !== undefined && !all.includes(value)) all.push(value);
    return `<select data-set="${set}">${none || value === undefined ? option("", none || "Choose…", value === undefined) : ""}${all.map((h) => option(String(h), h === 24 ? "midnight" : clockText(h), h === value)).join("")}</select>`;
  }

  private buildings(set: string, value: string): string {
    return `<select data-set="${set}">${option(HOME, "Where they live", value === HOME)}${Object.keys(this.company.buildings).map((b) => option(b, upperFirst(BUILDINGS[b].name), b === value)).join("")}</select>`;
  }

  /** The chosen step's settings. */
  private settingsHtml(s: Step): string {
    const last = s.do === "rest";
    const i = this.step;
    const steps = this.company.plans[this.plan!].days[this.day];
    const out = [`<h3>${NAMES[s.do]}${last ? "" : `<small class="moves"><a data-work="up"${i ? "" : ` class="off"`}>Earlier</a><a data-work="down"${i < steps.length - 2 ? "" : ` class="off"`}>Later</a><a data-work="dropstep">Take out</a></small>`}</h3>`];
    const line = (name: string, html: string) => out.push(`<div class="line"><span>${name}</span><div>${html}</div></div>`);
    if (last) {
      line("Where", this.lodgingHtml(s.at));
      if (typeof s.at === "object" && "camp" in s.at) line("Call it", `<input data-set="placename" value="${esc(s.at.camp.name)}" maxlength="40" spellcheck="false">`);
      out.push(`<p class="dim">Every day ends with a rest, until the next begins.</p>`);
      return out.join("");
    }
    if (isPot(s)) {
      this.potSettings(s, line, out);
      return out.join("");
    }
    if (isDeal(s)) {
      this.dealSettings(s, line, out);
      return out.join("");
    }
    if (s.do === "go" || isWork(s)) {
      const at = s.do === "go" ? s.to : s.at;
      const own = s.do === "go" ? `<optgroup label="Your buildings">${[HOME, ...Object.keys(this.company.buildings)].map((b) => option(`b:${b}`, b === HOME ? "Where they live" : upperFirst(BUILDINGS[b].name), "building" in at && at.building === b)).join("")}</optgroup>` : "";
      const labels = this.host.world.overworld.labels ?? [];
      const group = (kind: "town" | "other", name: string) => `<optgroup label="${name}">${labels.map((l, k) => [l, k] as const).filter(([l]) => (l.kind === "town") === (kind === "town"))
        .sort(([a], [b]) => a.name.localeCompare(b.name)).map(([l, k]) => option(`l:${k}`, upperFirst(l.name))).join("")}</optgroup>`;
      const here = "name" in at ? option("", upperFirst(at.name), true) : "";
      const dens = s.do === "hunt" ? `<optgroup label="Underground">${this.dens().map((id) => option(`d:${id}`, upperFirst(this.host.world.places![id].name))).join("")}</optgroup>` : "";
      line("Where", `<select data-set="place">${here}${own}${group("town", "Towns")}${group("other", "The country")}${dens}</select><p class="dim">Or click the place on the map.</p>`);
      if ("name" in at) line("Call it", `<input data-set="placename" value="${esc(at.name)}" maxlength="40" spellcheck="false">`);
    }
    if (s.do === "go") line("Set off", this.hours("from", s.from, "As soon as they can"));
    if (isWork(s)) {
      line("How far about", `<input type="range" data-set="range" min="${COMPANY.range.least}" max="${COMPANY.range.most}" step="1" value="${s.range}"> <em data-range>${s.range} m</em>`);
      const n = this.host.ledger.sites(s.do === "fish" ? { ...s, only: undefined } : s);
      if (n === undefined) this.waiting = true;
      const what = { forage: ["plant", "plants"], fish: ["place to cast from", "places to cast from"], chop: ["tree or fallen log", "trees and fallen logs"], hunt: ["creature", "creatures"] }[s.do];
      if (s.do === "hunt") out.push(`<p class="${n === 0 ? "bad" : "dim"}">${n === undefined ? "…" : n ? `${n} such ${what[n === 1 ? 0 : 1]} ${n === 1 ? "has its" : "have their"} ground in reach` : "None such have their ground in reach"}</p>`);
      else out.push(`<p class="${n === 0 ? "bad" : "dim"}">${n === undefined ? "…" : n ? `${n} ${what[n === 1 ? 0 : 1]} in reach that ${n === 1 ? "gives" : "give"} it` : s.do === "fish" ? "There is no shore to cast from in the circle" : "There is nothing of the kind in reach"}</p>`.replace(/ that gives? it/, s.do === "fish" ? "" : "$&"));
      if (s.do === "fish" && n === 0 && this.host.ledger.shore(s)) out.push(`<p class="dim">They would go to the nearest shore to it. Move the circle, or make it wider, to choose one.</p>`);
      if (s.do === "fish" && n && this.host.ledger.sites(s) === 0) out.push(`<p class="dim">No water like what you asked for is in the circle, so they cast wherever they can along its shore.</p>`);
      line("Begin", this.hours("from", s.from, "As soon as they can"));
      line("Until", this.hours("until", s.until, ""));
      if (s.do === "fish") line("Where to cast", this.castsHtml(s));
      line("What", s.do === "hunt" ? this.preyHtml(s.only) : this.wantsHtml(s.do, s.only));
      if (s.do === "hunt") {
        if (huntsGreat(s.only)) out.push(`<p class="bad">That is a great beast. People may well die of this. People keep clear of such unless it is named, and those told to fight unless outmatched will most likely turn back.</p>`);
        out.push(`<div class="topup" data-work="dress" title="It takes a knife, and the craft: Butchery for the meat, Skinning for the hide"><i class="box${s.dress === false ? "" : " on"}">${s.dress === false ? "" : "✓"}</i>Cut up and skin what they kill</div>`);
      }
    }
    if (s.do === "wait") line("Until", this.hours("until", s.until, ""));
    if (s.do === "pickup" || s.do === "dropoff") {
      line("Where", this.buildings("at", s.at));
      line("Not before", this.hours("from", s.from, "Any time"));
      if (s.do === "dropoff") {
        const how = Array.isArray(s.goods) ? "list" : s.goods;
        line("What", `<select data-set="dropwhat">${option("found", "What they have got", how === "found")}${option("all", "All they carry", how === "all")}${option("list", "Only these", how === "list")}</select>`);
      }
      if (Array.isArray(s.goods)) out.push(this.goodsHtml(s.goods, s.do === "pickup" ? s.at : null));
      if (s.do === "pickup") {
        const c = s.coins ?? 0;
        const coin = (name: string, n: number) => `<label><input type="number" min="0" step="1" data-set="coins" data-coin="${name}" value="${n || ""}"><i class="coin ${name}" title="${upperFirst(name)}"></i></label>`;
        line("Money", `<div class="sum">${coin("gold", Math.floor(c / (SILVER_PER_GOLD * COPPER_PER_SILVER)))}${coin("silver", Math.floor(c / COPPER_PER_SILVER) % SILVER_PER_GOLD)}${coin("copper", c % COPPER_PER_SILVER)}</div>`);
      } else out.push(`<div class="topup" data-work="money"><i class="box${s.coins ? " on" : ""}">${s.coins ? "✓" : ""}</i>And all the money they carry, into the till</div>`);
    }
    return out.join("");
  }

  /** Where a night is spent: the player's buildings, inns whose keeper they know, or a camp. */
  private lodgingHtml(at: Lodging): string {
    const { people } = this.host;
    const inns = Object.entries(INNS).filter(([id, i]) => people.all[i.keeper]?.talks || (typeof at === "object" && "inn" in at && at.inn === id));
    const is = (id: string) => typeof at === "object" && "inn" in at && at.inn === id;
    const camp = typeof at === "object" && "camp" in at;
    return `<select data-set="lodging"><optgroup label="Your buildings">${[HOME, ...Object.keys(this.company.buildings)].map((b) => option(`b:${b}`, b === HOME ? "Where they live" : upperFirst(BUILDINGS[b].name), at === b)).join("")}</optgroup>
      ${inns.length ? `<optgroup label="Inns">${inns.map(([id, i]) => option(`i:${id}`, `${upperFirst(innName(id))}, ${coinText(i.bed)} a head`, is(id))).join("")}</optgroup>` : ""}
      <optgroup label="In the open">${option("camp", "A camp", camp)}</optgroup></select><p class="dim">${camp ? "Click the place on the map. It costs nothing."
    : typeof at === "object" ? "Paid from what they carry. Without the money they sleep in the open." : "Inns whose keeper you have talked with can be chosen too."}</p>`;
  }

  private potSettings(s: PotStep, line: (name: string, html: string) => void, out: string[]): void {
    const { company } = this;
    const { ledger } = this.host;
    const { home, ids } = this.homeOf(company.plans[this.plan!]);
    const any = s.recipes === "any";
    const chosen = Array.isArray(s.recipes) ? s.recipes : [];
    // By what they make: all the ways to it that the player knows.
    const known = byMake(ledger.known(s.do));
    const byName = (a: string, b: string) => ITEMS[a].name.localeCompare(ITEMS[b].name);
    const made = [...new Set(chosen.flatMap((key) => keyResult(key) ?? []))];
    const more = [...known.keys()].filter((item) => !made.includes(item)).sort(byName);
    line("Where", this.buildings("at", s.at));
    line("Not before", this.hours("from", s.from, "Any time"));
    line("Done by", this.hours("until", s.until, s.n === "all" ? `Bedtime (${clockText(potsEnd({ ...s, until: undefined }))})` : "Whenever that is"));
    const have = company.goods([buildingOf(s.at, home)]);
    const keep = s.keep ?? {};
    const spare = new Map(Object.entries(have).map(([item, n]): [string, number] => [item, keep[item] === "all" ? 0 : n - ((keep[item] as number) ?? 0)]).filter(([, n]) => n > 0));
    const needs = (key: string) => {
      const lack = lacking(key, spare);
      return lack.length ? `the store still needs ${lack.join(", ")}` : "";
    };
    const picked = made.map((item) => {
      const ways = [...new Set([...(known.get(item) ?? []), ...chosen.filter((key) => keyResult(key) === item)])];
      const [way] = ways;
      const how = ways.length === 1 ? [keyText(way), needs(way)].filter(Boolean).join(" · ") : "Made any of these ways:";
      const chips = ways.length === 1 ? "" : `<div class="chips ways">${ways.map((key) => `<span class="tab${chosen.includes(key) ? " on" : ""}" data-work="recipe" data-v="${esc(key)}" title="${esc(upperFirst(needs(key) || "There is enough in the store"))}">${esc(keyText(key))}</span>`).join("")}</div>`;
      return `<div class="row"><div class="ic">${iconSvg(ITEMS[item].icon, ITEMS[item].tint)}</div><div class="nm"><b>${esc(ITEMS[item].name)}</b><small>${esc(how)}</small></div>
        <span class="moves"><a data-work="dropmade" data-v="${item}">✕</a></span></div>${chips}`;
    }).join("");
    line("What", known.size || chosen.length ? `<div class="chips"><span class="tab${any ? " on" : ""}" data-work="recipe" data-v="any" title="Whatever there is enough for, what is worth most first">Any recipe you know</span></div>
      ${any ? "" : `<div class="goods">${picked}${more.length ? `<select data-set="recipe">${option("", made.length ? "And…" : "Choose…", true)}${more.map((item) => option(item, ITEMS[item].name)).join("")}</select>` : ""}</div>`}`
      : `<p class="dim">You know no recipe for that yet. What you have made or learned, they can make.</p>`);
    const all = s.n === "all";
    line("How many", `<div class="chips"><span class="tab${all ? " on" : ""}" data-work="potall">As many as they can</span>${all ? "" : `<label><input type="number" min="1" step="1" data-set="potn" value="${s.n}">${any ? " in all" : made.length > 1 ? " of each" : ""}</label>`}</div>`);
    if (!s.recipes?.length) return;
    const hand = ledger.best(ids, CRAFT_SKILL[s.do]);
    const could = any || all ? ledger.potsOf(s, home, hand?.level ?? 1) : null;
    out.push(`<p class="dim">${hand ? `${esc(personOf(hand.id).name)} would stand over the pot (${upperFirst(CRAFT_SKILL[s.do])} ${hand.level}). ` : ""}They use what they carry, then what is in the store, and carry what they make.${could ? (could.n ? ` There is enough in the store now for ${could.hours < RECKON ? `${could.n}: ${spanText(could.hours)} of work` : "days of work"}.` : " There is not enough in the store now for any.") : ""}</p>`);
    const fits = Object.keys(have).filter((id) => (any ? isIngredient(id) : chosen.some((key) => goesIn(key, id))) && keep[id] === undefined).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
    const rows = Object.entries(keep).map(([id, n]) => `<div class="row" data-item="${id}"><div class="ic">${iconSvg(ITEMS[id].icon, ITEMS[id].tint)}</div><div class="nm"><b>${esc(ITEMS[id].name)}</b><small>${have[id] ?? 0} in the store</small></div>
      <input type="number" min="1" step="1" data-set="keepn" data-v="${id}" value="${n === "all" ? "" : n}" placeholder="all" title="How many are left there; empty to use none"><span class="moves"><a data-work="dropkeep" data-v="${id}">✕</a></span></div>`).join("");
    line("Leave there", `<div class="goods">${rows}${fits.length ? `<select data-set="addkeep">${option("", "Something not to use up…", true)}${fits.map((id) => option(id, `${ITEMS[id].name} (${have[id]})`)).join("")}</select>` : rows ? "" : `<p class="dim">Nothing is in the store that they would use.</p>`}</div>`);
  }

  /** The shops the player has traded at, that sell to the company's people, or buy. */
  private shops(what: "buy" | "sell"): { who: string; place: string }[] {
    const { routes } = this.host.ledger;
    return Object.keys(this.host.people.journal.shops).flatMap((who) => {
      const shop = PEOPLE[who]?.shop;
      if (!shop || (what === "buy" ? !openWares(who).length : !shop.buys?.length && !shop.buysKinds?.length)) return [];
      const at = this.host.ledger.haunts(who)[0];
      return at ? [{ who, place: routes.mapName(at.map) }] : [];
    }).sort((a, b) => a.place.localeCompare(b.place) || PEOPLE[a.who].name.localeCompare(PEOPLE[b.who].name));
  }

  /** The one of the shops that buy a thing (or anything) that is nearest to a building. */
  private buyer(item: string | null, home: string, notIn?: string): string {
    const { ledger } = this.host;
    const door = this.world(ledger.routes.door(home));
    const far = ({ who }: { who: string }) => {
      const at = this.world(ledger.haunts(who)[0]);
      return Math.hypot(at[0] - door[0], at[1] - door[1]);
    };
    return this.shops("sell").filter(({ who }) => (!item || ledger.market(who, [], this.clock).offer(item) !== null) && ledger.haunts(who)[0].map !== notIn).sort((a, b) => far(a) - far(b))[0]?.who ?? "";
  }

  private dealSettings(s: DealStep, line: (name: string, html: string) => void, out: string[]): void {
    const { company } = this;
    const { journal } = this.host.people;
    const shops = this.shops(s.do);
    const groups = [...new Set(shops.map((x) => x.place))].map((place) => `<optgroup label="${esc(place)}">${shops.filter((x) => x.place === place)
      .map(({ who }) => option(who, `${PEOPLE[who].name}, ${PEOPLE[who].shop!.name}`, who === s.who)).join("")}</optgroup>`).join("");
    line("Whom", shops.length ? `<select data-set="who">${s.who ? "" : option("", "Choose…", true)}${groups}</select>` : `<p class="dim">Trade with a shopkeeper yourself first: then your people can.</p>`);
    line("Not before", this.hours("from", s.from, "Any time"));
    if (!s.who || !PEOPLE[s.who]?.shop) return;
    const { ids } = this.homeOf(company.plans[this.plan!]);
    const hand = this.host.ledger.best(ids, "trading");
    const market = this.host.ledger.market(s.who, ids, this.clock);
    if (s.do === "sell") line("What", `<select data-set="dropwhat">${option("found", "What they have got", s.goods === "found")}${option("list", "Only these", s.goods !== "found")}</select>`);
    const now = (item: string): number | null => {
      if (s.do === "sell") return market.offer(item);
      const w = openWares(s.who).find((x) => x.item === item);
      return w ? market.askAt(w, market.stock(item)) : null;
    };
    const coins = (v: number | null) => (v === null ? "not traded here" : `${coinText(v)} now`);
    if (Array.isArray(s.goods)) {
      const { goods } = s;
      const field = (set: string, i: number, value: number | "all" | undefined, title: string, empty: string) => `<label title="${title}"><input type="number" min="1" step="1" data-set="${set}" data-v="${i}" value="${value === "all" || value === undefined ? "" : value}" placeholder="${empty}"></label>`;
      const rows = goods.map((g, i) => `<div class="row" data-item="${g.item}"><div class="ic">${iconSvg(ITEMS[g.item].icon, ITEMS[g.item].tint)}</div><div class="nm"><b>${esc(ITEMS[g.item].name)}</b><small>${coins(now(g.item))}</small></div>
        ${field("goodsn", i, g.n, s.do === "buy" ? "How many" : "How many; empty for all they have", s.do === "buy" ? "1" : "all")}
        ${field("limit", i, g.limit, s.do === "buy" ? "The most to pay apiece, in copper" : "The least to take apiece, in copper", "any")}
        ${s.do === "sell" ? field("hold", i, g.keep, "How many they hold on to", "none") : ""}<span class="moves"><a data-work="dropgoods" data-v="${i}">✕</a></span></div>`).join("");
      const wares = s.do === "buy" ? openWares(s.who).map((w) => w.item)
        : [...new Set([...Object.keys(company.goods(Object.keys(company.buildings))), ...Object.keys(journal.items), ...Object.keys(journal.recipes).flatMap((k) => keyResult(k) ?? [])])].filter((id) => ITEMS[id] && now(id) !== null);
      const more = [...new Set(wares)].filter((id) => !goods.some((g) => g.item === id)).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
      const head = goods.length ? `<div class="heads"><span>How many</span><span>${s.do === "buy" ? "At most" : "At least"}</span>${s.do === "sell" ? "<span>Keep</span>" : ""}</div>` : "";
      out.push(`<div class="goods deals">${head}${rows}<select data-set="addgoods">${option("", more.length ? "Add…" : "Nothing more", true)}${more.map((id) => option(id, `${ITEMS[id].name} (${coins(now(id))})`)).join("")}</select></div>`);
    }
    out.push(`<p class="dim">${hand ? `${esc(personOf(hand.id).name)} does the talking (Trading ${hand.level}). ` : ""}${s.do === "buy" ? "It is paid for from what they carry" : "The money stays in their purse until they drop it off"}. They wait up to ${COMPANY.trade.wait} hours for a shopkeeper who is asleep.</p>`);
  }

  private wishChip(only: string[], wish: string, name: string, more = ""): string {
    return `<span class="tab${only.includes(wish) ? " on" : ""}" data-work="want" data-v="${esc(wish)}">${esc(name)}${more}</span>`;
  }

  /** Where in the water they cast, with how many such places are in reach. */
  private castsHtml(s: WorkStep): string {
    const only = s.only ?? [];
    const chips = HAUNT_WISHES.map(({ wish, name }) => {
      const n = this.host.ledger.sites({ ...s, only: [wish] });
      return this.wishChip(only, wish, name, n === undefined ? "" : ` <small title="Places in reach">${n}</small>`);
    });
    return `<div class="chips"><span class="tab${only.some((o) => o.startsWith("haunt:")) ? "" : " on"}" data-work="want" data-v="haunt:">Anywhere</span>${chips.join("")}</div>`;
  }

  /** What a piece of work is for: kinds, and the things by name that the player knows of. */
  private wantsHtml(work: WorkKind, only: string[] = []): string {
    const known = (id: string) => !!this.host.people.journal.items[id];
    const things = only.filter((o) => !o.startsWith("haunt:"));
    const any = `<span class="tab${things.length ? "" : " on"}" data-work="want" data-v="">Anything</span>`;
    if (work === "chop") return `<div class="chips">${any}${WOODS.map((id) => this.wishChip(only, id, ITEMS[id].name)).join("")}</div>`;
    const names = (work === "fish" ? FISH.map((f) => f.id) : Object.keys(HABITAT)).filter((id) => known(id) && !only.includes(id)).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
    const byName = names.map((id) => option(id, ITEMS[id].name)).join("");
    if (work === "fish") return `<div class="chips">${any}${things.map((o) => this.wishChip(only, o, wishName(o))).join("")}</div>
      ${names.length ? `<select data-set="wantmore">${option("", "A fish you know…", true)}${byName}</select><p class="dim">Fish not asked for are put back.</p>` : `<p class="dim">Fish in your almanac can be asked for by name.</p>`}`;
    // The first groups are there to click; the rest, and things by name, are in the list, and shown once chosen.
    const groups = forageWishes();
    const shown = groups.slice(0, 2);
    const others = things.filter((o) => !shown.some((g) => g.wishes.some((w) => w.wish === o)));
    const rest = groups.slice(2).map((g) => ({ name: g.name, wishes: g.wishes.filter((w) => !only.includes(w.wish)) })).filter((g) => g.wishes.length);
    return `<div class="chips">${any}${others.map((o) => this.wishChip(only, o, wishName(o))).join("")}</div>
      ${shown.map((g) => `<div class="chips"><span class="dim">${esc(g.name)}</span>${g.wishes.map((w) => this.wishChip(only, w.wish, w.name)).join("")}</div>`).join("")}
      <select data-set="wantmore">${option("", "Something else…", true)}${rest.map((g) => `<optgroup label="${esc(g.name)}">${g.wishes.map((w) => option(w.wish, w.name)).join("")}</optgroup>`).join("")}${byName ? `<optgroup label="By name">${byName}</optgroup>` : ""}</select>
      <p class="dim">They bring whatever answers any of these.${names.length ? "" : " What is in your almanac can be asked for by name, too."}</p>`;
  }

  /** Hunting grounds under ground where the player has seen creatures. */
  private dens(): string[] {
    const seen = new Set(Object.entries(this.host.people.journal.creatures).filter(([kind]) => huntable(kind as SheetKey)).flatMap(([, c]) => Object.keys(c.places)));
    return Object.entries(this.host.world.places ?? {}).filter(([id, p]) => p.interior && seen.has(id) && Object.keys(p.lairs ?? {}).length).map(([id]) => id);
  }

  /** What a hunt is for: game, whatever preys on people, and the creatures by name that the player has seen. */
  private preyHtml(only: string[] = []): string {
    const name = (k: string) => `${DEFS[k as SheetKey].name}${DEFS[k as SheetKey].great ? " (a great beast)" : ""}`;
    const chip = (v: string, text: string, on: boolean) => `<span class="tab${on ? " on" : ""}" data-work="want" data-v="${v}">${esc(text)}</span>`;
    const more = (Object.keys(this.host.people.journal.creatures) as SheetKey[]).filter((k) => huntable(k) && !only.includes(k)).sort((a, b) => name(a).localeCompare(name(b)));
    return `<div class="chips">${chip("", "Wild game", !only.length)}${chip(MONSTERS, "What preys on people", only.includes(MONSTERS))}${only.filter((o) => o !== MONSTERS).map((o) => chip(o, name(o), true)).join("")}</div>
      ${more.length ? `<select data-set="wantmore">${option("", "A creature you know…", true)}${more.map((k) => option(k, name(k))).join("")}</select>` : `<p class="dim">Creatures in your almanac can be asked for by name.</p>`}`;
  }

  /** A list of goods and how many: from a building's store, or whatever there is or could be. */
  private goodsHtml(goods: GoodsWish[], at: string | null): string {
    const { company } = this;
    const { home } = this.homeOf(company.plans[this.plan!]);
    const have = at ? company.goods([buildingOf(at, home)]) : company.goods(Object.keys(company.buildings));
    const ids = new Set([...Object.keys(have), ...(at ? [] : [...Object.keys(this.host.people.journal.items).filter((id) => ITEMS[id]?.stacks), ...WOODS])]);
    const rows = goods.map((g, i) => `<div class="row" data-item="${g.item}"><div class="ic">${iconSvg(ITEMS[g.item].icon, ITEMS[g.item].tint)}</div><div class="nm"><b>${esc(ITEMS[g.item].name)}</b><small>${at ? `${have[g.item] ?? 0} in the store` : ""}</small></div>
      <input type="number" min="1" step="1" data-set="goodsn" data-v="${i}" value="${g.n === "all" ? "" : g.n}" placeholder="all" title="How many; empty for all there are"><span class="moves"><a data-work="dropgoods" data-v="${i}">✕</a></span></div>`).join("");
    const more = [...ids].filter((id) => !goods.some((g) => g.item === id)).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
    return `<div class="goods">${rows}<select data-set="addgoods">${option("", more.length ? "Add…" : "The store is empty", true)}${more.map((id) => option(id, `${ITEMS[id].name}${have[id] ? ` (${have[id]})` : ""}`)).join("")}</select></div>`;
  }

  // ------------------------------------------------------------ the map

  /** Where a spot is on the island; one underground, its mouth. */
  private world(spot: Spot): Pt {
    const { routes } = this.host.ledger;
    const { map, at } = routes.porch(spot);
    const o = routes.origin(map);
    return [at[0] + o[0], at[1] + o[1]];
  }

  private daySpots(p: Plan, day: number): Spot[] {
    return [this.startOf(p, day, this.homeOf(p).home), ...this.outline(p, day).ways.flatMap((w) => (w.to ? [w.to] : []))];
  }

  private drawMap(): void {
    const p = this.plan ? this.company.plans[this.plan] : undefined;
    if (!p) return;
    const steps = p.days[this.day];
    const { ways } = this.outline(p, this.day);
    const chosen = steps[this.step];
    this.host.islandMap.drawWith(this.canvas, this.view, (ctx, toCanvas, d) => {
      ctx.lineJoin = "round";
      const trace = (points: Pt[]) => {
        ctx.beginPath();
        for (const [x, y] of points) {
          const at = toCanvas(x, y);
          ctx.lineTo(at.x, at.y);
        }
      };
      const ring = (at: Pt, r: number) => {
        trace(Array.from({ length: 49 }, (_, i): Pt => [at[0] + Math.cos((i / 24) * Math.PI) * r, at[1] + Math.sin((i / 24) * Math.PI) * r]));
        ctx.closePath();
      };
      ways.forEach(({ way }, i) => {
        if (!way) return;
        trace(way.legs.flatMap((l) => l.points.map((at) => this.world({ map: l.map, at }))));
        ctx.strokeStyle = "rgba(20,12,4,0.7)";
        ctx.lineWidth = 5 * d;
        ctx.stroke();
        ctx.strokeStyle = i === this.step ? "#ffe08a" : "#d8c49a";
        ctx.lineWidth = 2.5 * d;
        ctx.stroke();
      });
      steps.forEach((s, i) => {
        if (!isWork(s)) return;
        ring(this.world(s.at), this.host.world.maps[s.at.map] ? s.range : 4);
        ctx.fillStyle = i === this.step ? "rgba(255,224,138,0.25)" : "rgba(216,196,154,0.15)";
        ctx.fill();
        ctx.strokeStyle = i === this.step ? "#ffe08a" : "#d8c49a";
        ctx.lineWidth = 1.5 * d;
        ctx.stroke();
      });
      const to = this.mouse && this.takesPlace(chosen) ? this.host.islandMap.overworldPick(this.canvas, this.mouse.x, this.mouse.y, this.view) : null;
      if (to) {
        ring([to.world.x, to.world.y], isWork(chosen) ? chosen.range : 4);
        ctx.strokeStyle = "#f3ead0";
        ctx.lineWidth = 1.5 * d;
        ctx.setLineDash([4 * d, 3 * d]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }, (ctx, toCanvas, d) => {
      // Each place once, with the numbers of the steps done there.
      const marks = new Map<string, { at: Vec2; n: number[] }>();
      ways.forEach(({ to }, i) => {
        if (!to) return;
        const key = [to.map, ...to.at].join();
        const m = marks.get(key) ?? { at: toCanvas(...this.world(to)), n: [] };
        m.n.push(i);
        marks.set(key, m);
      });
      ctx.font = `bold ${11 * d}px serif`;
      ctx.textAlign = "center";
      for (const { at, n } of marks.values()) {
        const text = n.map((i) => i + 1).join(",");
        const half = Math.max(9 * d, ctx.measureText(text).width / 2 + 5 * d);
        ctx.fillStyle = n.includes(this.step) ? "#ffe08a" : "#e8d8b0";
        ctx.strokeStyle = "#1a1208";
        ctx.lineWidth = 1.5 * d;
        ctx.beginPath();
        ctx.roundRect(at.x - half, at.y - 9 * d, half * 2, 18 * d, 9 * d);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#1a1208";
        ctx.fillText(text, at.x, at.y + 4 * d);
      }
    });
  }

  private takesPlace(s: Step | undefined): s is StepOf<"go" | WorkKind | "rest"> {
    return !!s && (s.do === "go" || isWork(s) || (s.do === "rest" && typeof s.at === "object" && "camp" in s.at));
  }

  /** A place with the name the map gives it. */
  private named(to: Spot): Named {
    const m = this.host.world.maps[to.map];
    return { ...to, name: `${areaOf(to.at[0], to.at[1], m.size)} of ${m.name}` };
  }

  /** A click on the map: the chosen step is done there. */
  private pick(x: number, y: number): void {
    const to = this.host.islandMap.overworldPick(this.canvas, x, y, this.view);
    if (!to || !this.takesPlace(this.chosen)) return;
    this.setPlace({ map: to.map, at: [Math.round(to.at.x), Math.round(to.at.y)] });
  }

  private setPlace(to: Spot, name?: string): void {
    const s = this.chosen!;
    const place = name ? { ...to, name } : this.named(to);
    if (s.do === "go") s.to = place;
    else if (s.do === "rest") s.at = { camp: place };
    else if (isWork(s)) s.at = place;
    this.changed();
  }

  // ------------------------------------------------------------ what is clicked and filled in

  private get chosen(): Step | undefined {
    return this.company.plans[this.plan ?? ""]?.days[this.day]?.[this.step];
  }

  /** The open schedule has been changed. */
  private changed(text?: string): void {
    this.company.planChanged(this.plan!, this.clock);
    this.host.moved(text);
  }

  private open(plan: string | null): void {
    this.plan = plan;
    this.day = this.step = 0;
  }

  /** The days of a ready-made schedule, for a building. What the player doesn't know yet (a recipe, a
   *  shop) is left for them to choose. */
  private readyDays(what: Ready): Step[][] {
    const home = this.host.looked().length === 1 ? this.host.looked()[0] : this.host.here();
    const back: Step[] = [{ do: "dropoff", at: HOME, goods: "found", coins: true }, { do: "rest", at: HOME }];
    if (what === "empty") return [[{ do: "rest", at: HOME }]];
    if (what === "market") return [[this.newStep("fish", home), { do: "sell", who: this.buyer("brown_trout", home), goods: "found" }, ...back]];
    if (what === "trade") {
      // Something they can make that somebody in another town buys, sold there, and a night at the inn.
      const made = Object.entries(this.host.people.journal.recipes).filter(([key, r]) => r.result && keyResult(key)).map(([key, r]) => ({ key, mode: r.mode, who: this.buyer(keyResult(key), home, BUILDINGS[home].map) }));
      const { key, mode, who } = made.find((m) => m.who && m.mode === "brew") ?? made.find((m) => m.who) ?? { key: "", mode: "brew" as Mode, who: "" };
      const { ledger, people } = this.host;
      const at = who ? ledger.haunts(who)[0] : ledger.routes.door(home);
      const inn = Object.entries(INNS).find(([, i]) => people.all[i.keeper]?.talks && ledger.routes.outside(i.places[0].seat)?.map === at.map)?.[0];
      return [[{ do: mode, at: HOME, recipes: key ? [key] : [], n: POTS }, { do: "sell", who, goods: "found" }, { do: "rest", at: inn ? { inn } : { camp: this.named(at) } }], back];
    }
    return [[this.newStep(what, home), { do: "dropoff", at: HOME, goods: "found" }, { do: "rest", at: HOME }]];
  }

  private newStep(what: Step["do"], home: string): Step {
    const { ledger } = this.host;
    if (what === "brew" || what === "cook") return { do: what, at: HOME, recipes: [], n: POTS };
    if (what === "sell") return { do: "sell", who: this.buyer(null, home), goods: "found" };
    if (what === "buy") return { do: "buy", who: "", goods: [] };
    if (what === "wait") return { do: "wait", until: 12 };
    if (what === "rest") return { do: "rest", at: HOME };
    if (what === "pickup") return { do: "pickup", at: HOME, goods: [] };
    if (what === "dropoff") return { do: "dropoff", at: HOME, goods: "found" };
    if (what === "go") return { do: "go", to: { building: HOME } };
    return { do: what, at: this.named(ledger.goodSpot(what, home)), range: what === "hunt" ? COMPANY.range.hunt : COMPANY.range.usual, from: 8, until: 14 };
  }

  /** Something on a page was clicked. Returns the page to turn to, if it is another. */
  click(what: string, v: string): "plans" | void {
    const { company } = this;
    const p = company.plans[this.plan ?? ""];
    const steps = p?.days[this.day];
    const s = this.chosen;
    const n = Number(v);
    if (what !== "ask") this.sure = null;
    switch (what) {
      case "ask":
        this.sure = v;
        return this.host.draw();
      case "keep": return this.host.draw();
      // People
      case "together": {
        const e = company.employees[v];
        company.setAlone(v, !e.alone, this.clock);
        return this.host.moved(`${personOf(v).name} ${e.alone ? "goes out alone" : "stays with others who keep the same schedule"}`);
      }
      case "give": return this.give(v, company.employees[v].plan === p.id ? undefined : p.id);
      case "openplan":
        this.open(v);
        return "plans";
      // Schedules
      case "addplan": {
        const ready = READY.find(([id]) => id === v)!;
        const names = Object.values(company.plans).map((x) => x.name);
        this.open(company.addPlan(this.readyDays(ready[0]), ready[2] && !names.includes(ready[2]) ? ready[2] : undefined).id);
        return this.host.moved();
      }
      case "copyplan":
        this.open(company.addPlan(structuredClone(p.days), `${p.name.slice(0, 32)}, again`).id);
        return this.host.moved("Copied: this is the new one");
      case "dropplan":
        company.dropPlan(p.id);
        this.open(null);
        return this.host.moved(`${p.name} is thrown away`);
      case "day":
        this.day = n;
        this.step = 0;
        return this.host.draw();
      case "addday":
        p.days.splice(this.day + 1, 0, structuredClone(steps));
        this.day++;
        return this.changed();
      case "dropday":
        p.days.splice(this.day, 1);
        this.day = Math.max(0, this.day - 1);
        this.step = 0;
        return this.changed();
      case "step":
        this.step = n;
        return this.host.draw();
      case "addstep": {
        // After the chosen one, and always before the rest.
        const at = Math.min(this.step + 1, steps.length - 1);
        const step = this.newStep(v as Step["do"], this.homeOf(p).home);
        // Work goes on from when the last of it ends, for three hours.
        const before = steps.slice(0, at).reduce((h, x) => Math.max(h, x.until ?? 0), 0);
        if (isWork(step)) {
          step.from = undefined;
          step.until = Math.min(24, (before || 8) + 3);
          const last = steps.slice(0, at).filter((x) => x.do === "go").at(-1);
          if (last?.do === "go" && "name" in last.to) step.at = last.to;
        } else if (step.do === "wait") step.until = Math.min(24, (before || 8) + 1);
        steps.splice(at, 0, step);
        this.step = at;
        return this.changed();
      }
      case "dropstep":
        steps.splice(this.step, 1);
        return this.changed();
      case "up":
      case "down": {
        const to = this.step + (what === "up" ? -1 : 1);
        if (to < 0 || to >= steps.length - 1) return;
        steps.splice(to, 0, ...steps.splice(this.step, 1));
        this.step = to;
        return this.changed();
      }
      case "want": {
        if (!s || !isWork(s)) return;
        // (Anything, or anywhere: the rest of what is asked for stays.)
        const only = s.only ?? [];
        s.only = !v ? only.filter((o) => o.startsWith("haunt:")) : v === "haunt:" ? only.filter((o) => !o.startsWith("haunt:"))
          : only.includes(v) ? only.filter((o) => o !== v) : [...only, v];
        if (!s.only?.length) s.only = undefined;
        return this.changed();
      }
      case "dress":
        if (s?.do === "hunt") s.dress = s.dress === false ? undefined : false;
        return this.changed();
      case "money":
        if (s?.do === "dropoff") s.coins = !s.coins || undefined;
        return this.changed();
      case "dropgoods":
        this.goodsOf(s)?.splice(n, 1);
        return this.changed();
      case "recipe":
        if (!s || !isPot(s)) return;
        if (v === "any") s.recipes = s.recipes === "any" ? [] : "any";
        else if (s.recipes !== "any") s.recipes = s.recipes?.includes(v) ? s.recipes.filter((key) => key !== v) : [...(s.recipes ?? []), v];
        this.trimKeep(s);
        return this.changed();
      case "dropmade":
        if (!s || !isPot(s) || s.recipes === "any") return;
        s.recipes = s.recipes?.filter((key) => keyResult(key) !== v);
        this.trimKeep(s);
        return this.changed();
      case "potall":
        if (s && isPot(s)) s.n = s.n === "all" ? POTS : "all";
        return this.changed();
      case "dropkeep":
        if (s && isPot(s) && s.keep) {
          delete s.keep[v];
          if (!Object.keys(s.keep).length) s.keep = undefined;
        }
        return this.changed();
    }
  }

  /** Gives someone a schedule, or none, and says from when. */
  private give(id: string, plan: string | undefined): void {
    const { company } = this;
    company.setPlan(id, plan, this.clock);
    const e = company.employees[id];
    const { name } = personOf(id);
    const out = company.outWith(id);
    const others = company.awaits(e);
    const when = out ? "once they are home" : others ? `once ${names(others.out)} ${others.out.length > 1 ? "are" : "is"} back` : this.statusText(id).includes("tomorrow") ? "from tomorrow" : "from today";
    this.host.moved(plan ? `${name} keeps ${company.plans[plan].name} ${when}` : `${name} has no schedule now${out ? ", and comes home first" : ""}`);
  }

  /** What is to be left in the store is only what the recipes would use. */
  private trimKeep(s: PotStep): void {
    const { recipes } = s;
    if (!s.keep || recipes === "any") return;
    for (const id of Object.keys(s.keep)) if (!recipes?.some((key) => goesIn(key, id))) delete s.keep[id];
    if (!Object.keys(s.keep).length) s.keep = undefined;
  }

  /** The list of goods in a step, if it has one. */
  private goodsOf(s: Step | undefined): TradeWish[] | null {
    return s && (s.do === "pickup" || s.do === "dropoff" || isDeal(s)) && Array.isArray(s.goods) ? s.goods : null;
  }

  /** While a slider moves. */
  input(el: HTMLInputElement): void {
    const s = this.chosen;
    if (el.dataset.set !== "range" || !s || !isWork(s)) return;
    s.range = Number(el.value);
    el.parentElement!.querySelector("[data-range]")!.textContent = `${s.range} m`;
  }

  /** Something was filled in or chosen from a list. */
  set(el: HTMLInputElement | HTMLSelectElement): void {
    const { company } = this;
    const { set, v = "" } = el.dataset;
    const { value } = el;
    const s = this.chosen;
    const name = value.trim();
    const hour = value === "" ? undefined : Number(value);
    switch (set) {
      case "plan": return this.give(v, value || undefined);
      case "meet":
      case "fallback": {
        const e = company.employees[v];
        e.orders = { ...(e.orders ?? ORDERS), ...(set === "meet" ? { meet: value as Meet } : { fallBack: value }) };
        return this.host.moved();
      }
      case "openplan":
        this.open(value);
        return this.host.draw();
      case "planname":
        if (name) company.plans[this.plan!].name = name;
        return this.host.moved();
    }
    if (!s) return;
    const goods = this.goodsOf(s);
    const whole = Math.floor(Number(value));
    if (set === "from") s.from = hour;
    else if (set === "until") s.until = hour;
    else if (set === "at" && (s.do === "pickup" || s.do === "dropoff" || isPot(s))) s.at = value;
    else if (set === "lodging" && s.do === "rest") {
      if (value === "camp") {
        // Where the day has left them, to begin with.
        const p = company.plans[this.plan!];
        const at = this.outline(p, this.day).ways.slice(0, -1).filter((w) => w.to).at(-1)?.to ?? this.startOf(p, this.day, this.homeOf(p).home);
        s.at = { camp: this.named({ map: at.map, at: [Math.round(at.at[0]), Math.round(at.at[1])] }) };
      } else s.at = value.startsWith("i:") ? { inn: value.slice(2) } : value.slice(2);
    } else if (set === "recipe" && isPot(s) && value) s.recipes = [...(Array.isArray(s.recipes) ? s.recipes : []), ...this.host.ledger.known(s.do).filter((key) => keyResult(key) === value)];
    else if (set === "potn" && isPot(s)) s.n = Math.max(1, whole || 1);
    else if (set === "addkeep" && isPot(s) && value) (s.keep ??= {})[value] = "all";
    else if (set === "keepn" && isPot(s) && s.keep) s.keep[v] = whole > 0 ? whole : "all";
    else if (set === "who" && isDeal(s)) s.who = value;
    else if (set === "place" && value.startsWith("b:") && s.do === "go") s.to = { building: value.slice(2) };
    else if (set === "place" && value.startsWith("l:")) {
      const l = this.host.world.overworld.labels![Number(value.slice(2))];
      const to = this.host.islandMap.placeAt({ x: l.at[0], y: l.at[1] });
      if (to) return this.setPlace({ map: to.map, at: [Math.round(to.at.x), Math.round(to.at.y)] }, l.name);
    } else if (set === "place" && value.startsWith("d:") && isWork(s)) {
      // All of it, from where what they are after has its lair.
      const map = value.slice(2);
      const { name, lairs = {} } = this.host.world.places![map];
      const kind = Object.keys(lairs).find((k) => hunted(k as SheetKey, s.only)) ?? Object.keys(lairs)[0];
      s.range = COMPANY.range.most;
      return this.setPlace({ map, at: lairs[kind][0] }, name);
    } else if (set === "placename" && this.takesPlace(s)) {
      const at = placeOfStep(s);
      if (name && at && "name" in at) at.name = name;
    } else if (set === "range" && isWork(s)) s.range = Number(value);
    else if (set === "wantmore" && isWork(s) && value) s.only = [...(s.only ?? []), value];
    else if (set === "dropwhat" && s.do === "dropoff") s.goods = value === "list" ? [] : (value as "all" | "found");
    else if (set === "dropwhat" && s.do === "sell") s.goods = value === "list" ? [] : "found";
    else if (set === "addgoods" && goods && value) goods.push({ item: value, n: s.do === "buy" ? 1 : "all" });
    else if (set === "goodsn" && goods) goods[Number(v)].n = whole > 0 ? whole : s.do === "buy" ? 1 : "all";
    else if (set === "limit" && goods) goods[Number(v)].limit = whole > 0 ? whole : undefined;
    else if (set === "hold" && goods) goods[Number(v)].keep = whole > 0 ? whole : undefined;
    else if (set === "coins" && s.do === "pickup") {
      const of = (coin: string) => Math.max(0, Math.floor(Number(el.closest(".sum")!.querySelector<HTMLInputElement>(`[data-coin="${coin}"]`)!.value)) || 0);
      s.coins = (of("gold") * SILVER_PER_GOLD + of("silver")) * COPPER_PER_SILVER + of("copper") || undefined;
    }
    this.changed();
  }
}
