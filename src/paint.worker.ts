// The paint worker: paints ground chunks off the main thread and bakes props into them (see
// terrain.ts, paint.ts and bake.ts).
//
// Messages in:  { type: "palette", add }  additions to the world palette (materials and water
//                                          features of maps placed since; the shared paint
//                                          with the first); sent before a setup that uses them
//               { type: "setup", gen, setup }  once per map shown: where it is
//               { type: "sprites", add, drop }  sprite rectangles to keep (by id), and ids to
//                                                let go; sent before the chunks that use them
//               { type: "chunk", gen, key, left, top, size, win, bake }  one chunk to paint
// Message out:  { gen, key, pixels, spots }, with the buffers transferred, not copied (key is
//               the job's number, echoed).
// A chunk from an older map (gen) than the last setup is skipped.

import { type BakeList, type Sprite, bake } from "./bake";
import { type FieldWindow, type PaintBank, type PaintSetup, type PaintSwatch, Painter, type Palette, paintChunk } from "./paint";

/** What a palette message adds: the shared paint (with the first message, or when it changed),
 *  then materials and banks by world number. */
export interface PaletteAdd {
  base?: Omit<Palette, "materials" | "banks">;
  materials: [number, PaintSwatch | null][];
  banks: [number, PaintBank][];
}

let painter: Painter | null = null;
const palette: Palette = {
  materials: [], banks: [], wetSand: null, sandIndex: -1, voidIndex: -1, borders: [],
  water: { shallow: [], open: [], deep: [], foam: [], murky: [] },
};
let current = -1;
const sprites = new Map<number, Sprite>();

type Message =
  | { type: "palette"; add: PaletteAdd }
  | { type: "setup"; gen: number; setup: PaintSetup }
  | { type: "sprites"; add: [number, Sprite][]; drop: number[] }
  | { type: "chunk"; gen: number; key: number; left: number; top: number; size: number; win: FieldWindow; bake: BakeList };

self.onmessage = (e: MessageEvent<Message>) => {
  const m = e.data;
  if (m.type === "palette") {
    if (m.add.base) Object.assign(palette, m.add.base);
    for (const [i, sw] of m.add.materials) palette.materials[i] = sw;
    for (const [i, b] of m.add.banks) palette.banks[i] = b;
    return;
  }
  if (m.type === "setup") {
    painter = new Painter(m.setup, palette);
    current = m.gen;
    return;
  }
  if (m.type === "sprites") {
    for (const id of m.drop) sprites.delete(id);
    for (const [id, s] of m.add) sprites.set(id, s);
    return;
  }
  if (!painter || m.gen !== current) {
    (self as unknown as Worker).postMessage({ gen: m.gen, key: m.key, pixels: null, spots: null });
    return;
  }
  const { pixels, spots } = paintChunk(painter, m.win, m.left, m.top, m.size);
  bake(pixels, m.size, m.bake, sprites);
  (self as unknown as Worker).postMessage({ gen: m.gen, key: m.key, pixels, spots }, [pixels.buffer, spots.buffer]);
};
