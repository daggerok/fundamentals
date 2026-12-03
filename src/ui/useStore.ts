/// <reference lib="esnext" />
// React reads a shared/store value and re-renders on its change
// copied from accounts src/viewer/ui/useStore.ts, pattern i18n-en-ru
import { useSyncExternalStore } from 'react';
import type { Store } from '../shared/store';

export const useStore = <T,>(s: Store<T>): T => useSyncExternalStore(s.subscribe, s.get, s.get);
