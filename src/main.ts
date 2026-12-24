import { loadSheet } from "./assets";
import { SHEETS } from "./data/creatures";
import { Game, type WorldIndex } from "./game";
import { loadLandscape } from "./landscape";
import { upgradeSave } from "./migrate";
import { AUTOSAVE, autosaved, openStorage } from "./storage";

const splash = document.getElementById("splash")!;

/** The splash's bar and line: how far loading has got. */
function loading(share: number, what: string): void {
  splash.querySelector<HTMLElement>(".bar i")!.style.width = `${Math.round(share * 100)}%`;
  splash.querySelector(".what")!.textContent = what;
}

/** Loads the game behind the splash, then shows it with the menu over it (Continue, Load, New). */
async function main() {
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  // There is a game to continue (an autosave) before anything is written. Saves from an earlier
  // release are brought up to date first (migrate.ts).
  await openStorage(upgradeSave);
  const returning = autosaved(AUTOSAVE.hero) !== null;

  // Three things load at once; the bar moves on as each arrives.
  let done = 0;
  const step = <T>(p: Promise<T>) => p.then((v) => {
    loading(0.1 + 0.6 * (++done / 3), "Unrolling the map…");
    return v;
  });
  loading(0.06, "Unrolling the map…");
  const world = fetch(`${import.meta.env.BASE_URL}assets/maps/world.json`).then((r) => {
    if (!r.ok) throw new Error("No maps: run npm run maps");
    return r.json() as Promise<WorldIndex>;
  });
  // Other characters' sheets load with the map that spawns them (Game.loadMap).
  const [explorer, landscape, index] = await Promise.all([step(loadSheet(SHEETS.explorer)), step(loadLandscape()), step(world)]);
  loading(0.75, "Finding your feet…");
  const game = new Game(canvas, { explorer }, landscape, index);
  // Carrying on: the map and spot the game in progress was last at; else the island's start.
  const where = returning ? game.lastWhere() : null;
  await game.loadMap(where?.map ?? index.start.map, where?.arrival ?? null);
  // Closing the page notes where the player stood, between the game's own saves.
  window.addEventListener("pagehide", () => game.saveWhere());
  if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;
  loading(1, "");
  // The pictures this map had no use for come behind it.
  void landscape.need().catch((err) => console.warn("landscape:", err));
  game.showTitle(returning);

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    game.update(dt);
    game.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame((now) => {
    frame(now);
    // The first frame is drawn behind it: the splash fades to the game and its menu.
    splash.classList.add("gone");
    setTimeout(() => splash.remove(), 700);
  });
}

main().catch((err) => {
  console.error(err);
  const what = splash.querySelector(".what")!;
  what.classList.add("bad");
  what.textContent = String(err);
});
