#!/usr/bin/env node
// npm run peoplestats: everyone on the island by town, with what they offer the player (tools/peoplestats.ts),
// through Vite so it runs the game's own code. `--town <id>` for one town ("country" for those between),
// `--bare` for only those with nothing for the player but talk and gifts.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const at = process.argv.indexOf("--town");
const town = at > 0 ? process.argv[at + 1] : undefined;
const bare = process.argv.includes("--bare");

const server = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const { peopleStats } = await server.ssrLoadModule("/tools/peoplestats.ts");
  for (const l of peopleStats(town, bare)) console.log(l);
} finally {
  await server.close();
}
