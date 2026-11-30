import { loadSheet } from "./assets";
import { SHEETS } from "./defs";
import { Game, type WorldIndex } from "./game";
import { loadLandscape } from "./landscape";

async function main() {
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  ctx.fillStyle = "#f3ead0";
  ctx.font = "16px monospace";
  ctx.fillText("Loading…", 20, 30);

  const world = fetch(`${import.meta.env.BASE_URL}assets/maps/world.json`).then((r) => {
    if (!r.ok) throw new Error("No maps: run npm run maps");
    return r.json() as Promise<WorldIndex>;
  });
  // Other characters' sheets load with the map that spawns them (Game.loadMap).
  const [explorer, landscape, index] = await Promise.all([loadSheet(SHEETS.explorer), loadLandscape(), world]);
  const game = new Game(canvas, { explorer }, landscape, index);
  await game.loadMap(index.start.map);
  if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    game.update(dt);
    game.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error(err);
  document.body.innerHTML = `<pre style="color:#f88;padding:16px">${String(err)}</pre>`;
});
