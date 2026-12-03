/// <reference lib="esnext" />
// The entry of the page (the accounts shape, UI review U34): the stored keys moved first, the focus ring and scrollbar
// helpers started, the App drawn (ui/App.tsx)
// first: it moves what was stored under the earlier sec-* names, before the modules below read their settings
import './app/migrate-boot';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { trackKeys } from './app/focus';
import { App } from './ui/App';
import { revealScrollbars } from './ui/scrollbars';

const root = document.getElementById('root');
// the focus ring only while the keys walk the page (app/focus.ts) and the scrollbars only while a box scrolls
// (ui/scrollbars.ts)
if (root) {
  trackKeys(document);
  revealScrollbars(document);
  createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
