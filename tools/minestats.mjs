#!/usr/bin/env node
// npm run minestats: what mining gives: finds and worth a strike by level and country, each kind of rock, how often
// each mineral turns up, and how the island's rocks are shared among the kinds over the nights, with warnings where
// a figure is off its aim (tools/minestats.ts), through Vite so it runs the game's own code. `--level 25` for one
// level, `--nights 60` for how many nights are counted, `--brief` for the table by level and the warnings alone.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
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

const dir = resolve(ROOT, "public/assets/maps");
const maps = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(resolve(dir, f), "utf8"))).filter((m) => m.propAssets);

const server = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const { mineStats } = await server.ssrLoadModule("/tools/minestats.ts");
  const level = arg("--level");
  for (const l of mineStats(maps, { levels: level ? [Number(level)] : undefined, nights: Number(arg("--nights") ?? 100), brief: args.includes("--brief") })) console.log(l);
} finally {
  await server.close();
}
