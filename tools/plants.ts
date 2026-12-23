// maps/plants/<id>.txt: every plant, rock and tree the scatter rules grew on an outdoor map, pinned
// where it stands. A build (npm run maps) only reads them; they are written by --grow and --clear
// (tools/maps.mjs) and tuned by hand. An asset's heading, then a line for each: x y variant.
//
//   [prp_130] Cowslips
//   41.27 88.03 2

import type { Placed } from "../src/scatter";

export function readPlants(text: string, where: string, errors: string[]): Placed[] {
  const out: Placed[] = [];
  let asset = "";
  text.split("\n").forEach((raw, i) => {
    const line = raw.split("#")[0].trim();
    if (!line) return;
    const head = /^\[(\w+)\]/.exec(line);
    if (head) {
      asset = head[1];
      return;
    }
    const n = line.split(/\s+/).map(Number);
    if (!asset || n.length !== 3 || !n.every(Number.isFinite)) errors.push(`${where}, line ${i + 1}: wants "x y variant" under an [asset], not ${JSON.stringify(raw)}`);
    else out.push({ asset, x: n[0], y: n[1], variant: n[2] });
  });
  return out;
}

const round = (v: number) => Math.round(v * 100) / 100;

export function writePlants(id: string, plants: Placed[], nameOf: (asset: string) => string): string {
  const lines = [
    `# What grows on ${id}, pinned: builds leave it as it is (docs/maps.md, Pinned plants).`,
    "# Under each asset, one to a line: x y variant. Tune by hand, or npm run maps -- --grow.",
  ];
  let asset = "";
  for (const p of plants) {
    if (p.asset !== asset) lines.push("", `[${(asset = p.asset)}] ${nameOf(asset)}`);
    lines.push(`${round(p.x)} ${round(p.y)} ${p.variant}`);
  }
  return `${lines.join("\n")}\n`;
}
