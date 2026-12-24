// The desk in a building of the player's: a window over the whole game view, which waits while it
// is open. Overview (every building they own), Store (one building's goods, or all of them
// together, beside the bag, and the till), People (who works there, and a page for each: what
// they are issued, their pay, where they live, letting them go), Hiring (hirepage.ts), and the pages
// for their work (planpages.ts). Docs: docs/company.md.

import "../shop.css";
import "./desk.css";
import { BUILDINGS, COMPANY } from "../data/company";
import { TOWNS } from "../data/towns";
import { dateText } from "../daytime";
import { abilities } from "../hiring";
import { type Fitting, type KitPlace, type Outcome, type Upgrade, carried } from "../fitting";
import { iconSvg } from "../icons";
import { compareHtml, esc, kindName, statLines, statSummary } from "../itemtext";
import { type Figure, KIT_SQUARES, drawFigure, kitPlace, sheetHtml, squareHint, turnFigure } from "../kitsheet";
import { ITEM_TABS, type ItemTab, KIT_SLOTS, itemTab } from "../panel";
import { personOf } from "../people";
import { COPPER_PER_SILVER, SILVER_PER_GOLD, type Hero, type ItemDef, ITEMS, coinText } from "../rpg";
import { coinsHtml } from "../shop";
import { opinionWord, upperFirst } from "../talk";
import { type Company, type Employee, outingWho } from "./company";
import { HirePage } from "./hirepage";
import { PlanPages, type PagesHost } from "./planpages";
import { steadyWord } from "./character";
import { ReportPage } from "./reportpage";
import { type Staff, issuable } from "./staff";
import { workText } from "./works";

/** What the desk needs from the game. */
export interface DeskHost extends Pick<PagesHost, "people" | "ledger" | "islandMap" | "world"> {
  hero: Hero;
  rng: () => number;
  company: Company;
  staff: Staff;
  /** A map's name, as the player knows it. */
  mapName(id: string): string;
  /** Called after goods or money moved. */
  changed(): void;
  close(): void;
  /** Shuts the desk to move the furniture about. */
  furnish(): void;
  /** Someone as they are dressed, to be drawn (null until their sheet has come). */
  figure(id: string): Figure | null;
}

type DeskTab = "overview" | "store" | "people" | "hiring" | "reports" | "plans";
const TABS: [DeskTab, string][] = [["overview", "Overview"], ["store", "Store"], ["people", "People"], ["hiring", "Hiring"], ["plans", "Schedules"], ["reports", "Reports"]];

type Sort = "name" | "kind" | "number" | "worth";
const SORTS: [Sort, string][] = [["name", "Name"], ["kind", "Kind"], ["number", "Number"], ["worth", "Worth"]];

/** In the building drop-down: every building of the player's together. */
const ALL = "all";
/** How many the buttons on a row move. */
const MOVES: [n: number, name: string][] = [[1, "1"], [10, "10"], [Infinity, "All"]];

interface Row {
  item: string;
  qty: number;
}

const many = (n: number, one: string) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
/** A thing in a few words, its kind first: "Potion · heals 40". */
const about = (d: ItemDef) => {
  const kind = kindName(d);
  const stats = statSummary(d);
  return stats === kind.toLowerCase() ? kind : `${kind} · ${stats}`;
};
const worthOf = (goods: Record<string, number>) => Object.entries(goods).reduce((sum, [i, n]) => sum + ITEMS[i].value * n, 0);
const countOf = (goods: Record<string, number>) => Object.values(goods).reduce((a, b) => a + b, 0);

export class Desk {
  private readonly root: HTMLElement;
  private readonly tip: HTMLElement;
  /** The building whose desk the player is at, while it is open. */
  private here: string | null = null;
  /** The building looked at, or ALL. */
  private at = "";
  private tab: DeskTab = "overview";
  private search = "";
  private kind: ItemTab = "all";
  private sort: Sort = "name";
  /** The sort the other way about: Z to A, or fewest first. */
  private back = false;
  /** Whose page is open on the People page (a person id); null for the list of everyone. */
  private who: string | null = null;
  /** The player has been asked whether they mean to let that person go. */
  private sure = false;
  /** An upgrade to say yes or no to, on their page. */
  private ask: Upgrade | null = null;
  /** What is being dragged there. */
  private drag: { item: string; qty?: number } | KitPlace | null = null;
  private time = 0;
  private status: { text: string; good: boolean } | null = null;
  private readonly pages: PlanPages;
  private readonly hiring: HirePage;
  private readonly reports: ReportPage;
  /** A field is being read: the window is drawn again once the focus has gone where it is going. */
  private held = false;

  constructor(private readonly host: DeskHost) {
    this.pages = new PlanPages({
      get people() { return host.people; },
      staff: host.staff, ledger: host.ledger, islandMap: host.islandMap, world: host.world,
      looked: () => this.looked,
      here: () => this.here!,
      moved: (text, good) => this.moved(text, good),
      draw: () => {
        this.status = null;
        this.redraw();
      },
    });
    this.hiring = new HirePage({
      get people() { return host.people; },
      get hero() { return host.hero; },
      staff: host.staff, rng: host.rng,
      looked: () => this.looked,
      here: () => this.here!,
      moved: (text, good) => this.moved(text, good),
    });
    this.reports = new ReportPage({
      get people() { return host.people; },
      staff: host.staff,
      looked: () => this.looked,
      go: (to) => this.goTo(to),
      moved: (text, good) => this.moved(text, good),
      draw: () => this.redraw(),
    });
    const root = (this.root = document.createElement("div"));
    root.className = "tradewin desk";
    root.style.display = "none";
    this.tip = document.createElement("div");
    this.tip.className = "itemtip";
    document.body.append(root, this.tip);

    // Only the fields take keyboard focus.
    const field = (e: Event) => (e.target as HTMLElement).closest("input,select");
    root.addEventListener("mousedown", (e) => {
      if (!field(e) && !(e.target as HTMLElement).closest("[draggable]")) e.preventDefault();
    });
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    root.addEventListener("click", (e) => this.click(e));
    this.drags();
    root.addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement;
      if (el.dataset.set) this.pages.input(el);
      if (el.dataset.search === undefined) return;
      this.search = el.value;
      this.lists();
    });
    root.addEventListener("change", (e) => {
      const el = e.target as HTMLSelectElement;
      if (el.dataset.set) {
        this.held = true;
        if (el.dataset.set.startsWith("notice_")) this.hiring.set(el);
        else this.pages.set(el);
        setTimeout(() => {
          this.held = false;
          if (this.open) this.redraw();
        });
      }
      if (el.dataset.building === undefined) return;
      this.at = el.value;
      this.look(null);
      this.draw();
    });
    root.addEventListener("mousemove", (e) => this.hover(e));
    root.addEventListener("mouseleave", () => (this.tip.style.display = "none"));
  }

  /** On someone's page: things dragged between the store's list, their gear and their bag. */
  private drags(): void {
    const { root } = this;
    const square = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>(`${KIT_SQUARES},[data-list="lend"]`);
    root.addEventListener("dragstart", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[draggable]");
      if (!el) return;
      const { item } = el.dataset;
      this.drag = kitPlace(el) ?? { item: item!, qty: ITEMS[item!].stacks ? Infinity : 1 };
      e.dataTransfer?.setData("text/plain", "item");
      this.tip.style.display = "none";
    });
    root.addEventListener("dragend", () => (this.drag = null));
    root.addEventListener("dragover", (e) => {
      if (this.drag && square(e)) e.preventDefault();
    });
    root.addEventListener("drop", (e) => {
      e.preventDefault();
      const to = square(e);
      const { drag } = this;
      this.drag = null;
      if (!to || !drag) return;
      this.fit((f) => f.move(drag, kitPlace(to) ?? "pile"));
    });
  }

  /** Gives something to whoever's page is open, or takes it back. */
  private fit(run: (f: Fitting) => Outcome): void {
    const o = run(this.host.staff.fitting(this.who!));
    this.ask = "ask" in o ? o.ask : null;
    this.moved("why" in o ? o.why : "done" in o ? o.done : undefined, !("why" in o));
  }

  get open(): boolean {
    return this.here !== null;
  }

  show(building: string): void {
    this.here = building;
    this.at = building;
    this.tab = "overview";
    this.search = "";
    this.kind = "all";
    this.look(null);
    this.pages.turn();
    this.root.style.display = "";
    this.draw();
  }

  /** Turns the People page to someone, or to the list. */
  private look(who: string | null): void {
    this.who = who;
    this.sure = false;
    this.ask = null;
    this.status = null;
  }

  hide(): void {
    this.here = null;
    this.tip.style.display = "none";
    // A field left with the focus would go on taking the game's keys.
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.root.style.display = "none";
  }

  /** Every frame while it is open. */
  update(dt: number): void {
    this.pages.update();
    this.time += dt;
    const canvas = this.who && this.tab === "people" ? this.root.querySelector<HTMLCanvasElement>("canvas[data-figure]") : null;
    const them = canvas && this.host.figure(this.who!);
    if (them) drawFigure(canvas, them, this.time);
  }

  // ------------------------------------------------------------ drawing

  /** The buildings looked at. */
  private get looked(): string[] {
    return this.at === ALL ? this.owned : [this.at];
  }

  private get owned(): string[] {
    return Object.keys(BUILDINGS).filter((id) => this.host.company.owns(id));
  }

  /** "Millbrook": the town a building is in, or else the country. */
  private place(id: string): string {
    const b = BUILDINGS[id];
    return (b.town && TOWNS[b.town]?.name) || this.host.mapName(b.map);
  }

  /** The whole window. Typing in the search only redraws the lists, so the field keeps its focus. */
  private draw(): void {
    if (this.held) return;
    const { company } = this.host;
    const owned = this.owned;
    const ids = this.looked;
    const option = (id: string, name: string) => `<option value="${id}"${id === this.at ? " selected" : ""}>${esc(name)}</option>`;
    const which = owned.length > 1
      ? `<select data-building title="The building to look at">${owned.map((id) => option(id, `${upperFirst(BUILDINGS[id].name)}, ${this.place(id)}`)).join("")}${option(ALL, "All your buildings")}</select>`
      : `<b>${esc(upperFirst(BUILDINGS[this.at].name))}</b><small>${esc(this.place(this.at))}</small>`;
    this.tip.style.display = "none";
    this.root.innerHTML = `
      <header>
        <div class="who">${which}</div>
        <div class="purse">${this.at === ALL ? "Tills" : "Till"} ${coinsHtml(ids.reduce((n, id) => n + company.buildings[id].coins, 0))}${ids.some((id) => company.staff(id).length)
    ? ` <small>· wages ${coinsHtml(ids.reduce((n, id) => n + this.host.staff.bill(id), 0))} a day</small>` : ""}</div>
        <span class="x" data-close="1" title="Close (Esc)">✕</span>
      </header>
      <nav>${TABS.map(([id, name]) => `<span class="tab${id === this.tab ? " on" : ""}" data-tab="${id}">${name}</span>`).join("")}</nav>
      <div class="page">${this.pageHtml(ids)}</div>
      <footer>${this.status ? `<span class="${this.status.good ? "good" : "bad"}">${esc(this.status.text)}</span>` : `<span class="dim">Esc closes</span>`}</footer>`;
    if (this.tab === "store") this.lists();
    this.pages.drawn(this.root);
  }

  private pageHtml(ids: string[]): string {
    switch (this.tab) {
      case "overview": return this.overviewHtml();
      case "store": return this.storeHtml();
      case "people": return this.who ? this.personHtml(this.who) : this.peopleHtml(ids);
      case "hiring": return this.hiring.html();
      case "reports": return this.reports.html();
      default: return this.pages.html();
    }
  }

  private overviewHtml(): string {
    const { company } = this.host;
    const owned = this.owned;
    const all = company.goods(owned);
    const rows = owned.map((id) => {
      const b = company.buildings[id];
      const goods = company.goods([id]);
      return `<tr data-look="${id}" class="${id === this.at ? "on" : ""}" title="Look in its store">
        <td><b>${esc(upperFirst(BUILDINGS[id].name))}</b>${id === this.here ? ` <em>you are here</em>` : ""}<small>${esc(this.place(id))}</small>${(b.works ?? []).map((w) => `<small>${esc(workText(w, this.host.people.clock))}</small>`).join("")}</td>
        <td>${company.staff(id).length} of ${company.bunks(id)}</td><td>${coinsHtml(b.coins)}</td><td>${countOf(goods) ? `${many(countOf(goods), "thing")}<small>${many(Object.keys(goods).length, "kind")}</small>` : `<span class="dim">Empty</span>`}</td>
        <td>${coinsHtml(worthOf(goods))}</td><td>${esc(dateText(b.bought))}</td></tr>`;
    }).join("");
    const total = owned.length < 2 ? "" : `<tfoot><tr><td>Together</td><td>${company.staff().length} of ${owned.reduce((n, id) => n + company.bunks(id), 0)}</td>
      <td>${coinsHtml(owned.reduce((n, id) => n + company.buildings[id].coins, 0))}</td><td>${many(countOf(all), "thing")}</td><td>${coinsHtml(worthOf(all))}</td><td></td></tr></tfoot>`;
    return `${this.reports.attentionHtml()}${this.reports.weekHtml()}<h3>Your buildings</h3><div class="btns"><span class="go" data-furnish="1" title="In the building you are in, upstairs too (B)">Move the furniture</span></div><div class="list"><table class="holdings">
      <thead><tr><th>Building</th><th>Bunks taken</th><th>Till</th><th>In store</th><th>Worth</th><th>Bought</th></tr></thead>
      <tbody>${rows}</tbody>${total}</table></div>${this.pages.todayHtml()}`;
  }

  private storeHtml(): string {
    const near = this.at === this.here;
    const why = this.at === ALL ? "All your buildings together. To move things, choose the one you are in."
      : `You can only move goods and money in the building you are in: ${BUILDINGS[this.here!].name}.`;
    const coin = (name: string) => `<label><input type="number" min="0" step="1" data-coin="${name}"><i class="coin ${name}" title="${upperFirst(name)}"></i></label>`;
    const side = near
      ? `<div class="till"><h3>The till <small>you carry ${coinText(this.host.hero.coins)}</small></h3>
          <div class="sum">${coin("gold")}${coin("silver")}${coin("copper")}</div>
          <div class="btns"><span class="go" data-till="in">Put in</span><span class="go" data-till="out">Take out</span>
            <span class="go" data-till="allin" title="Everything in your purse">Put in all</span><span class="go" data-till="allout" title="Everything in the till">Take out all</span></div></div>
        <h3>Your bag <small data-sum="bag"></small></h3><div class="list" data-list="bag"></div>`
      : `<p class="away">${esc(why)}</p>`;
    return `<div class="find"><input type="search" data-search placeholder="Search…" spellcheck="false" value="${esc(this.search)}">
        <span class="sorts">Sort by ${SORTS.map(([id, name]) => `<span class="tab${id === this.sort ? " on" : ""}" data-sort="${id}" title="Again: the other way about">${name}${id === this.sort ? (this.back ? " ▴" : " ▾") : ""}</span>`).join("")}</span></div>
      <nav class="kinds"></nav>
      <div class="cols">
        <section><h3>In store <small data-sum="store"></small></h3><div class="list" data-list="store"></div></section>
        <section>${side}</section>
      </div>`;
  }

  // ------------------------------------------------------------ people

  /** How many days' wages a building's till holds, in words; "" with nobody to pay. */
  private lasts(id: string): string {
    const { company, staff } = this.host;
    const bill = staff.bill(id);
    if (!bill) return "";
    const days = Math.floor(company.buildings[id].coins / bill);
    return days ? `The till holds ${many(days, "day")}' wages`.replace("1 day'", "1 day's") : `<span class="bad">The till is short of the next day's wages</span>`;
  }

  /** Someone as the list and their page show them: pay owed, with what will come of it. */
  private owedHtml(e: Employee): string {
    if (!e.owed) return `<span class="dim">Nothing</span>`;
    return `${coinsHtml(e.owed)}${this.host.staff.late(e.id) ? `<small class="bad">Leaves when the next is due</small>` : ""}`;
  }

  private moodHtml(id: string): string {
    const { word, color } = opinionWord(this.host.staff.opinion(id));
    return `<span style="color:${color}">${word}</span>`;
  }

  /** How far someone is to be counted on, once the player has seen enough of them. */
  private steadyText(e: Employee): string {
    return (e.record?.out ?? 0) + (e.record?.absent ?? 0) < COMPANY.character.known ? `<span class="dim">Too soon to say</span>` : esc(steadyWord(this.host.staff.steady(e.id)));
  }

  /** What has gone wrong with someone, and how often they have been out. */
  private recordText(e: Employee): string {
    const r = e.record;
    if (!r) return "Not been out yet";
    const times = (n: number | undefined, what: string) => (n ? [`${what} ${n === 1 ? "once" : n === 2 ? "twice" : `${n} times`}`] : []);
    const slips = [...times(r.late, "late"), ...times(r.slack, "slack"), ...times(r.absent, "did not turn up"), ...times(r.ran, "lost heart in a fight")];
    return `Out ${many(r.out, "day")}${slips.length ? `: ${slips.join(", ")}` : r.out ? ", and nothing to say against them" : ""}`;
  }

  private peopleHtml(ids: string[]): string {
    const { company, staff } = this.host;
    const all = ids.flatMap((id) => company.staff(id));
    const free = ids.reduce((n, id) => n + company.bunks(id), 0) - all.length;
    const rows = all.map((e) => {
      const p = personOf(e.id);
      const { kit } = staff.who(e.id);
      const best = abilities(kit).skills.slice(0, 4).map((s) => `${s.name} ${s.level}`).join(", ");
      return `<tr data-who="${e.id}" title="Open their page"><td><b>${esc(p.name)}</b><small>${esc(p.title ?? "")}</small></td>
        ${this.at === ALL ? `<td>${esc(upperFirst(BUILDINGS[e.building].name))}</td>` : ""}
        <td>${kit.level}</td><td>${this.healthText(e.id)}</td><td>${this.pages.planSelect(e)}${e.plan || company.outWith(e.id) ? `<small>${esc(`${this.pages.statusText(e.id)}${e.alone ? " · alone" : ""}`)}</small>` : ""}</td><td>${best ? esc(best) : `<span class="dim">None to speak of</span>`}</td><td>${this.moodHtml(e.id)}</td><td>${this.steadyText(e)}</td><td>${coinsHtml(e.wage)}${e.wants ? `<small class="heed">asks for ${coinText(e.wants)}</small>` : ""}</td><td>${this.owedHtml(e)}</td></tr>`;
    }).join("");
    const span = this.at === ALL ? 8 : 7;
    const total = all.length < 2 ? "" : `<tfoot><tr><td colspan="${span}">Together</td><td>${coinsHtml(all.reduce((n, e) => n + e.wage, 0))}</td><td>${coinsHtml(all.reduce((n, e) => n + e.owed, 0))}</td></tr></tfoot>`;
    return `<h3>Your people <small>${many(free, "bunk")} free${ids.length === 1 && all.length ? ` · ${this.lasts(ids[0])}` : ""}</small></h3>
      <div class="topup" data-topup="1" title="Wages are paid each evening from the till of the building someone works from"><i class="box${company.topUp ? " on" : ""}">${company.topUp ? "✓" : ""}</i>When a till is short, pay from your other tills, and then from your purse</div>
      <div class="list">${rows ? `<table class="holdings"><thead><tr><th>Name</th>${this.at === ALL ? "<th>Building</th>" : ""}<th>Level</th><th>HP</th><th>Schedule</th><th>Best at</th><th>Mood</th><th title="How far they are to be counted on">Steadiness</th><th>A day</th><th>Owed</th></tr></thead>
        <tbody>${rows}</tbody>${total}</table>` : `<p class="empty">Nobody works ${this.at === ALL ? "for you" : "here"} yet. Those staying at the inns will, if you ask them, and some of the townsfolk.</p>`}</div>`;
  }

  /** Someone's HP, and of how many if they are hurt. */
  private healthText(id: string): string {
    const { hp, max } = this.host.staff.health(id);
    return hp < max ? `<span class="${hp < max * COMPANY.danger.home ? "bad" : "heed"}" title="Those hurt mend as they rest">${hp} of ${max}</span>` : `${max}`;
  }

  /** One person's page: what they have on them beside what the store could lend them. */
  private personHtml(id: string): string {
    const { company, staff } = this.host;
    const e = staff.employee(id);
    if (!e) {
      this.who = null;
      return this.peopleHtml(this.at === ALL ? this.owned : [this.at]);
    }
    const p = personOf(id);
    const { kit } = staff.who(id);
    const can = abilities(kit);
    // Their gear is out with them, and so are they.
    const out = company.outWith(id);
    const rooms = out ? [] : this.owned.filter((b) => b !== e.building && company.bunk(b));
    const fitting = staff.fitting(id);
    const lend = Object.entries(company.goods([e.building])).map(([item, qty]) => ({ item, qty })).filter((r) => issuable(r.item));
    return `<div class="person"><span class="go" data-list-all="1">‹ Everyone</span><b>${esc(p.name)}</b><small>${esc(p.title ?? "")}</small><span>${this.moodHtml(id)}</span></div>
      <div class="cols worker">
        <section class="about">
          <div class="facts"><span>Level <em>${kit.level}</em></span></div>
          <p class="can">${esc(can.skills.map((s) => `${s.name} ${s.level}`).join(", ") || "No skills to speak of")}${can.spells.length ? `<br>Casts ${esc(can.spells.join(", "))}` : ""}</p>
          <div class="facts"><span>Works from <em>${esc(BUILDINGS[e.building].name)}</em></span><span>since <em>${esc(dateText(e.since))}</em></span></div>
          <div class="facts"><span>Paid ${coinsHtml(e.wage)} a day</span><span>Owed ${this.owedHtml(e)}</span><span title="Owed if they die">Wergild ${coinsHtml(e.wergild)}</span></div>
          <div class="facts"><span>To be counted on? <em>${this.steadyText(e)}</em></span><span>${esc(this.recordText(e))}</span></div>
          ${e.warned === undefined ? "" : `<p class="bad">${esc(p.name)} is unhappy, and speaks of leaving.</p>`}
          ${e.wants ? `<div class="btns"><span class="heed">Asks for ${coinText(e.wants)} a day, by what they can do now</span><span class="go" data-report="yes" data-v="${id}">Yes</span><span class="go" data-report="no" data-v="${id}">No</span></div>` : ""}
          <div class="btns">
            ${e.owed ? `<span class="go${this.host.hero.coins ? "" : " off"}" data-act="pay" title="From your purse">Pay what is owed</span>` : ""}
            <span class="go" data-act="raise" title="They will think the better of you for it. It can't be taken back">Raise to ${coinText(staff.raised(id))}</span>
            ${this.sure ? `<span class="go danger" data-act="dismiss">Let them go: yes</span><span class="go" data-act="keep">No, stay</span>` : `<span class="go" data-act="ask">Let them go…</span>`}</div>
          ${this.pages.workHtml(e)}
          ${rooms.length ? `<div class="btns">${rooms.map((b) => `<span class="go" data-move-to="${b}">Move to ${esc(BUILDINGS[b].name)}</span>`).join("")}</div>` : ""}
        </section>
        <section class="kit"><h3>Gear and bag</h3>${sheetHtml(fitting, `<span>HP <em>${this.healthText(id)}</em></span>`, this.ask)}</section>
        <section><h3>In the store of ${esc(BUILDINGS[e.building].name)}</h3>
          <div class="list" data-list="lend">${out ? `<p class="empty">${esc(p.name)} is out at work. Go and find them to hand them something out of your own bag, or wait until they are home.</p>` : this.byName(lend).map((r) => this.lendHtml(r, fitting)).join("") || `<p class="empty">Nothing there to wear, hold or work with.</p>`}</div></section>
      </div>`;
  }

  private byName(rows: Row[]): Row[] {
    const slot = (r: Row) => (ITEMS[r.item].slot ? KIT_SLOTS.indexOf(ITEMS[r.item].slot!) : KIT_SLOTS.length);
    return rows.sort((a, b) => slot(a) - slot(b) || ITEMS[a.item].name.localeCompare(ITEMS[b.item].name));
  }

  private lendHtml({ item, qty }: Row, f: Fitting): string {
    const d = ITEMS[item];
    const plan = carried(item) ? null : f.plan(item);
    const wear = !plan ? "" : "why" in plan ? `<small title="${esc(plan.why)}">${f.kit.owns(d.slot!) ? "No better" : "Can't"}</small>` : `<a data-issue="wear"${plan.old ? ` class="up" title="In place of their own ${esc(ITEMS[plan.old].name.toLowerCase())}, for good"` : ""}>${plan.old ? "Upgrade" : d.slot === "main" || d.slot === "off" ? "Hold" : "Wear"}</a>`;
    const ns = d.slot || !d.stacks ? [1] : [1, 10, Infinity].filter((n) => n === 1 || qty > n || (n === Infinity && qty > 1));
    return `<div class="row" data-item="${item}" draggable="true"><div class="ic">${iconSvg(d.icon, d.tint)}</div><div class="nm"><b>${esc(d.name)}</b><small>${esc(about(d))}</small></div>
      <span class="moves">${wear}${d.slot === "main" ? `<a data-issue="ready" title="Keep it ready in their Equip squares">Equip</a>` : ""}${ns.map((n) => `<a data-issue="${n}">${n === 1 ? (ns.length > 1 ? "Give 1" : plan ? "Carry" : "Give") : n === Infinity ? "All" : n}</a>`).join("")}</span><div class="num">${qty.toLocaleString("en")}</div></div>`;
  }

  /** A button on someone's page. */
  private personAct(act: string): void {
    const { staff } = this.host;
    const id = this.who!;
    const { name } = personOf(id);
    if (act === "ask" || act === "keep") {
      this.sure = act === "ask";
      this.status = null;
      this.draw();
    } else if (act === "raise") {
      staff.raise(id);
      this.moved(`${name} is paid ${coinText(staff.terms(id).wage)} a day now`);
    } else if (act === "pay") {
      staff.pay(id);
      this.moved(staff.owed(id) ? `${name} is still owed ${coinText(staff.owed(id))}` : `${name} is paid in full`, !staff.owed(id));
    } else if (act === "dismiss") {
      staff.dismiss(id);
      this.look(null);
      this.moved(`${name} has gone. What you lent them is in the store`);
    }
  }

  /** Everything in the store looked at. */
  private stored(): Row[] {
    const goods = this.host.company.goods(this.at === ALL ? this.owned : [this.at]);
    return Object.entries(goods).map(([item, qty]) => ({ item, qty }));
  }

  /** Everything in the bag, like things together. */
  private carried(): Row[] {
    const ids = new Set(this.host.hero.bag.flatMap((s) => (s ? [s.id] : [])));
    return [...ids].map((item) => ({ item, qty: this.host.hero.count(item) }));
  }

  /** The rows of a kind that the search finds, in order. */
  private sifted(rows: Row[]): Row[] {
    const words = this.search.trim().toLowerCase().split(/\s+/);
    const found = rows.filter(({ item }) => {
      const d = ITEMS[item];
      const text = `${d.name} ${kindName(d)}`.toLowerCase();
      return (this.kind === "all" || itemTab(d) === this.kind) && words.every((w) => text.includes(w));
    });
    const name = (a: Row, b: Row) => ITEMS[a.item].name.localeCompare(ITEMS[b.item].name);
    const by: Record<Sort, (a: Row, b: Row) => number> = {
      name,
      kind: (a, b) => kindName(ITEMS[a.item]).localeCompare(kindName(ITEMS[b.item])),
      number: (a, b) => b.qty - a.qty,
      worth: (a, b) => b.qty * ITEMS[b.item].value - a.qty * ITEMS[a.item].value,
    };
    return found.sort((a, b) => (this.back ? -1 : 1) * by[this.sort](a, b) || name(a, b));
  }

  /** The Store page's lists, and the tabs of the kinds there are, as the search and sort have them. */
  private lists(): void {
    const near = this.at === this.here;
    const stored = this.stored();
    const carried = near ? this.carried() : [];
    const kinds = new Set([...stored, ...carried].map((r) => itemTab(ITEMS[r.item])));
    if (!kinds.has(this.kind)) this.kind = "all";
    this.root.querySelector(".kinds")!.innerHTML = ITEM_TABS.filter(([id]) => id === "all" || kinds.has(id))
      .map(([id, name]) => `<span class="tab${id === this.kind ? " on" : ""}" data-kind="${id}">${name}</span>`).join("");
    const fill = (name: "store" | "bag", all: Row[], moves: string) => {
      const list = this.root.querySelector<HTMLElement>(`[data-list="${name}"]`);
      if (!list) return;
      const rows = this.sifted(all);
      const goods = Object.fromEntries(rows.map((r) => [r.item, r.qty]));
      this.root.querySelector(`[data-sum="${name}"]`)!.innerHTML = rows.length
        ? `${many(countOf(goods), "thing")} of ${many(rows.length, "kind")}, worth ${coinText(worthOf(goods))}` : "";
      list.innerHTML = rows.map((r) => this.rowHtml(r, name, moves)).join("")
        || `<p class="empty">${all.length ? "Nothing like that." : name === "bag" ? "Your bag is empty." : "Nothing is kept here yet."}</p>`;
    };
    fill("store", stored, near ? "Take" : "");
    fill("bag", carried, "Put in");
  }

  private rowHtml({ item, qty }: Row, from: "store" | "bag", moves: string): string {
    const d = ITEMS[item];
    // All the buildings together: which of them have it.
    const where = this.at === ALL && from === "store"
      ? this.owned.flatMap((id) => {
        const n = this.host.company.buildings[id].goods[item];
        return n ? [`${upperFirst(BUILDINGS[id].name)} ${n}`] : [];
      }).join(" · ") : about(d);
    const btns = moves ? `<span class="moves">${moves}${MOVES.filter(([n]) => n === 1 || n === Infinity || qty > n)
      .filter(([n]) => n !== Infinity || qty > 1).map(([n, name]) => `<a data-move="${from}" data-n="${n}">${name}</a>`).join("")}</span>` : "";
    return `<div class="row" data-item="${item}"><div class="ic">${iconSvg(d.icon, d.tint)}</div>
      <div class="nm"><b>${esc(d.name)}</b><small>${esc(where)}</small></div>${btns}
      <div class="num">${qty.toLocaleString("en")}</div><div class="pr">${coinsHtml(d.value * qty)}</div></div>`;
  }

  private hover(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-item]");
    if (!el) {
      this.tip.style.display = "none";
      return;
    }
    const d = ITEMS[el.dataset.item!];
    // Against what its wearer has on: the player, or whoever's page is open.
    const them = this.tab === "people" ? this.who : null;
    const cmp = !them ? compareHtml(this.host.hero, d) : el.closest('[data-list="lend"]') ? compareHtml(this.host.staff.who(them).kit, d, personOf(them).name) : "";
    this.tip.innerHTML = `<b>${esc(d.name)}</b><div class="dim">${kindName(d)}</div>${statLines(d).join("")}${cmp}
      <p>${esc(d.text)}</p><div class="dim">Worth ${coinText(d.value)} each</div>${them && kitPlace(el) ? `<div class="hint2">${esc(squareHint(this.host.staff.fitting(them), el))}</div>` : ""}`;
    this.tip.style.display = "block";
    const right = e.clientX + 18;
    const wide = this.tip.offsetWidth;
    this.tip.style.left = `${right + wide + 8 > window.innerWidth ? e.clientX - wide - 18 : right}px`;
    this.tip.style.top = `${Math.max(8, Math.min(window.innerHeight - this.tip.offsetHeight - 8, e.clientY - 10))}px`;
  }

  // ------------------------------------------------------------ actions

  private click(e: MouseEvent): void {
    // What was being written is kept, though the click redraws the page.
    const field = document.activeElement;
    if (field instanceof HTMLElement && field.dataset.set && field !== e.target && this.root.contains(field)) field.blur();
    // (A list in a row that opens a page.)
    if ((e.target as HTMLElement).closest("select")) return;
    const work = (e.target as HTMLElement).closest<HTMLElement>("[data-work]");
    if (work) {
      const tab = this.pages.click(work.dataset.work!, work.dataset.v ?? "");
      if (tab) this.turn(tab);
      return;
    }
    const report = (e.target as HTMLElement).closest<HTMLElement>("[data-report]");
    if (report) return this.reports.click(report.dataset.report!, report.dataset.v ?? "");
    const hire = (e.target as HTMLElement).closest<HTMLElement>("[data-hire]");
    if (hire) return this.hiring.click(hire.dataset.hire!, hire.dataset.v ?? "");
    const el = (e.target as HTMLElement).closest<HTMLElement>(`[data-close],[data-furnish],[data-tab],[data-look],[data-sort],[data-kind],[data-move],[data-till],[data-who],[data-topup],[data-list-all],[data-act],[data-issue],[data-upgrade],[data-figure],[data-move-to],${KIT_SQUARES}`);
    if (!el) return;
    const d = el.dataset;
    if (d.close) this.host.close();
    else if (d.furnish) this.host.furnish();
    else if (d.tab) this.turn(d.tab as DeskTab);
    else if (d.look) {
      this.at = d.look;
      this.tab = "store";
      this.status = null;
      this.draw();
    } else if (d.sort) {
      this.back = this.sort === d.sort && !this.back;
      this.sort = d.sort as Sort;
      this.draw();
    } else if (d.kind) {
      this.kind = d.kind as ItemTab;
      this.lists();
    } else if (d.move) this.move(el.closest<HTMLElement>("[data-item]")!.dataset.item!, d.move as "store" | "bag", Number(d.n));
    else if (d.till) this.money(d.till);
    else if (d.who || d.listAll) {
      this.tab = "people";
      if (d.who && this.at !== ALL) this.at = this.host.company.employees[d.who].building;
      this.look(d.who ?? null);
      this.draw();
    } else if (d.topup) {
      const { company } = this.host;
      company.topUp = !company.topUp;
      this.moved(company.topUp ? "A till that is short is made up from the others, and your purse" : "Wages come from each building's own till only");
    } else if (d.act) {
      if (!el.classList.contains("off")) this.personAct(d.act);
    } else if (d.issue) {
      const { item } = el.closest<HTMLElement>("[data-item]")!.dataset;
      this.fit((f) => (d.issue === "wear" ? f.wear({ item: item! }) : d.issue === "ready" ? f.keep({ item: item! }) : ITEMS[item!].ammo ? f.offer(item!, Number(d.issue)) : f.give(item!, Number(d.issue))));
    } else if (d.upgrade) {
      const { ask } = this;
      if (ask && d.upgrade === "yes") this.fit((f) => f.wear(ask.from, ask.slot, true));
      else {
        this.ask = null;
        this.redraw();
      }
    } else if (d.figure) turnFigure();
    else if (kitPlace(el)) {
      if (d.item) this.fit((f) => f.take(kitPlace(el)!, e.shiftKey ? undefined : 1));
    }
    else if (d.moveTo) {
      if (!this.host.staff.move(this.who!, d.moveTo)) return;
      if (this.at !== ALL) this.at = d.moveTo;
      this.moved(`${personOf(this.who!).name} works from ${BUILDINGS[d.moveTo].name} now`);
    }
  }

  /** Turns to where something can be seen to ("people/<id>", "store/<building>", "reports/<id>"...). */
  private goTo(to: string): void {
    const { company } = this.host;
    const [tab, id] = to.split("/") as [DeskTab, string | undefined];
    this.turn(tab);
    if (tab === "people" && id && company.employees[id]) {
      if (this.at !== ALL) this.at = company.employees[id].building;
      this.look(id);
    } else if (tab === "store") this.at = id || this.here!;
    else if (tab === "plans" && id) this.pages.openPlan(id);
    else if (tab === "reports" && id) {
      const e = outingWho(id).map((x) => company.employees[x]).find(Boolean);
      if (this.at !== ALL && e) this.at = e.building;
      this.reports.show(id);
    }
    this.draw();
  }

  private turn(tab: DeskTab): void {
    this.tab = tab;
    this.look(null);
    this.pages.turn();
    this.draw();
  }

  /** Redraws after something moved. */
  private moved(text?: string, good = true): void {
    this.status = text ? { text, good } : null;
    this.host.changed();
    this.redraw();
  }

  /** Draws the page again, the lists staying where they were scrolled to, and the focus in its field. */
  private redraw(): void {
    if (this.held) return;
    const tops = [...this.root.querySelectorAll<HTMLElement>("[data-list]")].map((l) => l.scrollTop);
    const at = document.activeElement instanceof HTMLElement && this.root.contains(document.activeElement) ? document.activeElement.dataset : null;
    this.draw();
    this.root.querySelectorAll<HTMLElement>("[data-list]").forEach((l, i) => (l.scrollTop = tops[i] ?? 0));
    if (at?.set) [...this.root.querySelectorAll<HTMLElement>("[data-set]")].find((f) => f.dataset.set === at.set && f.dataset.v === at.v && f.dataset.coin === at.coin)?.focus();
  }

  /** Moves things out of the store into the bag, or from the bag into the store. */
  private move(item: string, from: "store" | "bag", n: number): void {
    const { hero, company } = this.host;
    if (this.at !== this.here) return;
    const got = from === "store" ? company.take(this.here, item, n) : hero.remove(item, n);
    if (!got) return;
    if (from === "store") hero.add(item, got);
    else company.put(this.here, item, got);
    this.moved(`${from === "store" ? "Took" : "Put in"} ${got > 1 ? `${got} × ` : ""}${ITEMS[item].name}`);
  }

  /** Money between the purse and the till: as much as is written in the fields, or all of it. */
  private money(how: string): void {
    const { hero, company } = this.host;
    if (this.at !== this.here) return;
    const field = (name: string) => Math.max(0, Math.floor(Number(this.root.querySelector<HTMLInputElement>(`[data-coin="${name}"]`)!.value)) || 0);
    const asked = field("gold") * SILVER_PER_GOLD * COPPER_PER_SILVER + field("silver") * COPPER_PER_SILVER + field("copper");
    const into = how === "in" || how === "allin";
    const have = into ? hero.coins : company.buildings[this.here].coins;
    const sum = how.startsWith("all") ? have : asked;
    if (!sum) this.status = { text: how.startsWith("all") ? (into ? "Your purse is empty" : "The till is empty") : "Write how much first", good: false };
    else if (sum > have) this.status = { text: into ? `You have only ${coinText(have)}` : `There is only ${coinText(have)} in the till`, good: false };
    else {
      hero.coins -= company.till(this.here, into ? sum : -sum);
      this.moved(`${into ? "Put" : "Took"} ${coinText(sum)} ${into ? "in" : "from"} the till`);
      return;
    }
    // Refused: the fields keep what was written.
    this.root.querySelector("footer")!.innerHTML = `<span class="bad">${esc(this.status.text)}</span>`;
  }
}
