/// <reference lib="esnext" />
// The entry of the page (the accounts shape, UI review U34): the stored keys moved first, the focus ring and scrollbar
// helpers started, the App drawn (ui/App.tsx), or only the company in embed mode (app/embed.ts, ui/EmbedApp.tsx)
// first: it moves what was stored under the earlier sec-* names, before the modules below read their settings
import './app/migrate-boot';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { readEmbed } from './app/embed';
import { trackKeys } from './app/focus';
import { showLang } from './app/i18n';
import { App } from './ui/App';
import { EmbedApp } from './ui/EmbedApp';
import { revealScrollbars } from './ui/scrollbars';

const root = document.getElementById('root');
// ?embed=1: the theme was set by the boot script of index.html, the language of the page around it is this page's only
const embed = readEmbed(window.location.search);
if (embed?.lang) showLang(embed.lang);
// the focus ring only while the keys walk the page (app/focus.ts) and the scrollbars only while a box scrolls
// (ui/scrollbars.ts)
if (root) {
  trackKeys(document);
  revealScrollbars(document);
  createRoot(root).render(
    <React.StrictMode>
      {embed ? <EmbedApp embed={embed} /> : <App />}
    </React.StrictMode>,
  );
}
