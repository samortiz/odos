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

/** Opens the storage and reads the game in progress. Call it before the game is made. */
export async function openStorage(): Promise<void> {
  try {
    await connect();
    const store = db!.transaction(STORE).objectStore(STORE);
    await Promise.all(Object.values(AUTOSAVE).map(async (key) => {
      const text: string | undefined = await done(store.get(key));
      if (text !== undefined) opened.set(key, text);
    }));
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
