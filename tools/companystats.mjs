#!/usr/bin/env node
// npm run companystats: what a company makes (tools/companystats.ts), worked out by the game's own
// ledger, with nothing drawn. `--days N` (30) and `--tries N` (3: how many people each figure is the mean of);
// `--only forage` (or fish, chop, hunt, pot, trade) and `--town ashford` do that alone, and `--show` adds the
// first days of each one's report. `--size` fills a company to its limit instead, and measures what it adds to a save
// (with `--alone`, each of them going out alone, which takes the most).

import { spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const num = (name, or) => (process.argv.includes(name) ? Number(process.argv[process.argv.indexOf(name) + 1]) : or);
const word = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : "");
const json = (path) => JSON.parse(readFileSync(join(ROOT, "public", path), "utf8"));

// The maps' work data comes from the files. Nothing is saved: storage.ts is never opened.
globalThis.fetch = async (url) => {
  const path = String(url).replace(/^.*?assets\//, "assets/").replace(/\?.*$/, "");
  return { ok: true, status: 200, json: async () => json(path) };
};

const server = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: "custom" });
try {
  const { companyStats, companySize, summary } = await server.ssrLoadModule("/tools/companystats.ts");
  const sheet = readdirSync(join(ROOT, "public/assets/characters")).find((f) => /^chr_001_.*\.json$/.test(f) && !f.includes("__"));
  const files = {
    world: json("assets/maps/world.json"),
    explorer: json(`assets/characters/${sheet}`),
    landscape: readdirSync(join(ROOT, "public/assets/landscape")).filter((f) => f.endsWith(".json")).map((f) => json(`assets/landscape/${f}`)),
  };
  if (process.argv.includes("--size")) await companySize(files, num("--days", 60), process.argv.includes("--alone"), console.log);
  else if (word("--town")) {
    const all = await companyStats(files, { days: num("--days", 30), tries: num("--tries", 3), only: word("--only"), town: word("--town"), show: process.argv.includes("--show") }, console.log);
    if (process.argv.includes("--part")) console.log(`PART ${JSON.stringify(all)}`);
    else summary(all, console.log);
  } else {
    // A town to each process, for they are long at it.
    const { TOWNS } = await server.ssrLoadModule("/src/data/towns.ts");
    const all = [];
    await Promise.all(Object.keys(TOWNS).map((town) => new Promise((done, fail) => {
      let text = "";
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), "--town", town, "--part"], { stdio: ["ignore", "pipe", "inherit"] });
      child.stdout.on("data", (d) => (text += d));
      child.on("close", (code) => {
        if (code) return fail(new Error(`${town} failed`));
        const part = text.split("\n").find((l) => l.startsWith("PART "));
        console.log(text.replace(part, "").trim());
        all.push(...JSON.parse(part.slice(5)));
        done();
      });
    })));
    summary(all, console.log);
  }
} finally {
  await server.close();
}
process.exit(0);
