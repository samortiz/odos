// The game menu, opened with Esc: resume, save to a slot, load a slot, start a new game, and
// help. A DOM overlay over the canvas; the game is paused while it is open. The game also opens
// with it, as a title page (show({ returning })): Continue (or Play), load, new game, help.

import { version } from "../package.json";
import "./menu.css";

/** Every control, for the menu's help page and the in-game help box. */
export const CONTROLS: [keys: string, action: string][] = [
  ["WASD / arrows", "move (Shift: walk)"],
  ["Left click", "move, or attack an enemy (hold to repeat); talk to someone; open a gate, a chest or your own desk; sleep in a bed (from 19:00); with a bow, or a charged staff or wand, shoot a bird on the wing"],
  ["Right click", "swing toward the mouse pointer, at anything, animals too (hold to repeat); a bow, or a charged staff or wand, shoots at it, or at a creature in the air if you point at the creature itself. It never sets you moving, and a swing on the run doesn't slow you"],
  ["Space / J", "swing, aimed at the nearest enemy (a bow, or a charged staff or wand, shoots at the mouse pointer)"],
  ["F / Tab", "draw or sheathe your weapon"],
  ["Q", "take up the next weapon or tool in your Equip squares, under your gear (or click the hand, left of the hotbar, to choose)"],
  ["Click arrows", "left of the hotbar, with a bow in hand: choose which of your equipped arrows to shoot (equip them in Arrows, under your gear)"],
  ["X", "get down from a horse (click a riding horse to get on, once you can ride)"],
  ["Ctrl+click", "in the bag: split a stack in half (into the chest or a companion's kit, if one is open); Ctrl+drag puts the half where you drop it; right-click for more"],
  ["C", "sneak: noticed from half as far (running: half again as far)"],
  ["Left click", "with a trade and its tool: fish deep water, cut a tree, mine a boulder, butcher or skin a carcass"],
  ["Wheel, + / −", "zoom"],
  ["E", "the book at Person: your gear, bag and purse (a chest or a companion's kit opens beside it), skills and spells"],
  ["M", "the book at the map: where you are (indoors: the way you came in), where quests lead; with a Wand of Wayfaring used, click a place to travel; wheel or + / − to zoom (more names show), drag to look about; right-click to put in a pin of your own and name it"],
  ["L", "the book at Messages: every line that has shown over your head, to read again"],
  ["Book tabs", "click the corner icons or the book's tabs for the almanac, quests, party and cooking; the open tab's key, or Esc, closes the book (the game waits while it is open); ↑ / ↓ go up and down an almanac list"],
  ["Your desk", "in a building you have bought: hire people, give them schedules to keep, pay them, and see what needs your attention and what they bring in (the game waits while it is open; Esc closes it)"],
  ["B", "in a building you have bought: move the furniture. Click a piece, then where it goes (R turns it; right-click leaves it); B or Esc when you are done"],
  ["H", "show or hide this help on screen"],
  ["G", "debug overlay"],
  ...(import.meta.env.DEV ? [["F9", "development: fill the almanac with everything (reveal.ts)"] as [string, string]] : []),
  ...(import.meta.env.DEV ? [["F4", "development: four people for hire, round you (strangers.ts)"] as [string, string]] : []),
  ...(import.meta.env.DEV ? [["F2", "development: show what the rocks go by; with Shift, the ground you are on slides (debug.ts)"] as [string, string]] : []),
  ...(import.meta.env.DEV ? [["F8", "development: give yourself any item, gear, coin or skill (debug.ts)"] as [string, string]] : []),
  ["1 – 8", "use that hotbar square: eat, drink, or cast (a spell with a target flies at the mouse pointer); in a conversation, 1 – 9 answer"],
  ["Click a spell", "on the hotbar: then click targets, as often as you like (the spell again, Esc or right click: put it away)"],
  ["Esc", "this menu; closes the book, or ends a conversation, first"],
];

/** What one save slot holds, for listing. */
export interface SlotInfo {
  /** The name the player gave the save (absent in saves from before names). */
  name?: string;
  /** Null for an empty slot. */
  summary: string | null;
  /** When it was saved (ms since 1970). */
  savedAt?: number;
  /** Saved by another version of the game: shown, but it cannot be loaded. */
  stale?: boolean;
}

/** What the menu needs from the game. */
export interface MenuHost {
  slots(): Promise<SlotInfo[]>;
  /** Whether it was saved. */
  save(slot: number, name: string): Promise<boolean>;
  /** A name for a new save, when the player gives none. */
  defaultName(): string;
  /** Whether there was a game to load. */
  load(slot: number): Promise<boolean>;
  newGame(): void;
}

type Page = "main" | "save" | "load" | "help" | "new" | "name";

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const when = (t: number) =>
  new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export class Menu {
  private readonly root: HTMLElement;
  private page: Page = "main";
  /** The slot being named on the "name" page. */
  private naming = 0;
  /** What the slots hold, read as a page that shows them opens. */
  private slots: SlotInfo[] = [];
  /** A save or load is under way: buttons and Esc wait for it. */
  private busy = false;
  /** Opened as the game starts (the title page): Resume is Continue, or Play for a first game. */
  private start: { returning: boolean } | null = null;
  open = false;

  constructor(private readonly host: MenuHost) {
    this.root = document.createElement("div");
    this.root.id = "menu";
    this.root.style.display = "none";
    document.body.append(this.root);
    this.root.addEventListener("mousedown", (e) => {  // keep keys with the game, bar the name field
      if ((e.target as HTMLElement).tagName !== "INPUT") e.preventDefault();
    });
    this.root.addEventListener("keydown", (e) => {
      if (this.page === "name" && e.key === "Enter") this.act("save", String(this.naming));
    });
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    this.root.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
      if (el && !el.classList.contains("off")) this.act(el.dataset.act!, el.dataset.slot);
      else if (e.target === this.root && !this.busy) this.close();  // a click outside the box
    });
  }

  /** Opens at the main page; `start` when the game has just loaded (the title page), saying
   *  whether there is a game in progress to continue. */
  show(start?: { returning: boolean }): void {
    this.open = true;
    this.start = start ?? null;
    this.root.classList.toggle("title", !!start);
    this.go("main");
    this.root.style.display = "";
  }

  close(): void {
    this.open = false;
    this.start = null;
    this.root.classList.remove("title");
    this.root.style.display = "none";
  }

  /** Esc while open: back to the main page, or closed from there. */
  back(): void {
    if (this.busy) return;
    if (this.page === "main") this.close();
    else this.go(this.page === "name" ? "save" : "main");
  }

  private async go(page: Page): Promise<void> {
    this.page = page;
    if (page === "save" || page === "load" || page === "name") {
      this.slots = await this.host.slots();
      if (this.page !== page) return;  // gone on elsewhere meanwhile
    }
    this.root.innerHTML = `<div class="box${page === "help" ? " wide" : ""}">${this.html()}</div>`;
    const field = this.root.querySelector<HTMLInputElement>("input");
    if (field) {
      field.focus();
      field.select();
    }
  }

  private async act(act: string, slot?: string): Promise<void> {
    if (this.busy) return;
    if (act === "resume") this.close();
    else if (act === "page") this.go(slot as Page);
    else if (act === "name") {
      this.naming = +slot!;
      this.go("name");
    } else if (act === "save") {
      const field = this.root.querySelector<HTMLInputElement>("input");
      const name = field?.value.trim() || this.host.defaultName();
      const saved = await this.wait(this.host.save(+slot!, name));
      await this.go("save");
      this.flash(saved ? `Saved “${name}” to slot ${+slot! + 1}` : "Could not save: the browser would not keep it");
    } else if (act === "load") {
      if (await this.wait(this.host.load(+slot!))) this.close();
      else this.flash("Could not load that save");
    } else if (act === "new") {
      this.host.newGame();
      this.close();
    }
  }

  /** Holds the menu as it is until a save or load is done. */
  private async wait<T>(work: Promise<T>): Promise<T> {
    this.busy = true;
    try {
      return await work;
    } finally {
      this.busy = false;
    }
  }

  private flash(text: string): void {
    const note = this.root.querySelector(".note");
    if (note) note.textContent = text;
  }

  private html(): string {
    const back = `<div class="btn back" data-act="page" data-slot="main">Back</div>`;
    switch (this.page) {
      case "main":
        if (this.start) {
          const back = this.start.returning;
          return `<h1>Odos</h1><div class="tag">Not all who wander are lost</div>
          <div class="btn primary" data-act="resume">${back ? "Continue" : "Play"}</div>
          <div class="btn" data-act="page" data-slot="load">Load game</div>
          ${back ? `<div class="btn" data-act="page" data-slot="new">New game</div>` : ""}
          <div class="btn" data-act="page" data-slot="help">Help</div>
          <div class="hint">Esc to ${back ? "continue" : "play"}</div>`;
        }
        return `<h1>Odos</h1>
          <div class="btn" data-act="resume">Resume</div>
          <div class="btn" data-act="page" data-slot="save">Save game</div>
          <div class="btn" data-act="page" data-slot="load">Load game</div>
          <div class="btn" data-act="page" data-slot="new">New game</div>
          <div class="btn" data-act="page" data-slot="help">Help</div>
          <div class="hint">Esc to resume</div>`;
      case "save":
      case "load": {
        const saving = this.page === "save";
        const rows = this.slots.map((s, i) => {
          const usable = saving || (s.summary && !s.stale);
          const detail = !s.summary ? "Empty"
            : `${s.name ? `<em>${esc(s.name)}</em>` : ""}${s.summary}<small>${s.stale ? "from an older version" : when(s.savedAt!)}</small>`;
          return `<div class="btn slot${usable ? "" : " off"}" data-act="${saving ? "name" : "load"}" data-slot="${i}">
            <b>${i + 1}</b><span>${detail}</span></div>`;
        }).join("");
        return `<h2>${saving ? "Save game" : "Load game"}</h2>${rows}
          <div class="note">${saving ? "Choose a slot, then name the save." : "Loading leaves the game in progress unsaved."}</div>${back}`;
      }
      case "name": {
        const s = this.slots[this.naming];
        const name = s.summary ? (s.name ?? "") : this.host.defaultName();
        const warn = s.summary
          ? `<p class="warn">Slot ${this.naming + 1} already holds ${s.name ? `“${esc(s.name)}”` : "a save"}
             (${s.summary}, ${s.stale ? "from an older version" : `saved ${when(s.savedAt!)}`}).
             Saving here overwrites it, and it cannot be got back.</p>`
          : "";
        return `<h2>Save to slot ${this.naming + 1}</h2>
          <label class="field">Name<input type="text" maxlength="40" value="${esc(name)}" spellcheck="false"></label>
          ${warn}
          <div class="btn${s.summary ? " danger" : ""}" data-act="save" data-slot="${this.naming}">${s.summary ? "Overwrite and save" : "Save"}</div>
          <div class="btn back" data-act="page" data-slot="save">Back</div>`;
      }
      case "new":
        return `<h2>New game</h2>
          <p>Start again as a new explorer, at the start, with the starting kit? The game in
          progress is lost unless saved; save slots are kept.</p>
          <div class="btn danger" data-act="new">Start a new game</div>${back}`;
      case "help":
        return `<h2>Help <span class="version">version ${version}</span></h2>
          <div class="keys">${CONTROLS.map(([k, a]) => `<div class="key"><b>${k}</b><span>${a}</span></div>`).join("")}</div>
          <p class="small">Walk off a map where a road leaves it to go on; walk into a glowing doorway
          to go inside. Monsters drop coins and gear. Gear in the bag (E) is worn with a click;
          a chest opens in the book, beside the bag.</p>${back}`;
    }
  }
}
