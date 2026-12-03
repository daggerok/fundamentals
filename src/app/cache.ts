/// <reference lib="esnext" />
// The last company in IndexedDB of the page's origin, so the page shows it at once on the next visit: one company's
// facts are 0.8 to 4 MB, too big for the localStorage that every app of daggerok.github.io shares (UI review U28). The
// database carries the app's name. Any failure means "no cache" (happy-dom in tests has no IndexedDB; a private window)
// copied from accounts src/viewer/app/cache.ts, pattern namespaced browser storage; the backend setter is fundamentals'
// own, for the render tests
export const DB = 'fundamentals';
const STORE = 'kv';
/** the key of the last company { company, facts } as a JSON text */
export const LAST = 'last';

export type CacheBackend = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string | null): Promise<void>;
};

// One connection for every read and write (each call opened a new one and never closed it), opened on first use and
// forgotten when it fails or closes: the browser closing it, or another tab asking for a newer version (we close ours
// then, so that tab is not blocked); the next call opens it again
let shared: Promise<IDBDatabase> | null = null;
const forget = (p: Promise<IDBDatabase>): void => {
  if (shared === p) shared = null;
};

function open(): Promise<IDBDatabase> {
  if (shared) return shared;
  const p: Promise<IDBDatabase> = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => forget(p);
      db.onversionchange = () => {
        db.close();
        forget(p);
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
  shared = p;
  p.catch(() => forget(p));
  return p;
}

const indexedDb: CacheBackend = {
  async get(key) {
    const p = open();
    try {
      const db = await p;
      return await new Promise((resolve) => {
        const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
        r.onsuccess = () => resolve(typeof r.result === 'string' ? r.result : null);
        r.onerror = () => resolve(null);
      });
    } catch {
      forget(p);
      return null;
    }
  },
  async set(key, value) {
    const p = open();
    try {
      const db = await p;
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE, 'readwrite');
        if (value === null) tx.objectStore(STORE).delete(key);
        else tx.objectStore(STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      forget(p); // no cache
    }
  },
};

/** closes the page's connection, so deleting the database (Full reset) is not blocked by it; the next call opens it again */
export async function closeCache(): Promise<void> {
  const p = shared;
  shared = null;
  try {
    (await p)?.close();
  } catch {
    // it never opened
  }
}

let backend: CacheBackend = indexedDb;
/** tests: an in-memory store instead of IndexedDB (happy-dom has none); no argument puts IndexedDB back */
export function setCacheBackend(next?: CacheBackend): void {
  backend = next ?? indexedDb;
}
/** a store in memory, the shape of the IndexedDB one */
export function memoryCache(): CacheBackend & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return {
    m,
    get: async (key) => m.get(key) ?? null,
    set: async (key, value) => {
      if (value === null) m.delete(key);
      else m.set(key, value);
    },
  };
}

export const cacheGet = (key: string): Promise<string | null> => backend.get(key).catch(() => null);
export const cacheSet = (key: string, value: string | null): Promise<void> => backend.set(key, value).catch(() => undefined);
