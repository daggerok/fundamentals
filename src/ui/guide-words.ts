/// <reference lib="esnext" />
// The words of the Guide (owner 2026-12-04: "similarly to Stocks or investments we must add a guide for fundamentals";
// pattern in-app-guide): the topics of "How it works" and the line of each metric that says how it is judged, read from
// the same rules the verdicts use (app/verdict-rules.ts), so the Guide never tells another story than the charts.
// Every text is a literal in t() (i18n.test.ts checks each has a Russian line)
import { t } from '../app/i18n';
import type { Rule } from '../app/verdict-rules';
import { percent, ratio } from './format';
import { verdictReason } from './verdict-words';

export type GuideTopic = { id: string; title: string; body: string[] };

/** the topics of "How it works", in the order a newcomer meets the page */
export function guideTopics(): GuideTopic[] {
  return [
    {
      id: 'start',
      title: t('Find a company'),
      body: [
        t('Type a ticker or a company name in the search field and pick it from the list, or press Enter. The page opens with its statements: income, cash flow, balance sheet, per share'),
        t('The address of the page keeps the company, the period and the view (?t=JPM&p=Q&v=T): save it or send it, it opens the same page. Back in the browser returns to the company before'),
      ],
    },
    {
      id: 'period',
      title: t('Period: Annual, Quarters, TTM'),
      body: [
        t('Annual draws each fiscal year (10-K). Quarters draws each quarter on its own (10-Q; for a foreign company its recent 6-K reports). TTM draws the sum of the last 4 quarters at each quarter, in the charts only'),
        t('An option the company has not got stays in view, switched off, and its tip says why; the page then draws Annual and keeps your choice for the next company'),
        t('⤢ on a chart opens it big: its own period switch there changes that chart alone, until the next change in the navbar'),
        t('A break in a line is a period the company did not report'),
      ],
    },
    {
      id: 'view',
      title: t('Charts or table'),
      body: [
        t('The switch next to the period draws the sections as charts or as tables. In a table hover a number for its source: the SEC concept, the period, the form and the filing on sec.gov; a click pins the tip, Esc closes it'),
        t('A section card has ⤢ (the section big) and ⬇: the section goes to the clipboard for Google Sheets and into a CSV file'),
      ],
    },
    {
      id: 'colours',
      title: t('Colours: good, so-so, weak'),
      body: [
        t('A chart line in the theme colour is good (✓), yellow is so-so (≈), red is weak (!), grey has no verdict (spending, balance lines). The mark next to the number says the same without colour; its tip says why and on which date'),
        t('One verdict per row, whatever period the chart draws, and always on the newest data: on the last 12 months to the newest quarter when the company files 10-Q reports, else on the last fiscal year. A small label next to the mark (TTM 2026 Q3, FY 2025) names that period when the chart draws another one, so a chart that ends on fiscal 2025 can carry a mark judged on newer quarters'),
        t('Hover the mark, focus it with Tab or tap it: the tooltip gives the reason with its numbers, the period and the thresholds of the rule. Weak needs two signals (now and a year before) unless a hard floor is crossed: a loss, interest covered under 1.5x'),
        t('Settings, chart colour: by verdict (the default) or by section'),
      ],
    },
    {
      id: 'stars',
      title: t('Stars and n/all'),
      body: [
        t('A strong chart is 1 point, a so-so one half, a weak one 0; a chart without a verdict is not counted. 18.5/26 (71%) are the points over the charts judged, and the percent'),
        t('The stars step by 20%: more than 80% five, more than 60% four, more than 40% three, more than 20% two, else one. The badge is green from 70%, red under 40%, yellow between'),
        t('The badge next to the company verdict counts every chart on the page; each section and each area of the Overview has its own'),
        t('Hover, focus or tap a section or an area badge: the tooltip lists every judged chart with its mark and reason, strong first, then so-so, then weak'),
      ],
    },
    {
      id: 'overview',
      title: t('Company verdict and Overview'),
      body: [
        t('The chip after the ticker is the company verdict over five areas: growth 25%, profitability 30%, cash flow 20%, balance sheet 20%, shareholders 5%. Each area is judged on its 2 or 3 lead charts'),
        t('A click on the chip or on the verdict button of the navbar opens the Overview: the areas on the left, the charts of the chosen one with their reasons; Show on the page closes it and rings that chart on the page'),
        t('One weak area keeps the company at so-so at best, two weak areas make it weak; fewer than 3 judged areas is no verdict'),
      ],
    },
    {
      id: 'compare',
      title: t('Compare'),
      body: [
        t('Compare in the company header draws up to 4 companies on the same charts, Annual or Quarters. Add a ticker in its field, remove a company with its ✕; ✕ at the end of the bar goes back to one company'),
      ],
    },
    {
      id: 'industries',
      title: t('Banks, insurers, REITs, utilities'),
      body: [
        t('A bank, an insurer and a REIT get their own rows (net interest income, loans and deposits; premiums and the loss ratio; FFO) in place of the industrial ones that mean nothing for them, and some rows have their own bounds. A utility keeps the industrial rows: its free cash flow is negative by design. The industry chip of the header names it'),
      ],
    },
    {
      id: 'data',
      title: t('Data: CACHE and LIVE'),
      body: [
        t('CACHE (the default) reads the published copy of the SEC data; the Data chip of the header names the newest SEC filing the numbers come from (form and filed date), its tip also says the source and when it was fetched, and As of at the right end is that fetch time. LIVE asks SEC itself through a local proxy (Settings, data source); the dots in the navbar show whether the proxies answer'),
      ],
    },
    {
      id: 'stocks',
      title: t('Stocks: scores and valuation'),
      body: [
        t('The Stocks chip opens the company in the Stocks app: Piotroski, Altman, ROIC, DCF and multiples; ⤢ beside it opens Stocks in a window over this page'),
      ],
    },
    {
      id: 'settings',
      title: t('Settings, language, theme'),
      body: [
        t('⚙️ holds the data source, the chart colours, the palette and the resets; the flag switches English and Russian, the last button the theme (light, dark, as the system). Every choice stays in this browser'),
        t('The theme button shows the theme in use. A click moves Light, then Dark, then Auto. An A on the icon means Auto: the page follows the theme of your system (macOS, Windows, phone) and changes with it at once, without a reload. The choice is kept for this app only'),
      ],
    },
    {
      id: 'advice',
      title: t('Not investment advice'),
      body: [
        t('Business quality from the SEC filings: not the price of the share, not investment advice'),
      ],
    },
  ];
}

/** a bound in the unit of its row: 15.0%, 1.50x */
const bound = (n: number, unit: string): string => (unit === 'x' ? ratio(n) : percent(n));

/** how a row is judged, in one line, from its rule (app/verdict-rules.ts); a row without a rule says why it has none */
export function ruleText(rule: Rule | undefined, unit: string): string {
  if (!rule) return '';
  switch (rule.kind) {
    case 'growth':
      return rule.profit
        ? t('Should grow: the last 12 months against the year before and over 3 years; a loss is weak at once')
        : t('Should grow: the last 12 months against the year before and over 3 years');
    case 'baseGrowth':
      return t('Good from {good}, weak below {weak}', { good: percent(rule.good), weak: percent(rule.weak) });
    case 'level': {
      const p = { good: bound(rule.good, unit), weak: bound(rule.weak, unit) };
      const base = rule.good > rule.weak ? t('Good from {good}, weak below {weak}', p) : t('Good up to {good}, weak past {weak}', p);
      const floor = rule.floor !== undefined ? t('under {floor} weak at once', { floor: bound(rule.floor, unit) }) : '';
      const trend = rule.trend ? t('one step lower when more than 3 points under its 5-year median') : '';
      return [base, floor, trend].filter(Boolean).join('; ');
    }
    case 'history': {
      const p = { years: rule.years, good: rule.good, weak: rule.weak };
      if (rule.mode === 'pointsUnder') return t('Against its own median of the {years} years before: good within {good} points under it, weak more than {weak} points under', p);
      if (rule.mode === 'pointsOver') return t('Against its own median of the {years} years before: good within {good} points over it, weak more than {weak} points over', p);
      return t('Against its own median of the {years} years before: good up to {good}% over it, weak more than {weak}% over', p);
    }
    case 'sum3': {
      const p = { good: bound(rule.good, unit), weak: bound(rule.weak, unit) };
      return rule.good > rule.weak ? t('Over the last 3 years: good from {good}, weak below {weak}', p) : t('Over the last 3 years: good up to {good}, weak past {weak}', p);
    }
    case 'netDebt': return t('Net cash is good; else it is judged as net debt / EBITDA');
    case 'equity': return t('Below zero is so-so (buybacks larger than the profits kept); else no verdict');
    case 'shares': return t('The share count on the year: good up to {good} more, weak past {weak} more', { good: percent(rule.good), weak: percent(rule.weak) });
    case 'none': return verdictReason({ verdict: 'none', reason: 'noRule', params: { why: rule.why } }, unit);
  }
}
