// The book: one window over the game for everything that is not play, with a tab for each
// part: Person, Quests, Cooking, Party, Almanac and Map. Only one is shown at a time, and the game
// is paused while the book is open. Person and Cooking have sub-tabs of their own, in a row under
// the tabs (BOOK_SUBTABS): Person's Bag, Skills and Spells; Cooking's Pot and the food tabs. Each
// page belongs to its own module (the map is drawn by the game, the almanac serves the Almanac,
// Quests, and the Person and Cooking sub-tabs but the Bag and the Pot; the panel both Bag and
// Party, cooking.ts the Pot); the book only holds them, switches between them, and marks the
// tabs that have news.
//
// Keys open a tab (E: Person's Bag, M: Map; the others have none); the key of the open tab
// closes the book, another tab's key turns to it, Esc closes it. For the mouse, a strip
// of icons in the bottom right corner of the screen opens the same tabs, each with its key and a
// badge when something there needs the player.

import "./book.css";
import { iconSvg } from "./icons";

export type BookTab = "map" | "almanac" | "person" | "quests" | "party" | "cooking";

/** The tabs in their order, with the keys that open them (the first is shown on the tab). */
export const BOOK_TABS: { id: BookTab; name: string; keys: string[]; hint: string }[] = [
  { id: "person", name: "Person", keys: ["KeyE"], hint: "Your gear, bag and purse, your skills and your spells" },
  { id: "quests", name: "Quests", keys: [], hint: "What you have taken on, and where it leads" },
  { id: "cooking", name: "Cooking", keys: [], hint: "Cook and brew from what you carry; what you know of food, potions and recipes" },
  { id: "party", name: "Party", keys: [], hint: "Who travels with you, and what they want" },
  { id: "almanac", name: "Almanac", keys: [], hint: "People, wildlife, plants, items and gear: all you have found out" },
  { id: "map", name: "Map", keys: ["KeyM"], hint: "The island: where you are, where your quests lead; click a place to travel" },
];

/** The sub-tabs of the pages that have them, in order (the first is where the page opens). */
export const BOOK_SUBTABS: Partial<Record<BookTab, { id: string; name: string }[]>> = {
  person: [{ id: "bag", name: "Bag" }, { id: "skills", name: "Skills" }, { id: "spells", name: "Spells" }],
  cooking: [
    { id: "pot", name: "Pot" }, { id: "recipes", name: "Recipes" }, { id: "lore", name: "Lore" }, { id: "potions", name: "Potions" },
    { id: "foraged", name: "Foraged" }, { id: "fish", name: "Fish" }, { id: "provisions", name: "Provisions" }, { id: "meat", name: "Meat" },
  ],
};

/** The letter a tab's key shows ("" for a tab with no key). */
const keyLetter = (t: (typeof BOOK_TABS)[number]) => (t.keys[0] ?? "").replace("Key", "");

/** The icons in the corner strip: drawn in the item icons' style (icons.ts), 24 x 24. */
const ICONS: Record<BookTab, string> = {
  map: `<svg viewBox="0 0 24 24"><path d="M2.5 5.5l6-2.5 7 2.5 6-2.5v15.5l-6 2.5-7-2.5-6 2.5z" fill="#d8c79a"/><path d="M8.5 3v15.5M15.5 5.5V21" stroke="#0005" stroke-width="1" fill="none"/><path d="M4.5 13c2-1 3-3 5.5-2.5s3 2.5 5.5 1.5 3-2 4.5-2" stroke="#5f8a9a" stroke-width="1.3" fill="none"/><path d="M16.5 7.5l2 2M18.5 7.5l-2 2" stroke="#a03a2a" stroke-width="1.4"/></svg>`,
  almanac: `<svg viewBox="0 0 24 24"><path d="M4 4.5c3-1 6-1 8 .8 2-1.8 5-1.8 8-.8v14.5c-3-1-6-1-8 .8-2-1.8-5-1.8-8-.8z" fill="#7a4a2a"/><path d="M5.5 5.3c2.5-.6 4.8-.4 6.5.9v12.3c-1.7-1.2-4-1.4-6.5-.8zM18.5 5.3c-2.5-.6-4.8-.4-6.5.9v12.3c1.7-1.2 4-1.4 6.5-.8z" fill="#efe3c4"/><path d="M7 8.5c1.5-.3 2.8-.1 3.6.4M7 11c1.5-.3 2.8-.1 3.6.4M13.4 8.9c.8-.5 2.1-.7 3.6-.4M13.4 11.4c.8-.5 2.1-.7 3.6-.4" stroke="#0005" stroke-width="0.9" fill="none"/></svg>`,
  person: iconSvg("pouch", "#a8743e"),
  quests: iconSvg("scroll", "#e8dcb4"),
  party: `<svg viewBox="0 0 24 24"><circle cx="8.5" cy="7.5" r="3.2" fill="#cdb98e"/><path d="M2.5 20c0-4.5 2.7-7.5 6-7.5s6 3 6 7.5z" fill="#7a5a38"/><circle cx="16" cy="8.5" r="2.8" fill="#b8a478"/><path d="M12.8 20c.3-3.6 1.4-6.4 3.2-6.4 3 0 5.5 2.6 5.5 6.4z" fill="#5a6a48"/></svg>`,
  cooking: iconSvg("pot", "#cfc6b0"),
};

/** What the book needs from the game. */
export interface BookHost {
  /** A tab chosen (clicked on the book's strip or in the corner): opens or turns to it, or
   *  shuts the book if it is the tab already open. */
  choose(tab: BookTab): void;
  /** Turn to a tab without shutting (the book's own tab strip), at a sub-tab if given. */
  turnTo(tab: BookTab, sub?: string): void;
  /** How many entries a sub-tab has, shown beside its name (null: none shown). */
  subCount(tab: BookTab, sub: string): number | null;
  /** The ✕. */
  close(): void;
  /** A click on the map (CSS pixels on the map's canvas). */
  mapClick(x: number, y: number): void;
  /** Zoom the map by a factor, about a point (CSS pixels on its canvas; null: its middle). */
  mapZoom(by: number, at: { x: number; y: number } | null): void;
  /** The map dragged by so many CSS pixels. */
  mapPan(dx: number, dy: number): void;
}

export class Book {
  private readonly root: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly pages: Record<string, HTMLElement> = {};
  /** The canvas the game draws the island map on. */
  readonly mapCanvas: HTMLCanvasElement;
  private shown: BookTab = "person";
  /** Each page's sub-tab last shown. */
  private subs: Partial<Record<BookTab, string>> = {};
  private isOpen = false;
  /** The pointer over the map canvas (CSS pixels), or null when it is elsewhere. */
  mapMouse: { x: number; y: number } | null = null;
  /** What each tab's news was when last looked at. */
  private seen: Partial<Record<BookTab, string>> = {};
  private marked = "";

  /** `mounts`: each page's element, by tab, or by "<tab>/<sub>" for a sub-tab's own (several may
   *  share one element). */
  constructor(private readonly host: BookHost, mounts: Record<string, HTMLElement>) {
    const root = (this.root = document.createElement("div"));
    root.id = "book";
    root.style.display = "none";
    root.innerHTML = `
      <nav class="btabs">${BOOK_TABS.map((t) =>
        `<span class="btab" data-btab="${t.id}" title="${t.hint}">${t.name}${keyLetter(t) ? ` <small>${keyLetter(t)}</small>` : ""}</span>`).join("")}
        <span class="bkeys">Esc closes</span>
        <span class="bx" data-bclose="1" title="Close (Esc)">✕</span>
      </nav>
      <nav class="bsubs"></nav>
      <div class="bpages">
        <div class="bpage mappage" data-page="map"><div class="mapbox"><canvas></canvas>
          <span class="mapzoom"><a data-mapzoom="in" title="Zoom in (wheel)">+</a><a data-mapzoom="out" title="Zoom out (wheel)">−</a></span></div>
          <div class="maphint">Click a place to travel there · wheel or + / − to zoom, drag to look about · gold flags: where your quests lead · indoors, you are marked at the way out</div></div>
      </div>`;
    const body = root.querySelector<HTMLElement>(".bpages")!;
    this.mapCanvas = root.querySelector<HTMLCanvasElement>(".mappage canvas")!;
    this.pages.map = root.querySelector<HTMLElement>(".mappage")!;
    for (const [tab, el] of Object.entries(mounts)) {
      this.pages[tab] = el;
      el.classList.add("bpage");
      if (el.parentElement !== body) body.append(el);
    }
    document.body.append(root);

    // The strip of icons in the corner.
    const bar = (this.bar = document.createElement("div"));
    bar.id = "bookbar";
    bar.innerHTML = BOOK_TABS.map((t) =>
      `<div class="bicon" data-btab="${t.id}" title="${t.name}${keyLetter(t) ? ` (${keyLetter(t)})` : ""}: ${t.hint}">${ICONS[t.id]}${keyLetter(t) ? `<b>${keyLetter(t)}</b>` : ""}<i></i></div>`).join("");
    document.body.append(bar);

    // Nothing in the book's frame takes keyboard focus, so keys stay with the game.
    for (const el of [root.querySelector("nav")!, root.querySelector(".bsubs")!, bar, this.pages.map!]) {
      el.addEventListener("mousedown", (e) => e.preventDefault());
      el.addEventListener("contextmenu", (e) => e.preventDefault());
    }
    root.querySelector("nav")!.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-btab],[data-bclose]");
      if (el?.dataset.bclose) this.host.close();
      else if (el?.dataset.btab) this.host.turnTo(el.dataset.btab as BookTab);
    });
    root.querySelector(".bsubs")!.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-bsub]");
      if (el) this.host.turnTo(this.shown, el.dataset.bsub);
    });
    bar.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-btab]");
      if (el) this.host.choose(el.dataset.btab as BookTab);
    });
    const c = this.mapCanvas;
    // Dragged: the map moves under the pointer, and the click that ends the drag goes nowhere.
    let drag: { x: number; y: number; moved: boolean } | null = null;
    let dragged = false;
    c.addEventListener("mousedown", (e) => {
      dragged = false;
      if (e.button === 0) drag = { x: e.clientX, y: e.clientY, moved: false };
    });
    window.addEventListener("mousemove", (e) => {
      if (!drag || !(e.buttons & 1)) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      this.host.mapPan(dx, dy);
    });
    window.addEventListener("mouseup", () => {
      dragged = !!drag?.moved;
      drag = null;
    });
    c.addEventListener("mousemove", (e) => (this.mapMouse = drag?.moved ? null : { x: e.offsetX, y: e.offsetY }));
    c.addEventListener("mouseleave", () => (this.mapMouse = null));
    c.addEventListener("click", (e) => {
      if (!dragged) this.host.mapClick(e.offsetX, e.offsetY);
      dragged = false;
    });
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.host.mapZoom(e.deltaY < 0 ? 1.25 : 1 / 1.25, { x: e.offsetX, y: e.offsetY });
    }, { passive: false });
    this.pages.map!.querySelector(".mapzoom")!.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-mapzoom]");
      if (el) this.host.mapZoom(el.dataset.mapzoom === "in" ? 1.5 : 1 / 1.5, null);
    });
  }

  get open(): boolean {
    return this.isOpen;
  }

  /** The tab shown (or last shown, while shut). */
  get tab(): BookTab {
    return this.shown;
  }

  /** The sub-tab a page shows (or last showed), if it has sub-tabs. */
  sub(tab: BookTab = this.shown): string | undefined {
    const subs = BOOK_SUBTABS[tab];
    return subs && (this.subs[tab] ?? subs[0].id);
  }

  /** Opens the book at a tab, or turns to it, at a sub-tab if given (else the one last shown). */
  show(tab: BookTab, sub?: string): void {
    this.isOpen = true;
    this.shown = tab;
    const subs = BOOK_SUBTABS[tab];
    if (sub && subs?.some((s) => s.id === sub)) this.subs[tab] = sub;
    const at = this.sub(tab);
    this.root.style.display = "";
    const nav = this.root.querySelector<HTMLElement>(".bsubs")!;
    nav.style.display = subs ? "" : "none";
    nav.innerHTML = (subs ?? []).map((s) => {
      const n = this.host.subCount(tab, s.id);
      return `<span class="bsub${s.id === at ? " on" : ""}" data-bsub="${s.id}">${s.name}${n === null ? "" : ` <small>${n}</small>`}</span>`;
    }).join("");
    const page = (at && this.pages[`${tab}/${at}`]) || this.pages[tab];
    for (const el of new Set(Object.values(this.pages))) el.style.display = el === page ? "" : "none";
    for (const el of this.root.querySelectorAll<HTMLElement>(".btab")) el.classList.toggle("on", el.dataset.btab === tab);
    for (const el of this.bar.querySelectorAll<HTMLElement>(".bicon")) el.classList.toggle("on", el.dataset.btab === tab);
    this.marked = "";
  }

  hide(): void {
    this.isOpen = false;
    this.root.style.display = "none";
    this.mapMouse = null;
    for (const el of this.bar.querySelectorAll<HTMLElement>(".bicon")) el.classList.remove("on");
  }

  /** Keeps the book over the game view, above the hotbar, and the corner strip shown or not. */
  update(canvas: HTMLCanvasElement, barShown: boolean): void {
    this.bar.style.display = barShown ? "" : "none";
    if (!this.isOpen) return;
    const r = canvas.getBoundingClientRect();
    // Room is left below for the hotbar (its items and spells can be dragged on from here).
    const w = Math.min(1180, r.width - 24);
    const h = Math.min(800, r.height - 96);
    this.root.style.left = `${r.left + r.width / 2 - w / 2}px`;
    this.root.style.top = `${r.top + Math.max(12, (r.height - 84 - h) / 2)}px`;
    this.root.style.width = `${w}px`;
    this.root.style.height = `${h}px`;
  }

  /** Forgets what has been seen (a new game, or one loaded): the news starts from here. */
  forget(): void {
    this.seen = {};
  }

  /**
   * Marks the tabs with news. `news` is what each tab that tracks news holds now (a tab is
   * marked when it has changed since the tab was last looked at; "" is nothing to see), and
   * `wants` marks a tab that needs the player whatever they have seen (a companion asking).
   */
  mark(news: Partial<Record<BookTab, string>>, wants: Partial<Record<BookTab, boolean>>): void {
    const on: BookTab[] = [];
    for (const t of BOOK_TABS) {
      const now = news[t.id];
      if (now !== undefined) {
        if (this.seen[t.id] === undefined || (this.isOpen && this.shown === t.id)) this.seen[t.id] = now;
        if (now && now !== this.seen[t.id]) on.push(t.id);
      }
      if (wants[t.id] && !on.includes(t.id)) on.push(t.id);
    }
    const key = on.join();
    if (key === this.marked) return;
    this.marked = key;
    for (const el of this.root.querySelectorAll<HTMLElement>(".btab")) el.classList.toggle("new", on.includes(el.dataset.btab as BookTab));
    for (const el of this.bar.querySelectorAll<HTMLElement>(".bicon")) el.classList.toggle("new", on.includes(el.dataset.btab as BookTab));
  }
}
