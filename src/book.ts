// The book: one window over the game for everything that is not play, with a tab for each
// part: Person, Quests, Cooking, Party, Almanac, Messages and Map. Only one is shown at a time, and the game
// is paused while the book is open. Person and Cooking have sub-tabs of their own, in a row under
// the tabs (BOOK_SUBTABS): Person's Bag, Skills and Spells; Cooking's Pot and the food tabs. Each
// page belongs to its own module (the map is drawn by the game, the almanac serves the Almanac,
// Quests, and the Person and Cooking sub-tabs but the Bag and the Pot; the panel both Bag and
// Party, cooking.ts the Pot, messages.ts the Messages); the book only holds them, switches between them, and marks the
// tabs that have news.
//
// Keys open a tab (E: Person's Bag, L: Messages, M: Map; the others have none); the key of the open tab
// closes the book, another tab's key turns to it, Esc closes it. For the mouse, a single bag icon
// in the bottom right corner of the screen opens the book at the Bag (or shuts it), with a badge
// when something on any tab needs the player; the book's own tabs lead on from there.

import "./book.css";
import { iconSvg } from "./icons";
import { mapControls } from "./islandmap";
import type { Pin } from "./journal";

export type BookTab = "map" | "almanac" | "person" | "quests" | "party" | "cooking" | "messages";

/** The tabs in their order, with the keys that open them (the first is shown on the tab). */
export const BOOK_TABS: { id: BookTab; name: string; keys: string[]; hint: string }[] = [
  { id: "person", name: "Person", keys: ["KeyE"], hint: "Your gear, bag and purse, your skills and your spells" },
  { id: "quests", name: "Quests", keys: [], hint: "What you have taken on, and where it leads" },
  { id: "cooking", name: "Cooking", keys: [], hint: "Cook and brew from what you carry; what you know of food, potions and recipes" },
  { id: "party", name: "Party", keys: [], hint: "Who travels with you, and what they are owed" },
  { id: "almanac", name: "Almanac", keys: [], hint: "People, wildlife, plants, items and gear: all you have found out" },
  { id: "messages", name: "Messages", keys: ["KeyL"], hint: "Every message that has shown over your head, to read again" },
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

/** The bag icon in the corner, in the item icons' style (icons.ts). */
const BAG_ICON = iconSvg("pouch", "#a8743e");

/** The pin on the map's button. */
const PIN_ICON = `<svg viewBox="0 0 16 16" width="15" height="15"><path d="M8 7v8" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="5" r="3.6" fill="#d8452f" stroke="currentColor"/></svg>`;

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
  /** The player's pin at a point of the map, or a new one for there; null where none can go. */
  mapPin(x: number, y: number): Pin | null;
  /** Puts a pin in the map under a name; null takes it out. */
  setPin(pin: Pin, name: string | null): void;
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
  /** The next click on the map puts in a pin. */
  private pinning = false;
  /** The pin being named, and the box it is named in. */
  private pin: Pin | null = null;
  private readonly pinBox: HTMLFormElement;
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
          <span class="mapzoom"><a data-mapzoom="in" title="Zoom in (wheel)">+</a><a data-mapzoom="out" title="Zoom out (wheel)">−</a><a class="pin" data-mappin="1" title="Put a pin in the map: then click where (or right-click the map)">${PIN_ICON}</a></span>
          <form class="pinbox" style="display:none"><input type="text" maxlength="40" placeholder="Name this place" autocomplete="off" spellcheck="false">
            <button type="submit">Save</button><button type="button" data-pinout="1">Remove</button></form></div>
          <div class="maphint">Click a place to travel there · wheel or + / − to zoom, drag to look about · right-click to put in a pin of your own, or to rename or remove one · gold flags: where your quests lead · blue badges: your people at work · indoors, you are marked at the way out</div></div>
      </div>`;
    const body = root.querySelector<HTMLElement>(".bpages")!;
    this.mapCanvas = root.querySelector<HTMLCanvasElement>(".mappage canvas")!;
    this.pages.map = root.querySelector<HTMLElement>(".mappage")!;
    this.pinBox = root.querySelector<HTMLFormElement>(".pinbox")!;
    this.wirePins();
    for (const [tab, el] of Object.entries(mounts)) {
      this.pages[tab] = el;
      el.classList.add("bpage");
      if (el.parentElement !== body) body.append(el);
    }
    document.body.append(root);

    // The bag icon in the corner: opens the book at the Bag. Its title lists every tab's key.
    const bar = (this.bar = document.createElement("div"));
    bar.id = "bookbar";
    const keys = BOOK_TABS.map((t) => `${t.name}${keyLetter(t) ? ` (${keyLetter(t)})` : ""}`).join(", ");
    const bag = BOOK_TABS.find((t) => t.id === "person")!;
    bar.innerHTML = `<div class="bicon" data-btab="person" title="Your bag and the book: ${keys}">${BAG_ICON}<b>${keyLetter(bag)}</b><i></i></div>`;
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
      if (el && this.isOpen) this.host.close();
      else if (el) this.host.choose(el.dataset.btab as BookTab);
    });
    mapControls(this.mapCanvas, {
      pan: (dx, dy) => this.host.mapPan(dx, dy),
      zoom: (by, at) => this.host.mapZoom(by, at),
      click: (x, y) => (this.pinning ? this.openPin(x, y) : this.host.mapClick(x, y)),
      mark: (x, y) => this.openPin(x, y),
      hover: (at) => (this.mapMouse = at),
    });
    this.pages.map!.querySelector(".mapzoom")!.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-mapzoom],[data-mappin]");
      if (el?.dataset.mappin) this.setPinning(!this.pinning);
      else if (el) this.host.mapZoom(el.dataset.mapzoom === "in" ? 1.5 : 1 / 1.5, null);
    });
  }

  /** The name of a pin being written: over the map, by the pin. Enter or Save puts it in, Esc or a press on the
   *  map leaves it as it was. */
  private wirePins(): void {
    const box = this.pinBox;
    const input = box.querySelector("input")!;
    // (The page keeps the keyboard from its parts: this one needs it.)
    box.addEventListener("mousedown", (e) => e.stopPropagation());
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      if (this.pin) this.host.setPin(this.pin, input.value.trim() || "Pin");
      this.closePin();
    });
    box.querySelector("[data-pinout]")!.addEventListener("click", () => {
      if (this.pin) this.host.setPin(this.pin, null);
      this.closePin();
    });
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") this.closePin();
    });
    this.mapCanvas.addEventListener("mousedown", () => this.closePin());
    this.mapCanvas.addEventListener("wheel", () => this.closePin(), { passive: true });
  }

  private setPinning(on: boolean): void {
    this.pinning = on;
    this.pages.map!.classList.toggle("pinning", on);
  }

  private openPin(x: number, y: number): void {
    this.setPinning(false);
    this.pin = this.host.mapPin(x, y);
    if (!this.pin) return;
    const box = this.pinBox;
    const input = box.querySelector("input")!;
    input.value = this.pin.name;
    box.querySelector<HTMLElement>("[data-pinout]")!.style.display = this.pin.name ? "" : "none";
    box.style.display = "";
    box.style.left = `${Math.max(4, Math.min(this.mapCanvas.clientWidth - box.offsetWidth - 4, x - box.offsetWidth / 2))}px`;
    box.style.top = `${Math.min(this.mapCanvas.clientHeight - box.offsetHeight - 4, y + 12)}px`;
    input.focus();
    input.select();
  }

  private closePin(): void {
    this.pin = null;
    this.pinBox.style.display = "none";
    this.pinBox.querySelector("input")!.blur();
  }

  /** The map page shows a floor of the sewers (sewermap.ts), which is not zoomed or travelled on, or the island. */
  floorMap(on: boolean): void {
    const page = this.pages.map!;
    if (page.classList.contains("floor") === on) return;
    page.classList.toggle("floor", on);
    page.querySelector<HTMLElement>(".mapzoom")!.style.display = on ? "none" : "";
    page.querySelector<HTMLElement>(".maphint")!.style.visibility = on ? "hidden" : "";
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
    this.closePin();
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
    for (const el of this.bar.querySelectorAll<HTMLElement>(".bicon")) el.classList.add("on");
    this.marked = "";
  }

  hide(): void {
    this.isOpen = false;
    this.setPinning(false);
    this.closePin();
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
    for (const el of this.bar.querySelectorAll<HTMLElement>(".bicon")) el.classList.toggle("new", on.length > 0);
  }
}
