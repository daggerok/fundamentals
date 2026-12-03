/// <reference lib="esnext" />
// The first import of main.tsx: what the browser kept under the earlier sec-* names moves to the fundamentals ones
// before any other module reads its settings (app/migrate.ts)
// copied from accounts src/viewer/app/rename-boot.ts, pattern namespaced browser storage
import { migrateEarlierKeys } from './migrate';

try {
  migrateEarlierKeys(localStorage);
} catch {
  // private window: nothing was kept
}
