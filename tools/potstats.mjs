#!/usr/bin/env node
// npm run potstats: how often a pot makes something (tools/potstats.ts), through Vite so it runs
// the game's own code. `--samples N` for the size of the three- and four-thing samples.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const at = process.argv.indexOf("--samples");
const samples = at > 0 ? Number(process.argv[at + 1]) : 20000;

const server = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const { potStats } = await server.ssrLoadModule("/tools/potstats.ts");
  const { lines, warnings } = potStats(samples);
  for (const l of lines) console.log(l);
  for (const w of warnings) console.log(`WARNING ${w}`);
} finally {
  await server.close();
}
