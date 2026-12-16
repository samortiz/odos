#!/usr/bin/env node
// npm run maps: compile maps/*.toml into public/assets/maps/, with previews in output/maps/.
//
// The compiler itself (tools/compile.ts) runs in headless Chrome through a Vite dev server,
// so it uses the game's own code and its previews look exactly like the game. This script
// reads the TOML files (with Python's tomllib), drives the page over the DevTools protocol,
// and writes what it returns. Set CHROME to use another browser binary.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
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
print(json.dumps(out))`;
  try {
    return JSON.parse(execFileSync("python3", ["-c", script, MAPS], { encoding: "utf8" }));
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

async function main() {
  const input = readToml();
  const server = await createServer({ root: ROOT, logLevel: "error", server: { watch: null, port: 5190, strictPort: false } });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const port = 9300 + Math.floor(Math.random() * 500);
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", `--remote-debugging-port=${port}`,
    `--user-data-dir=${join(ROOT, "output", ".chrome")}`, "about:blank"], { stdio: "ignore" });
  let result;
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
    const send = (method, params = {}) => new Promise((r) => {
      const n = ++id;
      waiting.set(n, r);
      ws.send(JSON.stringify({ id: n, method, params }));
    });
    await send("Runtime.enable");
    await send("Page.navigate", { url: `${url}tools/compile.html` });
    for (let i = 0; ; i++) {
      const ready = await send("Runtime.evaluate", { expression: "typeof window.compileMaps", returnByValue: true });
      if (ready.result?.result?.value === "function") break;
      if (i > 150) throw new Error("the compiler page did not load");
      await sleep(200);
    }
    const reply = await send("Runtime.evaluate", {
      expression: `window.compileMaps(${JSON.stringify(input)})`, awaitPromise: true, returnByValue: true,
    });
    if (reply.result?.exceptionDetails) throw new Error(reply.result.exceptionDetails.exception?.description);
    if (!reply.result?.result) throw new Error(`the compiler page gave no result: ${JSON.stringify(reply).slice(0, 500)}`);
    result = reply.result.result.value;
    ws.close();
  } finally {
    chrome.kill();
    await server.close();
  }

  for (const line of result.log) console.log(line);
  for (const w of result.warnings) console.log(`WARNING ${w}`);
  for (const e of result.errors) console.log(`ERROR ${e}`);
  if (result.errors.length) process.exit(1);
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
