#!/usr/bin/env node
// npm run maps: compile maps/*.toml into public/assets/maps/, with previews in output/maps/.
// npm run maps -- --only int_cave,greyfells: a quick draft of a few maps: their previews (and the
//   compiler's word on each by itself) in output/maps/, nothing written for the game.
// What grows on each outdoor map is pinned in maps/plants/<id>.txt, and a build never moves it. To change it,
// edit the file, or (every map without --only; draws up to four maps as drafts; build afterwards):
//   -- --grow prp_130,cowslips --only vale_01    grow these kinds again by their rules, all else staying
//        --near 40,60,15    only within 15 m of [40, 60]          --seed 2    another draw of the same rules
//        --features all    only on ground marked `feature` in the map (or some: --features "aspen copse,bog")
//   -- --grow all --only new_map                 everything (a new map, or with --near a piece of ground redrawn)
//   -- --clear                                   drop what now stands on a road, in a building or in water
//
// The compiler itself (tools/compile.ts) runs in headless Chrome through a Vite dev server,
// so it uses the game's own code and its previews look exactly like the game. This script
// reads the TOML files (with Python's tomllib), drives the page over the DevTools protocol,
// and writes what it returns. The pictures are shared out between several browsers at once
// (ODOS_PARTS, default by the machine's cores and memory). Set CHROME to use another browser binary.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, freemem } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MAPS = join(ROOT, "maps");
const CHROME = process.env.CHROME ?? "google-chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readToml() {
  const script = `
import json, sys, tomllib, pathlib
root = pathlib.Path(sys.argv[1])
out = {"world": tomllib.loads((root / "world.toml").read_text()),
       "scatter": tomllib.loads((root / "scatter.toml").read_text()),
       "maps": {}}
for path in sorted(root.glob("*.toml")):
    if path.stem not in ("world", "scatter", "creatures"):
        out["maps"][path.stem] = tomllib.loads(path.read_text())
out["plants"] = {p.stem: p.read_text() for p in sorted((root / "plants").glob("*.txt"))}
print(json.dumps(out))`;
  try {
    return JSON.parse(execFileSync("python3", ["-c", script, MAPS], { encoding: "utf8", maxBuffer: 1 << 28 }));
  } catch (err) {
    console.error(String(err.stderr || err.message).trim());
    process.exit(1);
  }
}

async function devtools(port) {
  for (let i = 0; i < 60; i++) {
    await sleep(200);
    try {
      const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
  }
  throw new Error("Chrome did not start");
}

/** One browser's share of the work (compile.ts, Share). */
async function compileIn(url, input, share) {
  const port = 20000 + (process.pid % 5000) * 8 + share.part;  // by process, so runs side by side never share one
  // Each draft has a profile of its own, so drafts of different maps can run at once.
  const profile = join(ROOT, "output", `.chrome${share.only ? `_draft_${process.pid}` : share.part || ""}`);
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  try {
    const ws = new WebSocket(await devtools(port));
    await new Promise((r) => ws.addEventListener("open", r));
    let id = 0;
    const waiting = new Map();
    ws.addEventListener("message", (e) => {
      const m = JSON.parse(e.data);
      if (waiting.has(m.id)) {
        waiting.get(m.id)(m);
        waiting.delete(m.id);
      }
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
        console.error("page:", m.params.args.map((a) => a.value ?? a.description).join(" "));
      }
    });
    // A browser that dies answers nothing: fail rather than wait for it.
    const gone = new Promise((_, no) => ws.addEventListener("close", () => no(new Error(`browser ${share.part} closed before it was done`))));
    gone.catch(() => {});
    const send = (method, params = {}) => Promise.race([gone, new Promise((r) => {
      const n = ++id;
      waiting.set(n, r);
      ws.send(JSON.stringify({ id: n, method, params }));
    })]);
    await send("Runtime.enable");
    await send("Page.navigate", { url: `${url}tools/compile.html` });
    for (let i = 0; ; i++) {
      const ready = await send("Runtime.evaluate", { expression: "typeof window.compileMaps", returnByValue: true });
      if (ready.result?.result?.value === "function") break;
      if (i > 150) throw new Error("the compiler page did not load");
      await sleep(200);
    }
    const reply = await send("Runtime.evaluate", {
      expression: `window.compileMaps(${JSON.stringify(input)}, ${JSON.stringify(share)})`, awaitPromise: true, returnByValue: true,
    });
    if (reply.result?.exceptionDetails) throw new Error(reply.result.exceptionDetails.exception?.description);
    if (!reply.result?.result) throw new Error(`the compiler page gave no result: ${JSON.stringify(reply).slice(0, 500)}`);
    ws.close();
    return reply.result.result.value;
  } finally {
    const closed = new Promise((r) => chrome.once("exit", r));
    chrome.kill();
    if (share.only) {
      await closed;
      // Chrome's helpers may still be writing to it for a moment; one left behind does no harm.
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
    }
  }
}

async function main() {
  const input = readToml();
  const fail = (why) => {
    console.error(why);
    process.exit(1);
  };
  const args = process.argv.slice(2);
  const known = { "--only": true, "--grow": true, "--near": true, "--seed": true, "--features": true, "--clear": false };
  const opt = {};
  for (let i = 0; i < args.length; i++) {
    if (!(args[i] in known)) fail(`unknown option ${args[i]} (${Object.keys(known).join(", ")})`);
    opt[args[i]] = known[args[i]] ? (args[++i] ?? "") : true;
  }
  const list = (v) => v.split(",").map((s) => s.trim()).filter(Boolean);
  let only = opt["--only"] === undefined ? null : list(opt["--only"]);
  if (only && (!only.length || only.some((id) => !input.maps[id]))) {
    fail(`--only wants map ids, such as int_cave,greyfells (unknown: ${only.filter((id) => !input.maps[id]).join(", ") || "none given"})`);
  }
  if (opt["--grow"] !== undefined) {
    const assets = list(opt["--grow"]);
    if (!assets.length) fail("--grow wants kinds of plant, by id or name (prp_130,Cowslips), or all");
    if (assets.includes("all") && !only && opt["--features"] === undefined) fail("--grow all wants --only: it would throw away every pinned plant on the island");
    const near = opt["--near"] === undefined ? undefined : list(opt["--near"]).map(Number);
    if (near && (near.length !== 3 || !near.every(Number.isFinite) || only?.length !== 1)) fail("--near wants x,y,radius, and --only one map");
    const seed = Number(opt["--seed"] ?? 0);
    if (!Number.isInteger(seed)) fail("--seed wants a whole number");
    const features = opt["--features"] === undefined ? undefined : list(opt["--features"]);
    if (features && !features.length) fail("--features wants names, as in the maps' `feature`, or all");
    input.grow = { assets, near, seed, features };
  } else if (opt["--near"] !== undefined || opt["--seed"] !== undefined || opt["--features"] !== undefined) fail("--near, --seed and --features go with --grow");
  input.clear = !!opt["--clear"];
  if (input.grow || input.clear) only ??= Object.keys(input.world.maps);
  // About two cores and 3 GB each, so the machine stays usable.
  const room = Math.floor(Math.min(availableParallelism() / 2, freemem() / 3e9));
  const of = only ? 1 : Math.max(1, Math.min(6, Number(process.env.ODOS_PARTS) || room));
  const server = await createServer({ root: ROOT, logLevel: "error", server: { watch: null, port: 5190, strictPort: false } });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  let result;
  try {
    const parts = await Promise.all(Array.from({ length: of }, (_, part) => compileIn(url, input, { part, of, ...(only ? { only } : {}) })));
    result = { ...parts[0], files: parts.flatMap((p) => p.files) };
  } finally {
    await server.close();
  }

  for (const line of result.log) console.log(line);
  for (const w of result.warnings) console.log(`WARNING ${w}`);
  for (const e of result.errors) console.log(`ERROR ${e}`);
  if (result.errors.length) process.exit(1);
  if (only) {
    for (const f of result.files) {
      mkdirSync(dirname(join(ROOT, f.path)), { recursive: true });
      writeFileSync(join(ROOT, f.path), f.png ? Buffer.from(f.png, "base64") : f.text);
    }
    console.log(result.files.length ? `Draft: ${result.files.map((f) => f.path).join(" ")}` : "Nothing changed");
    if (result.files.some((f) => f.text)) console.log("Pinned plants changed: npm run maps puts them in the game");
    return;
  }
  // Replace the previous build's files so removed maps and views disappear.
  for (const folder of ["public/assets/maps", "public/assets/maps/work", "output/maps", "output/maps/seams"]) {
    const dir = join(ROOT, folder);
    mkdirSync(dir, { recursive: true });
    for (const name of readdirSync(dir)) if (/\.(json|png)$/.test(name)) rmSync(join(dir, name));
  }
  for (const f of result.files) {
    const path = join(ROOT, f.path);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, f.png ? Buffer.from(f.png, "base64") : f.text);
  }
  console.log(`Wrote ${result.files.length} files: maps to public/assets/maps/, previews to output/maps/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
