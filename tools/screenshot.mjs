// In-game screenshots, for checking maps as the player sees them. Needs the dev server
// (npm run dev, http://localhost:5173) and google-chrome. Drives headless Chrome over the
// DevTools protocol; no other dependencies.
//
//   node tools/screenshot.mjs <out.png> [map x y [zoom]]   # stand at (x, y) on a map (its own metres)
//   node tools/screenshot.mjs <out.png> overworld           # the map view (M)
//   node tools/screenshot.mjs <out.png> title               # the menu the game starts with
//
// zoom is an index into ZOOMS in src/game.ts (0 farthest out; the game starts at 3, the last). Prints
// any errors the page logged.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [out, map, x, y, zoom] = process.argv.slice(2);
if (!out) {
  console.error("usage: node tools/screenshot.mjs <out.png> [map x y [zoom] | overworld | title]");
  process.exit(1);
}
const url = process.env.ODOS_URL ?? "http://localhost:5173/";
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "odos-shot-"));
const chrome = spawn(process.env.CHROME ?? "google-chrome", ["--headless=new", "--no-sandbox", `--remote-debugging-port=${port}`,
  "--window-size=1600,1000", `--user-data-dir=${profile}`, "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let tabs;
  for (let i = 0; i < 50 && !tabs; i++) {
    try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); }
  }
  const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errors.push(d.params.args.map((a) => a.value ?? a.description).join(" "));
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true })).result;
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url });
  // window.game is the canvas (id "game") until the dev build puts the Game there.
  for (let i = 0; i < 120; i++) {
    if ((await run("!!(window.game && window.game.loadMap)")).result?.value) break;
    await sleep(500);
  }
  await sleep(2000);
  // The game starts with its menu open (the title page): put it away, unless that is the shot.
  if (map !== "title") await run("window.game.menu.close()");
  if (map === "overworld") {
    for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, code: "KeyM", key: "m", windowsVirtualKeyCode: 77 });
  } else if (map && map !== "title") {
    const r = await run(`(async () => { await window.game.loadMap(${JSON.stringify(map)}); window.game.player.pos = window.game.world.here.at([${+x}, ${+y}]);` +
      `${zoom !== undefined ? ` window.game.zoomIndex = ${+zoom};` : ""} })()`);
    if (r.exceptionDetails) errors.push(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  }
  await sleep(4000);
  const shot = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(out, Buffer.from(shot.result.data, "base64"));
  console.log(`wrote ${out}; errors: ${errors.length ? "\n" + errors.join("\n") : "none"}`);
  ws.close();
} finally {
  const closed = new Promise((r) => chrome.once("exit", r));
  chrome.kill();
  await closed;
  // Its profile is some 240 MB. (Chrome's helpers may still be writing to it for a moment.)
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
}
