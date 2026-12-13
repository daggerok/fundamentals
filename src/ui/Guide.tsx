/// <reference lib="esnext" />
// The Guide (owner 2026-12-04: "similarly to Stocks or investments we must add a guide for fundamentals", "we will be
// doing the same everywhere"; pattern in-app-guide, seeded from the Stocks Guide): how the page works, then the reference
// of every metric with what it is, its formula and how it is judged, both found by one search field. The full screen
// window of ui/Zoom.tsx, the same as a chart's ⤢ (owner 2026-12-09: "make the same full screen Guide with the ⓘ jump and
// bilingual search in fundamentals"): ✕, a press on the dim page and Esc close it, Tab stays inside, the focus goes back to
// the 📖 that opened it. The topics and the reference flow in as many columns as the width holds, an entry never split. The
// metric reference is read from the same definitions the charts draw (app/statements.ts, ui/words.ts,
// app/verdict-rules.ts), so it never tells another story. The search finds by the English and the Russian words in either
// language; a jump from a metric's name (ui/ColumnHelp.tsx) types its name and scrolls to its entry, marked for a moment
import * as React from 'react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { guideState, markTarget, matches, queryWords, setGuideQuery } from '../app/guide';
import { lang, t, withLang, type Lang } from '../app/i18n';
import { INDUSTRY_ROWS_DEFS, sectionsFor, type MetricDef } from '../app/statements';
import { RULES } from '../app/verdict-rules';
import { BRAND } from './brand';
import { guideTopics, ruleText } from './guide-words';
import { useStore } from './useStore';
import { metricHint, metricName, sectionTitle } from './words';
import { Zoom } from './Zoom';

const MUTED = 'text-slate-500 dark:text-slate-400';
// as many columns as fit, each at least ~26rem; an entry or a topic stays whole in one column
const FLOW = 'columns-1 gap-x-10 md:columns-[26rem]';
const MARK_MS = 2400;

type Entry = { key: string; name: string; about?: string; rule: string };
type Group = { id: string; title: string; entries: Entry[] };

/** the reference: company sections, with repeated rows listed once, then rows only banks, insurers and REITs have */
export function groups(): Group[] {
  const entry = (m: MetricDef): Entry => ({ key: m.key, name: metricName(m.key) ?? m.label, about: metricHint(m.key, 'Y'), rule: ruleText(RULES[m.key], m.unit) });
  const seen = new Set<string>();
  const sections = sectionsFor(null).map((section) => ({
    id: section.titleKey,
    title: sectionTitle(section.titleKey) ?? section.title,
    entries: [...section.metrics, ...(section.computed || [])].filter((m) => !seen.has(m.key) && !!seen.add(m.key)).map(entry),
  }));
  return [
    ...sections,
    { id: 'industry', title: t('Banks, insurers and REITs'), entries: INDUSTRY_ROWS_DEFS.map(entry) },
  ];
}

/** every text of an entry the search looks in: its own */
const entryTexts = (g: Group, e: Entry): string[] => [e.key, e.name, e.about ?? '', e.rule, g.title];

/** the reference and the topics in the page's language, each with its words in both languages for the search */
function index(shown: Lang) {
  const other: Lang = shown === 'ru' ? 'en' : 'ru';
  const here = groups();
  const there = withLang(other, groups);
  const topics = guideTopics();
  const topicsThere = withLang(other, guideTopics);
  return {
    topics: topics.map((g) => {
      const o = topicsThere.find((x) => x.id === g.id);
      return { ...g, words: [g.title, ...g.body, ...(o ? [o.title, ...o.body] : [])] };
    }),
    groups: here.map((g, gi) => ({
      ...g,
      entries: g.entries.map((e, ei) => {
        const og = there[gi];
        const oe = og?.entries[ei];
        return { ...e, words: entryTexts(g, e).concat(og && oe ? entryTexts(og, oe) : []) };
      }),
    })),
  };
}

// memoised: App draws again on every load step, the Guide only when it opens, closes or the language changes
export const Guide = memo(function Guide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const language = useStore(lang);
  const { query, target, jump } = useStore(guideState);
  const all = useMemo(() => index(language), [language]);
  const words = queryWords(query);
  const topics = all.topics.filter((g) => matches(words, g.words));
  const found = all.groups.map((g) => ({ ...g, entries: g.entries.filter((e) => matches(words, e.words)) })).filter((g) => g.entries.length);
  const shownKeys = found.flatMap((g) => g.entries.map((e) => e.key));
  // a jump: scroll its entry into view and mark it for a moment (no smooth scroll when the system asks for less motion).
  // The target is used once: a search typed later and cleared again does not jump back to it
  const [marked, setMarked] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const unmark = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toMark = open ? markTarget(shownKeys, target) : null;
  useEffect(() => {
    if (!toMark) return undefined;
    let frame = 0;
    let tries = 0;
    // the window draws its body a moment after it opens: look again on the next frames until the entry is there
    const go = () => {
      const el = body.current?.querySelector<HTMLElement>(`[data-guide-metric="${toMark}"]`);
      if (!el && ++tries < 20) { frame = requestAnimationFrame(go); return; }
      const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el?.scrollIntoView?.({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
      setMarked(toMark);
      clearTimeout(unmark.current);
      unmark.current = setTimeout(() => setMarked(null), MARK_MS);
      guideState.set((st) => (st.target === toMark ? { ...st, target: '' } : st));
    };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [toMark, jump]);
  useEffect(() => () => clearTimeout(unmark.current), []);
  const search = (
    <input type="search" value={query} onChange={(e) => setGuideQuery(e.target.value)} placeholder={t('Search topics and metrics…')} aria-label={t('Search topics and metrics')}
      autoComplete="off" spellCheck={false} data-guide-search
      className={`w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm sm:w-72 outline-none dark:border-slate-700 dark:bg-slate-800 ${BRAND.focusBorder}`} />
  );
  return (
    <Zoom open={open} title={t('Guide')} onClose={onClose} tools={search} sticky>
      <div ref={body} className="flex flex-col gap-8 text-sm leading-6" data-guide>
        {topics.length > 0 && (
          <section className="flex flex-col gap-4" aria-labelledby="guide-how">
            <h3 id="guide-how" className="text-base font-semibold">{t('How it works')}</h3>
            <div className={FLOW}>
              {topics.map((g) => (
                <article key={g.id} className="mb-5 flex break-inside-avoid flex-col gap-1.5" data-guide-topic={g.id}>
                  <h4 className="font-semibold">{g.title}</h4>
                  {g.body.map((p, i) => <p key={i} className="text-slate-700 dark:text-slate-300">{p}</p>)}
                </article>
              ))}
            </div>
          </section>
        )}
        {found.length > 0 && (
          <section className="flex flex-col gap-4" aria-labelledby="guide-metrics">
            <div className="flex flex-col gap-1">
              <h3 id="guide-metrics" className="text-base font-semibold">{t('Metric reference')}</h3>
              <p className={`text-xs ${MUTED}`}>{t('The bounds are those of an industrial company; banks, insurers, REITs and low-margin industries have some of their own')}</p>
            </div>
            <div className={FLOW}>
              {found.map((g) => (
                <div key={g.id} className="mb-5" data-guide-group={g.id}>
                  <h4 className="break-after-avoid px-2 pb-1 font-semibold">{g.title} <span className={`text-xs font-normal ${MUTED}`}>{g.entries.length}</span></h4>
                  <dl>
                    {g.entries.map((e) => (
                      <div key={e.key} className={`flex break-inside-avoid flex-col gap-0.5 rounded-md border-t border-slate-200 px-2 py-2 transition-colors duration-700 motion-reduce:transition-none dark:border-slate-800 ${marked === e.key ? 'bg-slate-100 dark:bg-slate-800' : ''}`}
                        data-guide-metric={e.key} data-guide-marked={marked === e.key ? '' : undefined}>
                        <dt className="font-medium">{e.name}</dt>
                        {e.about && <dd className="text-slate-700 dark:text-slate-300">{e.about}</dd>}
                        {e.rule && <dd className={`text-xs ${MUTED}`}>{e.rule}</dd>}
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </section>
        )}
        {!topics.length && !found.length && <p className={MUTED} data-guide-empty>{t('Nothing found')}</p>}
      </div>
    </Zoom>
  );
});
