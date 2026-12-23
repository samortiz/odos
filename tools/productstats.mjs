#!/usr/bin/env node
// npm run productstats: every product that can be bought or sold, by group, with its description, stats or
// effects, where it is found, and every shop that sells or buys it at the base price (tools/productstats.ts),
// through Vite so it runs the game's own code. `--only <text>` for groups, ids or names containing it
// ("potions", "weapons: sword", "wolf"), `--traded` to leave out items no one trades, `--brief` to leave out descriptions,
// `--top N` for how many products each arbitrage list shows (default 15), `--opinion N` and `--trading N` to price
// for a player every shopkeeper thinks so well of, with so much Trading (default 0 and 0).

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
const only = arg("--only");
const traded = args.includes("--traded");
const brief = args.includes("--brief");
const top = Number(arg("--top")) || undefined;
const num = (flag) => { const v = arg(flag); return v === undefined ? undefined : Number(v) || 0; };
const opinion = num("--opinion");
const trading = num("--trading");

// The maps (outdoors, and caves and rooms: minerals, foes and chests) and the landscape sheets, for where plants, trees, creatures and waters are.
const readDir = (dir, keep) => readdirSync(resolve(ROOT, dir)).filter((f) => f.endsWith(".json") && keep(f))
  .map((f) => JSON.parse(readFileSync(resolve(ROOT, dir, f), "utf8")));
const files = {
  maps: readDir("public/assets/maps", (f) => f !== "world.json"),
  landscape: readDir("public/assets/landscape", () => true),
};

const server = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const { productStats } = await server.ssrLoadModule("/tools/productstats.ts");
  for (const l of productStats(files, { only, traded, brief, top, opinion, trading })) console.log(l);
} finally {
  await server.close();
}
