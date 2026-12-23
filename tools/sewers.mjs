#!/usr/bin/env node
// npm run sewers: tests the sewers' floors (src/sewers.ts), which are made as the game runs. Makes levels 1 to 50
// with 20 seeds each and some at 60, 100 and 200, walks each with the game's own map, and fails on a broken
// rule, naming the seed and level (tools/sewers.ts). Reports by level, warns where a band of ten is easier or
// poorer than the one above it, and draws plans to output/sewers/.
//   -- --level 12 --seed 345   one floor, its plan drawn large
//   -- --seeds 40              more seeds a level          -- --from 1000   other seeds
//   -- --brief                 the bands and warnings alone
import { fork } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { createServer } from "vite";

const HERE = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(HERE), "..");
const OUT = join(ROOT, "output/sewers");
const args = process.argv.slice(2);
const arg = (flag) => {
  const eq = args.find((a) => a.startsWith(`${flag}=`));
  if (eq) return eq.slice(flag.length + 1);
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const num = (flag, or) => (arg(flag) === undefined ? or : Number(arg(flag)));

const metas = () => Object.assign({}, ...readdirSync(join(ROOT, "public/assets/landscape")).filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(join(ROOT, "public/assets/landscape", f), "utf8")).assets ?? {}));

/** An RGB picture as a PNG. */
function png(rgb, w, h) {
  const rows = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(rows, y * (w * 3 + 1) + 1);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}

const load = async () => {
  const server = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: "custom", optimizeDeps: { noDiscovery: true } });
  return { server, tool: await server.ssrLoadModule("/tools/sewers.ts") };
};

if (process.send) {
  // A share of the floors: asked for one at a time.
  const { server, tool } = await load();
  const m = metas();
  process.on("message", async (job) => {
    if (!job) {
      await server.close();
      process.exit(0);
    }
    let r;
    try {
      r = tool.testFloor(job.seed, job.level, m, { draw: job.draw });
      if (r.plan) r.plan = Buffer.from(r.plan).toString("base64");
    } catch (err) {
      r = { ...job, errors: [`threw: ${err.stack}`] };
    }
    process.send(r);
  });
  process.send("ready");
} else await main();

async function main() {
  mkdirSync(OUT, { recursive: true });
  const [one, seed] = [num("--level"), num("--seed", 1)];
  if (one !== undefined) {
    const { server, tool } = await load();
    const r = tool.testFloor(seed, one, metas(), { draw: 8 });
    const file = join(OUT, `level_${one}_seed_${seed}.png`);
    writeFileSync(file, png(r.plan, r.size * 8, r.size * 8));
    delete r.plan;
    console.log(r);
    console.log(file);
    await server.close();
    process.exit(r.errors.length ? 1 : 0);
  }
  const from = num("--from", 1);
  const seeds = num("--seeds", 20);
  const jobs = [];
  for (let level = 1; level <= 50; level++) for (let s = 0; s < seeds; s++) jobs.push({ level, seed: from + s, draw: s < 6 ? 2 : 0 });
  for (const level of [60, 100, 200]) for (let s = 0; s < 5; s++) jobs.push({ level, seed: from + s, draw: 0 });
  // The big ones first, so the shares end together.
  const queue = [...jobs].sort((a, b) => a.level - b.level);
  const results = [];
  const t0 = Date.now();
  await Promise.all(Array.from({ length: Math.max(1, Math.min(8, availableParallelism() - 3)) }, () => new Promise((done, fail) => {
    const child = fork(HERE, [], { stdio: ["ignore", "inherit", "inherit", "ipc"] });
    child.on("message", (r) => {
      if (r !== "ready") results.push(r);
      child.send(queue.pop() ?? null);
    });
    child.on("exit", (code) => (code ? fail(new Error(`a share failed (${code})`)) : done()));
  })));
  results.sort((a, b) => a.level - b.level || a.seed - b.seed);
  const { server, tool } = await load();
  const runs = Array.from({ length: seeds }, (_, s) => tool.themeRuns(from + s, 200)).flat();
  await server.close();

  const bad = [...results.filter((r) => r.errors.length).flatMap((r) => r.errors.map((e) => `level ${r.level} seed ${r.seed}: ${e}`)), ...runs];
  const good = results.filter((r) => r.themes);
  const mean = (l, f) => l.reduce((n, r) => n + f(r), 0) / Math.max(1, l.length);
  const tally = (l, f) => Object.entries(l.reduce((o, r) => ((o[f(r)] = (o[f(r)] ?? 0) + 1), o), {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ");
  const cols = ["size", "to down", "to well", "foes", "hp", "dps", "xp", "chests", "worth", "supplies"];
  const line = (name, l) => [name.padEnd(9), ...[mean(l, (r) => r.size), mean(l, (r) => r.toDown), mean(l, (r) => r.toWell), mean(l, (r) => r.foes), mean(l, (r) => r.hp), mean(l, (r) => r.dps), mean(l, (r) => r.xp)]
    .map((v) => v.toFixed(0).padStart(8)), mean(l, (r) => r.chests).toFixed(1).padStart(8), mean(l, (r) => r.worth).toFixed(0).padStart(8), mean(l, (r) => r.supplies).toFixed(1).padStart(8)].join(" ");
  const heading = ["".padEnd(9), ...cols.map((c) => c.padStart(8))].join(" ");
  const levels = [...new Set(good.map((r) => r.level))];
  if (!args.includes("--brief")) {
    console.log(heading);
    for (const level of levels) {
      const l = good.filter((r) => r.level === level);
      console.log(`${line(`level ${level}`, l)}   ${tally(l, (r) => r.themes[0])}`);
    }
    console.log();
  }
  console.log(heading);
  const bands = [0, 1, 2, 3, 4].map((b) => good.filter((r) => r.level > b * 10 && r.level <= b * 10 + 10));
  bands.forEach((l, b) => console.log(`${line(`${b * 10 + 1}-${b * 10 + 10}`, l)}   ${tally(l, (r) => r.themes[0])}`));
  const all = good.filter((r) => r.level <= 50);
  console.log(`\nSpaces: ${tally(all, (r) => r.spaces)}. Passages: ${tally(all, (r) => r.passages)}. Mixes: ${all.filter((r) => r.themes.length > 1).length} of ${all.length}.`);
  const ms = good.map((r) => r.ms).sort((a, b) => a - b);
  console.log(`Tries: ${tally(good, (r) => r.tries)}; plain layouts: ${good.filter((r) => r.plain).length}. Time to make one: middling ${ms[ms.length >> 1].toFixed(0)} ms, slowest ${ms[ms.length - 1].toFixed(0)} ms.`);
  bands.forEach((l, b) => {
    if (!b) return;
    const up = bands[b - 1];
    for (const [what, f] of [["easier (HP)", (r) => r.hp], ["easier (damage)", (r) => r.dps], ["poorer (chests)", (r) => r.worth], ["poorer (XP)", (r) => r.xp]]) {
      if (mean(l, f) < mean(up, f)) console.log(`WARNING levels ${b * 10 + 1}-${b * 10 + 10} are ${what} than the band above: ${mean(l, f).toFixed(0)} against ${mean(up, f).toFixed(0)}`);
    }
  });

  // ---- pictures: one sheet of small plans, a row a level
  for (const f of readdirSync(OUT)) if (/^sheet_.*\.png$/.test(f)) rmSync(join(OUT, f));
  const drawn = good.filter((r) => r.plan);
  const CELL = 164;
  for (let b = 0; b < 5; b++) {
    const rows = Array.from({ length: 10 }, (_, i) => drawn.filter((r) => r.level === b * 10 + i + 1));
    const [w, h] = [6 * CELL, 10 * CELL];
    const sheet = new Uint8Array(w * h * 3).fill(40);
    rows.forEach((row, j) => row.forEach((r, i) => {
      const plan = Buffer.from(r.plan, "base64");
      const n = r.size * 2;
      // Half scale, so the biggest fits its cell: levels keep their sizes beside each other.
      for (let y = 0; y < r.size; y++) for (let x = 0; x < r.size; x++) {
        const from2 = (y * 2 * n + x * 2) * 3;
        sheet.set(plan.subarray(from2, from2 + 3), ((j * CELL + 2 + y) * w + i * CELL + 2 + x) * 3);
      }
    }));
    writeFileSync(join(OUT, `sheet_${b * 10 + 1}_${b * 10 + 10}.png`), png(sheet, w, h));
  }
  console.log(`\nPlans: output/sewers/sheet_*.png (a row a level). ${results.length} floors in ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
  for (const e of bad.slice(0, 40)) console.log(`ERROR ${e}`);
  if (bad.length) {
    console.log(`${bad.length} broken rules.`);
    process.exit(1);
  }
  console.log("Every floor keeps the rules.");
}
