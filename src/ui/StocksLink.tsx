/// <reference lib="esnext" />
// Scores and valuation of the company in the Stocks app (owner decision 2026-12-03, app/stocks.ts), in the company header:
// one split chip (owner 2026-12-04: ⤢ there was "not zoomed" and in the wrong place): its left part opens the Stocks
// ticker page on the investments site in a new tab, its right part, a window icon behind a thin line, opens the Stocks
// app itself in a window over the page, grown out of that button like a card's big view (ui/Zoom.tsx), with the same page a click away in a
// new tab. The frame loads only while the window is open, in this page's theme at that moment and its language. Nothing
// for a company Stocks does not have (an OTC name); while that is unknown, or the check fails, it shows
// copied from accounts src/viewer/ui/Fundamentals.tsx (FundamentalsLink, without the price charts), pattern copy-sibling-app-behavior
import * as React from 'react';
import { useRef, useState } from 'react';
import { lang, t } from '../app/i18n';
import { stocksFrame, stocksTicker, stocksUrl } from '../app/stocks';
import { CHIP_BOX } from './Chip';
import { WindowIcon } from './icons';
import { useStocksCovered } from './useStocksCovered';
import { useStore } from './useStore';
import { Zoom } from './Zoom';

export function StocksLink({ ticker }: { ticker: string | undefined }) {
  const [open, setOpen] = useState(false);
  const from = useRef<HTMLButtonElement>(null);
  const language = useStore(lang);
  const covered = useStocksCovered(ticker);
  const page = stocksUrl(ticker);
  const dark = open && typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const frame = stocksFrame(ticker, dark, language);
  if (!page || !frame || covered === false) return null;
  const sym = decodeURIComponent(stocksTicker(ticker));
  const title = t('{ticker} in Stocks', { ticker: sym });
  const tip = t('Piotroski, Altman, ROIC, DCF and multiples of {ticker} in the Stocks app', { ticker: sym });
  return (
    <span className={`${CHIP_BOX} !items-stretch !gap-0 !p-0`} data-stocks={covered === null ? 'unknown' : 'covered'}>
      <a href={page} target="_blank" rel="noopener noreferrer" title={`${tip} (${t('Open in a new tab')})`} className="inline-flex items-baseline gap-1 rounded-l-md px-2 py-0.5 hover:underline" data-chip="stocks">
        <span className="text-slate-500 dark:text-slate-400">Stocks</span>
        <span className="font-semibold text-slate-800 dark:text-slate-100">{t('scores, valuation')}</span>
      </a>
      <button
        ref={from}
        type="button"
        className="hit [--hit-y:10px] grid w-7 place-items-center rounded-r-md border-l border-slate-200 text-slate-500 outline-none transition-colors hover:bg-slate-200 hover:text-slate-900 keys-focus:text-[var(--brand)] dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
        title={t('Open Stocks in a window over this page')}
        aria-label={t('Open Stocks in a window over this page')}
        onClick={() => setOpen(true)}
        data-stocks-window
      >
        <WindowIcon size="size-[15px]" />
      </button>
      <Zoom
        open={open}
        title={title}
        origin={from}
        onClose={() => setOpen(false)}
        tools={
          <a href={page} target="_blank" rel="noopener noreferrer" title={t('Open in a new tab')} className="whitespace-nowrap text-sm font-semibold underline-offset-4 hover:underline" data-stocks-tab>
            {sym} ↗
          </a>
        }
      >
        <iframe src={frame} title={title} className="min-h-0 w-full flex-1 rounded-lg border-0 bg-white dark:bg-slate-950" data-stocks-frame />
      </Zoom>
    </span>
  );
}
