#!/usr/bin/env node
// npm run cavestats: every cave by level: its band, foes, chests and what they are worth, the way through, and
// warnings where a level breaks its band or a deeper one is easier or poorer than the one above
// (tools/cavestats.ts), through Vite so it runs the game's own code. `--only <text>` for levels whose map id,
// name or band contains it ("mine", "late"), `--brief` for the table and warnings alone.

import { execFileSync } from "node:child_process";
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

const readDir = (dir, keep = () => true) => readdirSync(resolve(ROOT, dir)).filter((f) => f.endsWith(".json") && keep(f))
  .map((f) => JSON.parse(readFileSync(resolve(ROOT, dir, f), "utf8")));
const maps = readDir("public/assets/maps", (f) => f.startsWith("int_"));
const chests = readDir("public/assets/landscape").flatMap((j) => Object.entries(j.assets ?? {})).filter(([, a]) => a?.furniture === "chest").map(([id]) => id);
const tiers = JSON.parse(execFileSync("python3", ["-c",
  "import json, sys, tomllib; print(json.dumps(tomllib.load(open(sys.argv[1], 'rb'))['tiers']))", resolve(ROOT, "maps/creatures.toml")], { encoding: "utf8" }));

const server = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const { caveStats } = await server.ssrLoadModule("/tools/cavestats.ts");
  for (const l of caveStats({ maps, tiers, chests }, { only: arg("--only"), brief: args.includes("--brief") })) console.log(l);
} finally {
  await server.close();
}
