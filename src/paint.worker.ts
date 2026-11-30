// The paint worker: paints ground chunks off the main thread (see terrain.ts and paint.ts).
//
// Messages in:  { type: "setup", gen, setup }  once per map: swatches, colours, banks
//               { type: "chunk", gen, key, left, top, size, win }  one chunk to paint
// Message out:  { gen, key, pixels, spots }, with the buffers transferred, not copied.
// A chunk from an older map (gen) than the last setup is skipped.

import { type FieldWindow, type PaintSetup, Painter, paintChunk } from "./paint";

let painter: Painter | null = null;
let current = -1;

type Message =
  | { type: "setup"; gen: number; setup: PaintSetup }
  | { type: "chunk"; gen: number; key: number; left: number; top: number; size: number; win: FieldWindow };

self.onmessage = (e: MessageEvent<Message>) => {
  const m = e.data;
  if (m.type === "setup") {
    painter = new Painter(m.setup);
    current = m.gen;
    return;
  }
  if (!painter || m.gen !== current) {
    (self as unknown as Worker).postMessage({ gen: m.gen, key: m.key, pixels: null, spots: null });
    return;
  }
  const { pixels, spots } = paintChunk(painter, m.win, m.left, m.top, m.size);
  (self as unknown as Worker).postMessage({ gen: m.gen, key: m.key, pixels, spots }, [pixels.buffer, spots.buffer]);
};
