// Pictures, fetched and decoded in a few workers (decode.worker.ts). What they give is an
// ImageBitmap, decoded for good: an <img> is decoded when it is first drawn, in that frame, and
// again whenever the browser has let go of the pixels.
import type { FrameRect } from "./assets";
import type { AtlasParts, DecodeJob, DecodeReply } from "./decode.worker";

/** Workers at once: a decoded atlas takes a few hundred MB while it is taken apart. */
const WORKERS = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));

interface Waiting {
  job: DecodeJob;
  done: (reply: DecodeReply) => void;
}

const queue: Waiting[] = [];
const idle: Worker[] = [];
let made = 0;
let ids = 0;

function next(): void {
  while (queue.length) {
    let worker = idle.pop();
    if (!worker) {
      if (made >= WORKERS) return;
      made++;
      worker = new Worker(new URL("./decode.worker.ts", import.meta.url), { type: "module" });
    }
    const w = worker;
    const { job, done } = queue.shift()!;
    const id = ++ids;
    const finish = (reply: DecodeReply) => {
      idle.push(w);
      done(reply);
      next();
    };
    w.onmessage = (e: MessageEvent<DecodeReply>) => finish(e.data);
    w.onerror = (e) => finish({ id, error: e.message || "the picture worker failed" });
    w.postMessage({ id, job });
  }
}

function ask(job: DecodeJob): Promise<DecodeReply> {
  return new Promise((resolve, reject) => {
    queue.push({ job, done: (reply) => ("error" in reply ? reject(new Error(reply.error)) : resolve(reply)) });
    next();
  });
}

/** A worker's own address is not the page's: what it fetches is named in full. */
const full = (url: string) => new URL(url, location.href).href;

export async function loadPicture(url: string): Promise<ImageBitmap> {
  const reply = await ask({ kind: "picture", url: full(url) });
  return (reply as { images: ImageBitmap[] }).images[0];
}

/** A picture in other colours, once for each map of colours (pixels.ts, recolourPixels). */
export async function loadRecoloured(url: string, swaps: Map<number, number>[]): Promise<ImageBitmap[]> {
  const reply = await ask({ kind: "recolour", url: full(url), swaps: swaps.map((s) => [...s]) });
  return (reply as { images: ImageBitmap[] }).images;
}

export async function loadAtlas(url: string, sprites: FrameRect[], cuts: FrameRect[], shadows: FrameRect[]): Promise<AtlasParts> {
  const bare = (rs: FrameRect[]) => rs.map(({ x, y, w, h }) => ({ x, y, w, h }));
  const reply = await ask({ kind: "atlas", url: full(url), sprites: bare(sprites), cuts: bare(cuts), shadows: bare(shadows) });
  return (reply as { atlas: AtlasParts }).atlas;
}
