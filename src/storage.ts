// Where saves are kept: the browser's IndexedDB (database "odos", one store of JSON texts by
// key). The game in progress is read once, as the page opens (openStorage), so the game can be
// made without waiting; after that it is only written. Save slots are read when they are wanted.
// With no storage (blocked, or the tools under node) nothing is kept and play goes on.

/** The keys of the game in progress (its autosave). */
export const AUTOSAVE = {
  hero: "odos.hero",
  chests: "odos.chests",
  people: "odos.people",
  /** Prop states changed by the player, per map. */
  states: "odos.states",
  /** Where the player was last, so Continue carries on there. */
  where: "odos.where",
} as const;

/** Save slots in the menu. Each is two records, written together: its snapshot, and what the
 *  menu lists of it (game.ts, Snapshot and SlotNote), so listing the slots reads no whole save. */
export const SLOTS = 8;
export const slotKey = (slot: number) => `odos.save.${slot}`;
export const slotNoteKey = (slot: number) => `odos.save.${slot}.note`;

type AutosaveKey = (typeof AUTOSAVE)[keyof typeof AUTOSAVE];

const DB_NAME = "odos";
const STORE = "saves";

let db: IDBDatabase | null = null;
/** The autosave as it was when the page opened. */
const opened = new Map<string, string>();

const done = <T>(r: IDBRequest<T>) => new Promise<T>((ok, fail) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});

async function connect(): Promise<void> {
  const request = indexedDB.open(DB_NAME, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  const got = await done(request);
  // Another tab is deleting or upgrading the database: let it. This tab saves no more.
  got.onversionchange = () => {
    got.close();
    db = null;
  };
  // The browser shut it (its data was cleared, say): open it afresh.
  got.onclose = () => {
    db = null;
    connect().catch(console.error);
  };
  db = got;
}

/** Brings a saved record up to this version of the game (migrate.ts): what it becomes, or
 *  undefined to leave it as it is. */
export type Upgrade = (key: string, value: unknown) => unknown;

/** Opens the storage and reads the game in progress. Call it before the game is made. First
 *  every save (the autosave and each slot) is brought up to date by `upgrade` and written back,
 *  all in one go, so nothing reads or writes over a save from an older release. */
export async function openStorage(upgrade: Upgrade): Promise<void> {
  try {
    await connect();
    const autosaves = Object.values(AUTOSAVE).length;
    const keys = [...Object.values(AUTOSAVE), ...Array.from({ length: SLOTS }, (_, i) => [slotKey(i), slotNoteKey(i)]).flat()];
    const t = db!.transaction(STORE, "readwrite");
    const store = t.objectStore(STORE);
    const texts: (string | undefined)[] = await Promise.all(keys.map((key) => done(store.get(key))));
    keys.forEach((key, i) => {
      let text = texts[i];
      if (text === undefined) return;
      try {
        const now = upgrade(key, JSON.parse(text));
        if (now !== undefined) {
          text = JSON.stringify(now);
          store.put(text, key);
        }
      } catch (err) {
        console.error(`Could not bring ${key} up to date:`, err);  // left as it was
      }
      if (i < autosaves) opened.set(key, text);
    });
    await new Promise<void>((ok, fail) => {
      t.oncomplete = () => ok();
      t.onabort = () => fail(t.error);
      t.commit();
    });
  } catch (err) {
    console.error("Saves are unavailable:", err);
  }
}

/** A part of the game in progress as it was when the page opened, or null. */
export function autosaved<T>(key: AutosaveKey): T | null {
  try {
    return JSON.parse(opened.get(key) ?? "null");
  } catch {
    return null;
  }
}

/** Reads records as they are now, in order; null for one that is missing or unreadable. */
export async function readRecords<T>(keys: string[]): Promise<(T | null)[]> {
  try {
    if (!db) return keys.map(() => null);
    const store = db.transaction(STORE).objectStore(STORE);
    const texts: (string | undefined)[] = await Promise.all(keys.map((key) => done(store.get(key))));
    return texts.map((text) => {
      try {
        return JSON.parse(text ?? "null");
      } catch {
        return null;
      }
    });
  } catch (err) {
    console.error(err);
    return keys.map(() => null);
  }
}

/** Writes records, all of them or none, as they are at this moment: the caller may go on
 *  changing them. Writes land in the order they are made. Resolves (never rejects) to whether
 *  they were kept; an autosave needn't wait for it. */
export function writeRecords(records: Record<string, unknown>): Promise<boolean> {
  return new Promise((ok) => {
    if (!db) return ok(false);
    let t: IDBTransaction | undefined;
    try {
      t = db.transaction(STORE, "readwrite");
      t.oncomplete = () => ok(true);
      t.onabort = () => {
        console.error("Not saved:", t!.error);
        ok(false);
      };
      const store = t.objectStore(STORE);
      for (const [key, value] of Object.entries(records)) store.put(JSON.stringify(value), key);
      t.commit();  // at once, so a save made as the page closes still lands
    } catch (err) {
      console.error(err);
      t?.abort();  // what was put before the fault goes too
      ok(false);
    }
  });
}
