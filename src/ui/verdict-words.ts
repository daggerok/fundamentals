/// <reference lib="esnext" />
// The words of a verdict (app/verdict.ts): its name, one line of reason with its numbers, and the basis it was judged
// on; the tooltip of the glyph and the tail of a chart's accessible name. EN and RU through t()
import { t } from '../app/i18n';
import type { Area, AreaScore, Scorecard } from '../app/scorecard';
import type { Verdict, VerdictResult } from '../app/verdict';
import { days, percent, ratio } from './format';

export const verdictWord = (v: Verdict): string =>
  v === 'good' ? t('Good') : v === 'soso' ? t('So-so') : v === 'weak' ? t('Weak') : t('No verdict');

const signed = (n: number) => `${n > 0 ? '+' : ''}${percent(n)}`;

/** a number of the reason in the unit of its row */
function num(value: unknown, unit: string): string {
  if (typeof value !== 'number') return '';
  if (unit === '%') return percent(value);
  if (unit === 'x') return ratio(value);
  if (unit === 'd') return t('{n} days', { n: days(value) });
  return String(value);
}

/** one line: why this verdict, with its numbers (`unit` of the row: %, x, d) */
export function verdictReason(r: VerdictResult, unit: string): string {
  const p = r.params;
  const n = (k: string) => num(p[k], unit);
  switch (r.reason) {
    case 'growth':
      return typeof p.g3 === 'number'
        ? t('{g1} on the year, {g3} a year over 3 years', { g1: signed(p.g1 as number), g3: signed(p.g3) })
        : t('{g1} on the year', { g1: signed(p.g1 as number) });
    case 'loss': return t('A loss');
    case 'lossShrinking': return t('A loss, smaller than a year before');
    case 'turnedProfitable': return t('Turned profitable');
    case 'growthLevel': return t('Growth {value}', { value: signed(p.value as number) });
    case 'level': return t('{value}: good from {good}, weak past {weak}', { value: n('value'), good: n('good'), weak: n('weak') });
    case 'weakOnlyNow': return t('{value}: weak this year only', { value: n('value') });
    case 'floor': return t('{value}: under the floor of {floor}', { value: n('value'), floor: n('floor') });
    case 'belowMedian': return t('{value}: more than 3 points under its 5-year median {median}', { value: n('value'), median: n('median') });
    case 'history': return t('{value} against its own median {median} of the years before', { value: n('value'), median: n('median') });
    case 'sum3': return t('{value} over the last 3 years', { value: n('value') });
    case 'lossCashPositive': return t('A loss over 3 years, while cash came in');
    case 'payoutNoFcf': return t('Pays out with no free cash flow over 3 years');
    case 'noPayout': return t('Pays nothing out');
    case 'netCash': return t('Net cash: more cash than debt');
    case 'netDebtRatio': return typeof p.ratio === 'number' ? t('Net debt is {ratio} EBITDA', { ratio: ratio(p.ratio) }) : t('Net debt against EBITDA');
    case 'negativeEquity': return t('Equity below zero (buybacks larger than the profits kept)');
    case 'noDebt': return t('No interest to pay');
    case 'negativeEbitda': return t('EBITDA below zero with net debt');
    case 'shareChange': return t('Share count {value} on the year', { value: signed(p.value as number) });
    case 'noRule':
      return p.why === 'spending' ? t('Spending: how much is right depends on the business')
        : p.why === 'balanceLine' ? t('A balance line: it means something only in the ratios')
          : p.why === 'industry' ? t('Says little for this industry')
            : t('Judged by another chart');
    case 'stale': return t('Not reported lately');
    case 'short': return t('Not enough history');
    case 'revenueCheck': return t('The revenue may not be the total');
    default: return t('No data');
  }
}

/** what it was judged on; the same whatever period the chart draws */
export function verdictBasis(r: VerdictResult): string {
  if (!r.basis) return '';
  return r.basis.kind === 'ttm' ? t('Judged at {label} (the 12 months to it for flows), whatever period the chart shows', { label: r.basis.label })
    : t('Judged on fiscal {label}, whatever period the chart shows', { label: r.basis.label });
}

/** the tooltip of a glyph: the verdict and its reason, then the basis */
export function verdictTip(r: VerdictResult, unit: string): string {
  return [`${verdictWord(r.verdict)}: ${verdictReason(r, unit)}`, verdictBasis(r)].filter(Boolean).join('\n');
}

/** the name of an area of the company verdict (app/scorecard.ts) */
export const areaName = (a: Area): string =>
  a === 'growth' ? t('Growth') : a === 'profitability' ? t('Profitability') : a === 'cash' ? t('Cash flow') : a === 'balance' ? t('Balance sheet') : t('Shareholders');

/** the first sentence of the Overview: the strong, so-so and weak areas, each named once */
export function scorecardHeadline(sc: Scorecard): string {
  const named = (v: Verdict) => sc.areas.filter((a) => a.verdict === v).map((a) => areaName(a.area)).join(', ');
  return [
    named('good') && t('Strong: {areas}.', { areas: named('good') }),
    named('soso') && t('So-so: {areas}.', { areas: named('soso') }),
    named('weak') && t('Weak: {areas}.', { areas: named('weak') }),
  ].filter(Boolean).join(' ');
}

/** the problem areas as the company chip names them: two at most, then +N */
export function problemAreas(sc: Scorecard): string {
  const names = sc.problems.map((a) => areaName(a.area));
  return names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ');
}

/** when a verdict was judged, short: (TTM 2026 Q3) or (FY 2025); the numbers of a reason are of that period, so an annual
 * chart may end on another value */
export function basisShort(r: VerdictResult): string {
  if (!r.basis) return '';
  return r.basis.kind === 'ttm' ? t('(TTM {label})', { label: r.basis.label }) : t('(FY {label})', { label: r.basis.label });
}

/** a problem line: the area, its worst row and why, and when (`label` and `unit` of that row) */
export function problemLine(a: AreaScore, label: string, unit: string): string {
  return a.worst ? [`${areaName(a.area)}: ${label} - ${verdictReason(a.worst.result, unit)}`, basisShort(a.worst.result)].filter(Boolean).join(' ') : areaName(a.area);
}
