#!/usr/bin/env node
// npm run productstats: every product that can be bought or sold, by group, with its description, stats or
// effects, where it is found, and every shop that sells or buys it at the base price (tools/productstats.ts),
// through Vite so it runs the game's own code. `--only <text>` for groups, ids or names containing it
// ("potions", "weapons: sword", "wolf"), `--all` to list items no one trades too, `--brief` to leave out descriptions,
// `--top N` for how many products each arbitrage list shows (default 15), `--opinion N` and `--trading N` to price
// for a player every shopkeeper thinks so well of, with so much Trading (default 0 and 0).

import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const at = process.argv.indexOf("--only");
const only = at > 0 ? process.argv[at + 1] : undefined;
const all = process.argv.includes("--all");
const brief = process.argv.includes("--brief");
const t = process.argv.indexOf("--top");
const top = t > 0 ? Number(process.argv[t + 1]) || undefined : undefined;
const num = (flag) => { const i = process.argv.indexOf(flag); return i > 0 ? Number(process.argv[i + 1]) || 0 : undefined; };
const opinion = num("--opinion");
const trading = num("--trading");

// The outdoor maps (not interiors) and the landscape sheets, for where plants, trees, creatures and waters are.
const readDir = (dir, keep) => readdirSync(resolve(ROOT, dir)).filter((f) => f.endsWith(".json") && keep(f))
  .map((f) => JSON.parse(readFileSync(resolve(ROOT, dir, f), "utf8")));
const files = {
  maps: readDir("public/assets/maps", (f) => !f.startsWith("int_") && f !== "world.json"),
  landscape: readDir("public/assets/landscape", () => true),
};

const server = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const { productStats } = await server.ssrLoadModule("/tools/productstats.ts");
  for (const l of productStats(files, { only, all, brief, top, opinion, trading })) console.log(l);
} finally {
  await server.close();
}
