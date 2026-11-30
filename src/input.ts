// Keyboard and mouse state, polled once per frame by the game.

export interface ClickEvent {
  x: number;
  y: number;
  button: number;
}

export class Input {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  clicks: ClickEvent[] = [];
  mouseX = 0;
  mouseY = 0;
  mouseDown = [false, false, false];
  wheel = 0;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", (e) => {
      if (typing(e)) return;  // a name being typed into the menu
      if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.mouseDown = [false, false, false];
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("mousemove", (e) => {
      this.mouseX = e.offsetX;
      this.mouseY = e.offsetY;
    });
    canvas.addEventListener("mousedown", (e) => {
      this.mouseX = e.offsetX;
      this.mouseY = e.offsetY;
      this.mouseDown[e.button] = true;
      this.clicks.push({ x: e.offsetX, y: e.offsetY, button: e.button });
    });
    window.addEventListener("mouseup", (e) => {
      this.mouseDown[e.button] = false;
    });
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.wheel += Math.sign(e.deltaY);
      },
      { passive: false },
    );
  }

  down(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }

  /** True only on the frame the key went down. */
  hit(...codes: string[]): boolean {
    return codes.some((c) => this.pressed.has(c));
  }

  /** Clears per-frame state. Call at the end of each frame. */
  endFrame(): void {
    this.pressed.clear();
    this.clicks = [];
    this.wheel = 0;
  }
}

/** True for keys typed into a text field (a save's name), which the game leaves alone. */
function typing(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA") && e.code !== "Escape";
}
