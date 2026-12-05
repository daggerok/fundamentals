/// <reference lib="esnext" />
// What the embed mode shows while the company loads (ui/EmbedApp.tsx): the company bar and two section cards as empty
// boxes in the theme's own colours (the bar of ui/bar.ts, the .card of index.css), so a dark page never flashes white
// (owner 2026-12-04: "see dark colors initially even if data is loading")
import * as React from 'react';
import { t } from '../app/i18n';
import { BAR } from './bar';

export function EmbedLoading() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6" role="status" aria-label={t('Loading')} aria-busy="true" data-embed-loading>
      <div className={`${BAR} animate-pulse`} />
      <div className="card h-72 animate-pulse" />
      <div className="card h-72 animate-pulse" />
    </div>
  );
}
