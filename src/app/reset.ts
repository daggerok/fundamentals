/// <reference lib="esnext" />
// Full reset: everything this app keeps in this browser goes, the proxy URLs and the cached company included: every
// localStorage and sessionStorage key that starts with the app's name, one by one, and its own IndexedDB database.
// Never clear(): daggerok.github.io is one origin for all the owner's apps (rules/shared-origin-storage.md). The address
// loses its company, period and view before the reload (app/url-state.ts)
// copied from accounts src/viewer/app/reset.ts, pattern namespaced browser storage (no Google lines here)
import { DB, closeCache } from './cache';
import { reloadClean } from './url-state';

export const PREFIX = 'fundamentals';

export function appKeys(storage: Pick<Storage, 'length' | 'key'>): string[] {
  const out: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(PREFIX)) out.push(k);
  }
  return out;
}

export async function fullReset(reload: () => void = reloadClean): Promise<void> {
  [globalThis.localStorage, globalThis.sessionStorage].forEach((s) => {
    try {
      if (s) appKeys(s).forEach((k) => s.removeItem(k));
    } catch {
      // blocked storage
    }
  });
  // our own open connection would block the delete until the page unloads
  await closeCache();
  await new Promise<void>((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(DB);
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
  reload();
}
