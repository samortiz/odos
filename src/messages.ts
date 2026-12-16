// The messages: every line that has floated up over the player (Game.note), kept so it can be read again on
// the book's Messages page. Saved with the people (People.messages). Docs: docs/player.md, Messages.

import "./messages.css";
import { dateText, dayOf, timeText } from "./daytime";
import { esc } from "./itemtext";
import type { Note } from "./rpg";

/** One, as saved: the clock it came at (the last time, if it came again at once) and how many times. */
export interface Message {
  at: number;
  text: string;
  color?: string;
  big?: true;
  n?: number;
}

/** The most that are kept, the latest. */
const MOST = 400;
/** The same line again within so many game hours is counted, not written down again. */
const AGAIN = 0.5;

export function keepMessage(all: Message[], clock: number, { text, color, big }: Note): void {
  const last = all.at(-1);
  if (last && last.text === text && clock - last.at < AGAIN) {
    last.at = clock;
    last.n = (last.n ?? 1) + 1;
    return;
  }
  all.push({ at: clock, text, ...(color ? { color } : {}), ...(big ? { big } : {}) });
  if (all.length > MOST) all.splice(0, all.length - MOST);
}

/** The page: the latest first, by day, with a search. */
export class MessagePage {
  readonly root: HTMLElement;
  private readonly list: HTMLElement;
  private readonly find: HTMLInputElement;

  constructor(private readonly messages: () => Message[]) {
    const root = (this.root = document.createElement("div"));
    root.id = "messages";
    root.innerHTML = `<input type="search" placeholder="Search…" spellcheck="false"><div class="list"></div>`;
    this.list = root.querySelector(".list")!;
    this.find = root.querySelector("input")!;
    this.find.addEventListener("input", () => this.draw());
    // Esc leaves the field (and the next one shuts the book); no key typed in it is the game's.
    this.find.addEventListener("keydown", (e) => {
      if (e.code === "Escape") this.find.blur();
      e.stopPropagation();
    });
    root.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  /** The page was turned to. */
  enter(): void {
    this.find.value = "";
    this.draw();
    this.list.scrollTop = 0;
  }

  /** The book was shut or turned: the field must not go on taking the game's keys. */
  leave(): void {
    this.find.blur();
  }

  private draw(): void {
    const words = this.find.value.trim().toLowerCase().split(/\s+/);
    const found = this.messages().filter((m) => words.every((w) => m.text.toLowerCase().includes(w))).reverse();
    let day = NaN;
    this.list.innerHTML = found.map((m) => {
      const head = dayOf(m.at) === day ? "" : `<h4>${esc(dateText(m.at))}</h4>`;
      day = dayOf(m.at);
      return `${head}<div class="${m.big ? "big" : ""}"><time>${timeText(m.at)}</time><span style="color:${esc(m.color ?? "#e8e0c8")}">${esc(m.text)}</span>${m.n ? `<small>× ${m.n}</small>` : ""}</div>`;
    }).join("") || `<p>${this.messages().length ? "Nothing like that." : "No messages yet. What shows over your head as you play is kept here."}</p>`;
  }
}
