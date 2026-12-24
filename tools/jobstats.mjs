#!/usr/bin/env node
// npm run jobstats: what an hour's play at each trade brings, by skill level (tools/jobstats.ts), through Vite so it runs
// the game's own code. `--level 1` for one level (or `--level 1,25`), `--only mining` for some trades, `--brief` for the
// tables alone, `--tries N` for how many hours each figure is the mean of, `--opinion N` and `--trading N` for prices.

import { spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Options as `--flag value` or `--flag=value`.
const args = process.argv.slice(2);
const arg = (flag) => {
  const eq = args.find((a) => a.startsWith(`${flag}=`));
  if (eq) return eq.slice(flag.length + 1);
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const json = (path) => JSON.parse(readFileSync(join(ROOT, "public/assets", path), "utf8"));
const all = (dir) => readdirSync(join(ROOT, "public/assets", dir)).filter((f) => f.endsWith(".json")).map((f) => json(`${dir}/${f}`));

const levels = (arg("--level") ?? "1,10,50").split(",").map(Number);
if (!levels.every((l) => Number.isInteger(l) && l >= 1 && l <= 50)) {
  console.error("--level takes levels from 1 to 50: --level 1, or --level 1,25");
  process.exit(1);
}

// A process to each level, for they have nothing to do with one another; each but the first leaves the heading out.
const part = args.includes("--part");
if (levels.length > 1) {
  const rest = args.filter((a, i) => !a.startsWith("--level") && args[i - 1] !== "--level");
  const texts = await Promise.all(levels.map((level, i) => new Promise((done, fail) => {
    let text = "";
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...rest, "--level", String(level), ...(i ? ["--part"] : [])], { stdio: ["ignore", "pipe", "inherit"] });
    child.stdout.on("data", (d) => (text += d));
    child.on("error", fail);
    child.on("close", (code) => (code ? fail(new Error(`level ${level} failed`)) : done(text)));
  })));
  process.stdout.write(texts.join(""));
  process.exit(0);
}

const server = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: "custom" });
try {
  const { jobStats } = await server.ssrLoadModule("/tools/jobstats.ts");
  const sheet = readdirSync(join(ROOT, "public/assets/characters")).find((f) => /^chr_001_.*\.json$/.test(f) && !f.includes("__"));
  const input = {
    world: json("maps/world.json"), maps: all("maps").filter((m) => m.propAssets), work: all("maps/work"), explorer: json(`characters/${sheet}`),
    small: all("landscape").flatMap((l) => Object.values(l.assets ?? {})).filter((a) => a.decor).map((a) => a.name),
  };
  const { head, tables } = jobStats(input, {
    levels, only: arg("--only") ?? "", brief: args.includes("--brief"), tries: Number(arg("--tries") ?? 3), opinion: Number(arg("--opinion") ?? 0), trading: Number(arg("--trading") ?? 0),
  });
  for (const l of [...(part ? [] : head), ...tables.flat()]) console.log(l);
} finally {
  await server.close();
}
