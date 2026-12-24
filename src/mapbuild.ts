// Building maps off the main thread: each compiled map's JSON is parsed and its fields built
// (mapdata.ts buildFields, 0.14-0.55 s for an outdoor map) by a small pool of workers
// (fields.worker.ts), the arrays transferred back, not copied.
//
// A map wanted now (the one being loaded) goes to the front of the queue; maps built ahead
// (prefetching a map's neighbours and doors) wait behind it, and never take the last idle
// worker, so a map wanted now (after a teleport) need not wait for one built ahead. Built maps are held, up to a
// memory budget, until they are taken: the fields are read-only, but the map data is the
// game's to use as it likes, so a map is handed out once and built again for another visit.

import type { CompiledMap, Fields } from "./mapdata";

export interface BuiltMap {
  data: CompiledMap;
  fields: Fields;
}

/** Memory for maps built ahead and not yet taken (an outdoor map's fields are about 12 MB). */
const BUDGET = 96 * 1024 * 1024;
/** A guess at an interior's fields until it is built (they are a few hundred KB). */
const SMALL_GUESS = 1024 * 1024;

interface Job {
  id: string;
  text: Promise<string>;
  urgent: boolean;
  /** Let go before it was built: not sent to a worker. */
  dropped: boolean;
  /** Sent to a worker. */
  sent: boolean;
  resolve: (b: BuiltMap) => void;
  reject: (err: Error) => void;
}

interface Held {
  built: Promise<BuiltMap>;
  bytes: number;
  job: Job | null;
}

type Reply = { id: string; data: CompiledMap; fields: Fields; error?: undefined } | { id: string; error: string };

export class MapBuilder {
  private readonly workers: Worker[] = [];
  private readonly idle: Worker[] = [];
  private readonly queue: Job[] = [];
  private readonly running = new Map<Worker, Job>();
  private readonly held = new Map<string, Held>();

  /**
   * @param fetchText a map's JSON text by id (fetched once and kept by the caller)
   * @param guessBytes the fields' size for an outdoor map, before it is built (null: unknown)
   */
  constructor(
    private readonly fetchText: (id: string) => Promise<string>,
    private readonly guessBytes: (id: string) => number | null,
  ) {
    const count = Math.max(2, Math.min(3, (navigator.hardwareConcurrency || 4) - 2));
    for (let i = 0; i < count; i++) {
      const w = new Worker(new URL("./fields.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<Reply>) => this.done(w, e.data);
      w.onerror = (e) => this.done(w, { id: this.running.get(w)?.id ?? "", error: e.message });
      this.workers.push(w);
      this.idle.push(w);
    }
  }

  /** Starts building a map ahead of need, unless it is built or on its way already. */
  ahead(id: string): Promise<BuiltMap> {
    const have = this.held.get(id);
    if (have) {
      // Most recently wanted: last to be let go.
      this.held.delete(id);
      this.held.set(id, have);
      return have.built;
    }
    return this.start(id, false).built;
  }

  /** A map built for loading now: it jumps the queue if it is still waiting, and is handed
   *  over (no longer held). */
  take(id: string): Promise<BuiltMap> {
    const have = this.held.get(id) ?? this.start(id, true);
    this.held.delete(id);
    if (have.job && !have.job.urgent) {
      have.job.urgent = true;
      const at = this.queue.indexOf(have.job);
      if (at > 0) {
        this.queue.splice(at, 1);
        this.queue.unshift(have.job);
      }
    }
    return have.built;
  }

  /** Lets go of a map built ahead that is not as it was. */
  forget(id: string): void {
    this.held.delete(id);
  }

  private start(id: string, urgent: boolean): Held {
    let job!: Job;
    const built = new Promise<BuiltMap>((resolve, reject) => {
      job = { id, text: this.fetchText(id), urgent, dropped: false, sent: false, resolve, reject };
    });
    const held: Held = { built, bytes: this.guessBytes(id) ?? SMALL_GUESS, job };
    // A failed build is forgotten, so it is tried again next time.
    built.then(
      (b) => {
        held.job = null;
        held.bytes = fieldBytes(b.fields);
        this.trim();
      },
      () => {
        held.job = null;
        if (this.held.get(id) === held) this.held.delete(id);
      },
    );
    // Its text is fetched first; only then does it queue for a worker.
    job.text.then(
      () => {
        if (job.dropped) return;
        if (urgent || job.urgent) this.queue.unshift(job);
        else this.queue.push(job);
        this.pump();
      },
      (err) => job.reject(err instanceof Error ? err : new Error(String(err))),
    );
    if (!urgent) {
      this.held.set(id, held);
      this.trim();
    }
    return held;
  }

  /** Lets go of the maps wanted longest ago while over budget. A build still waiting in the
   *  queue is dropped from it. */
  private trim(): void {
    let total = 0;
    for (const h of this.held.values()) total += h.bytes;
    for (const [id, h] of this.held) {
      if (total <= BUDGET) break;
      this.held.delete(id);
      total -= h.bytes;
      const job = h.job;
      if (!job || job.sent) continue; // being built: let it finish
      job.dropped = true;
      const at = this.queue.indexOf(job);
      if (at >= 0) this.queue.splice(at, 1);
      job.reject(new DroppedBuild(id));
    }
  }

  private pump(): void {
    while (this.idle.length && this.queue.length) {
      if (!this.queue[0].urgent && this.idle.length < 2) break; // the last one is kept for urgent work
      const w = this.idle.pop()!;
      const job = this.queue.shift()!;
      job.sent = true;
      this.running.set(w, job);
      void job.text.then((text) => w.postMessage({ id: job.id, text }));
    }
  }

  private done(w: Worker, reply: Reply): void {
    const job = this.running.get(w);
    this.running.delete(w);
    this.idle.push(w);
    if (job) {
      if (reply.error !== undefined) job.reject(new Error(`map ${job.id}: ${reply.error}`));
      else job.resolve({ data: reply.data, fields: reply.fields });
    }
    this.pump();
  }
}

/** A map built ahead and let go before it was built (over budget): not a failure. */
export class DroppedBuild extends Error {
  constructor(id: string) {
    super(`build of ${id} dropped`);
  }
}

function fieldBytes(f: Fields): number {
  let bytes = 0;
  for (const v of Object.values(f)) if (ArrayBuffer.isView(v)) bytes += v.byteLength;
  return bytes;
}
