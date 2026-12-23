// A question put to the player with a few answers (the sewers' grate and wells, sewerrun.ts), in the
// conversation box's dress. The game waits while it is open: click an answer, press its number, or Esc for
// the last one (always the one that changes nothing).

import "./dialogue.css";
import type { Input } from "./input";

export interface Answer {
  text: string;
  /** A few words after it, in small type. */
  hint?: string;
  do?: () => void;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export class Ask {
  private readonly root: HTMLElement;
  private answers: Answer[] = [];

  constructor() {
    this.root = document.createElement("div");
    this.root.id = "ask";
    this.root.className = "talkbox";
    this.root.style.display = "none";
    document.body.append(this.root);
    this.root.addEventListener("mousedown", (e) => e.preventDefault());
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    this.root.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-ask]");
      if (el) this.choose(Number(el.dataset.ask));
    });
  }

  get open(): boolean {
    return this.answers.length > 0;
  }

  show(title: string, note: string, text: string, answers: Answer[]): void {
    this.answers = answers;
    this.root.innerHTML = `
      <div class="who"><b>${esc(title)}</b>${note ? `<small>${esc(note)}</small>` : ""}</div>
      <p class="say">${esc(text)}</p>
      ${answers.map((a, i) => `<div class="opt" data-ask="${i}"><b>${i + 1}</b><span>${esc(a.text)}${a.hint ? ` <small>${esc(a.hint)}</small>` : ""}</span></div>`).join("")}`;
    this.root.style.display = "";
  }

  hide(): void {
    this.answers = [];
    this.root.style.display = "none";
  }

  private choose(i: number): void {
    const a = this.answers[i];
    if (!a) return;
    this.hide();
    a.do?.();
  }

  /** Reads the keys and keeps the box centred under the game view, each frame it is open. */
  update(canvas: HTMLCanvasElement, input: Input): void {
    const r = canvas.getBoundingClientRect();
    this.root.style.left = `${r.left + r.width / 2}px`;
    this.root.style.maxWidth = `${Math.max(260, r.width - 32)}px`;
    if (input.hit("Escape")) return this.choose(this.answers.length - 1);
    for (let i = 0; i < Math.min(9, this.answers.length); i++) if (input.hit(`Digit${i + 1}`, `Numpad${i + 1}`)) return this.choose(i);
  }
}
