/// <reference lib="esnext" />
// Scores and valuation of the company in the Stocks app (owner decision 2026-12-03, app/stocks.ts), in the company header:
// a chip that opens its Stocks ticker page on the investments site in a new tab, and ⤢ that opens the Stocks app itself
// in a window over the page, grown out of ⤢ like a card's big view (ui/Zoom.tsx), with the same page a click away in a
// new tab. The frame loads only while the window is open, in this page's theme at that moment and its language. Nothing
// for a company Stocks does not have (an OTC name); while that is unknown, or the check fails, it shows
// copied from accounts src/viewer/ui/Fundamentals.tsx (FundamentalsLink, without the price charts), pattern copy-sibling-app-behavior
import * as React from 'react';
import { useRef, useState } from 'react';
import { lang, t } from '../app/i18n';
import { stocksFrame, stocksTicker, stocksUrl } from '../app/stocks';
import { Chip } from './Chip';
import { ExpandIcon } from './icons';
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
    <span className="inline-flex items-center gap-0.5" data-stocks={covered === null ? 'unknown' : 'covered'}>
      <Chip name="Stocks" value={t('scores, valuation')} href={page} title={`${tip} (${t('Open in a new tab')})`} data="stocks" />
      <button
        ref={from}
        type="button"
        className="grid place-items-center rounded-md p-1 text-slate-500 outline-none transition-colors hover:text-slate-900 keys-focus:text-[var(--brand)] dark:text-slate-400 dark:hover:text-white"
        title={t('Open Stocks in a window')}
        aria-label={t('Open Stocks in a window')}
        onClick={() => setOpen(true)}
        data-stocks-window
      >
        <ExpandIcon />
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
        <iframe src={frame} title={title} className="h-[78vh] w-full rounded-lg border-0 bg-white dark:bg-slate-950" data-stocks-frame />
      </Zoom>
    </span>
  );
}
