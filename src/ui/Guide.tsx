/// <reference lib="esnext" />
// The Guide (owner 2026-12-04: "similarly to Stocks or investments we must add a guide for fundamentals", "we will be
// doing the same everywhere"; pattern in-app-guide, seeded from the Stocks Guide): how the page works, then the reference
// of every metric with its formula and how it is judged, both found by one search field. A modal window of ui/Zoom.tsx
// (✕, a press on the dim page and Esc close it, Tab stays inside, the focus goes back to the 📖 that opened it). The
// metric reference is read from the same definitions the charts draw (app/statements.ts, ui/words.ts,
// app/verdict-rules.ts), so it never tells another story
import * as React from 'react';
import { useState } from 'react';
import { matches, queryWords } from '../app/guide';
import { t } from '../app/i18n';
import { INDUSTRY_ROWS_DEFS, SEC, type MetricDef } from '../app/statements';
import { RULES } from '../app/verdict-rules';
import { BRAND } from './brand';
import { guideTopics, ruleText } from './guide-words';
import { metricName, metricTip, sectionTitle } from './words';
import { Zoom } from './Zoom';

const MUTED = 'text-slate-500 dark:text-slate-400';

type Entry = { key: string; name: string; formula?: string; rule: string };
type Group = { id: string; title: string; entries: Entry[] };

/** the reference: the four sections of an industrial company, then the rows only banks, insurers and REITs have */
function groups(): Group[] {
  const entry = (m: MetricDef): Entry => ({ key: m.key, name: metricName(m.key) ?? m.label, formula: metricTip(m.key, 'Y'), rule: ruleText(RULES[m.key], m.unit) });
  return [
    ...SEC.map((s) => ({ id: s.titleKey, title: sectionTitle(s.titleKey) ?? s.title, entries: [...s.metrics, ...(s.computed || [])].map(entry) })),
    { id: 'industry', title: t('Banks, insurers and REITs'), entries: INDUSTRY_ROWS_DEFS.map(entry) },
  ];
}

export function Guide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const words = queryWords(query);
  const topics = guideTopics().filter((g) => matches(words, [g.title, ...g.body]));
  const found = groups().map((g) => ({ ...g, entries: g.entries.filter((e) => matches(words, [e.key, e.name, e.formula, e.rule, g.title])) })).filter((g) => g.entries.length);
  const search = (
    <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Search topics and metrics…')} aria-label={t('Search topics and metrics')}
      autoComplete="off" spellCheck={false} data-guide-search
      className={`w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm sm:w-72 outline-none dark:border-slate-700 dark:bg-slate-800 ${BRAND.focusBorder}`} />
  );
  return (
    <Zoom open={open} title={t('Guide')} onClose={onClose} tools={search} size="text">
      <div className="flex flex-col gap-6 text-sm leading-6" data-guide>
        {topics.length > 0 && (
          <section className="flex flex-col gap-4" aria-labelledby="guide-how">
            <h3 id="guide-how" className="text-base font-semibold">{t('How it works')}</h3>
            {topics.map((g) => (
              <article key={g.id} className="flex flex-col gap-1.5" data-guide-topic={g.id}>
                <h4 className="font-semibold">{g.title}</h4>
                {g.body.map((p, i) => <p key={i} className="text-slate-700 dark:text-slate-300">{p}</p>)}
              </article>
            ))}
          </section>
        )}
        {found.length > 0 && (
          <section className="flex flex-col gap-4" aria-labelledby="guide-metrics">
            <div className="flex flex-col gap-1">
              <h3 id="guide-metrics" className="text-base font-semibold">{t('Metric reference')}</h3>
              <p className={`text-xs ${MUTED}`}>{t('The bounds are those of an industrial company; banks, insurers, REITs and low-margin industries have some of their own')}</p>
            </div>
            {found.map((g) => (
              <div key={g.id} className="flex flex-col gap-2" data-guide-group={g.id}>
                <h4 className="font-semibold">{g.title} <span className={`text-xs font-normal ${MUTED}`}>{g.entries.length}</span></h4>
                <dl className="flex flex-col divide-y divide-slate-200 dark:divide-slate-800">
                  {g.entries.map((e) => (
                    <div key={e.key} className="flex flex-col gap-0.5 py-2" data-guide-metric={e.key}>
                      <dt className="font-medium">{e.name}</dt>
                      {e.formula && <dd className="text-slate-700 dark:text-slate-300">{e.formula}</dd>}
                      {e.rule && <dd className={`text-xs ${MUTED}`}>{e.rule}</dd>}
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </section>
        )}
        {!topics.length && !found.length && <p className={MUTED} data-guide-empty>{t('Nothing found')}</p>}
      </div>
    </Zoom>
  );
}
