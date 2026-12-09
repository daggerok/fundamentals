/// <reference lib="esnext" />
// The full explanation of a verdict mark (owner 2026-12-09: "why is this orange, isn't it good fundamentals?", "we need to
// have some kind of explanations"): the word and the reason with its numbers, the period it was judged on and the rule's
// thresholds in plain words, one line each. The tooltip of a mark (ui/VerdictMark.tsx) and a line of the stars tooltip
// (ui/Stars.tsx) draw it. EN and RU through t()
import { t } from '../app/i18n';
import { GLYPH } from '../app/verdict-look';
import type { VerdictResult } from '../app/verdict';
import type { Rule } from '../app/verdict-rules';
import { ruleText } from './guide-words';
import { verdictBasis, verdictReason, verdictWord } from './verdict-words';

/** the reasons whose numbers come from no single rule (or from none): no rule line under them */
const NO_RULE_LINE = new Set(['noRule', 'noData', 'stale', 'short', 'revenueCheck', 'nm', 'noPayout', 'netCash', 'noDebt', 'negativeEbitda', 'negativeEquity', 'netDebtRatio']);

/** the thresholds of the rule that judged `result`, in plain words; '' when the reason names none */
export function ruleLine(result: VerdictResult, rule: Rule | undefined, unit: string): string {
  if (!rule || rule.kind === 'none' || NO_RULE_LINE.has(result.reason)) return '';
  if (rule.kind === 'growth') {
    return rule.profit
      ? t('Good is +5% or more on the year with no fall over 3 years; weak is -15% or worse on the year with a fall over 3 years, or a loss; else so-so')
      : t('Good is +5% or more on the year with no fall over 3 years; weak is -5% or worse on the year, or a fall on the year and over 3 years; else so-so');
  }
  const text = ruleText(rule, unit);
  if (!text) return '';
  return result.reason === 'weakOnlyNow' ? `${text}; ${t('weak needs the year before to be weak too, one odd year is so-so')}` : text;
}

/** the lines of the tooltip of a mark: [the word and the reason, the basis, the rule] without the empty ones */
export function explainLines(result: VerdictResult, rule: Rule | undefined, unit: string): string[] {
  return [`${GLYPH[result.verdict] ?? ''} ${verdictWord(result.verdict)}: ${verdictReason(result, unit)}`.trim(), verdictBasis(result), ruleLine(result, rule, unit) && t('Rule: {rule}', { rule: ruleLine(result, rule, unit) })].filter(Boolean);
}

/** the explanation of a verdict as one text (lines joined by a newline) */
export const explainVerdict = (result: VerdictResult, rule: Rule | undefined, unit: string): string => explainLines(result, rule, unit).join('\n');

/** the basis shown next to the glyph when the chart draws another period than the verdict was judged on: `TTM 2026 Q3`,
 * `FY 2025`; '' when the chart's last point is that period (`ttm`: the chart draws the TTM line, `last`: its latest label) */
export function basisNote(result: VerdictResult, chart: { ttm: boolean; last: string }): string {
  const b = result.basis;
  if (!b) return '';
  const same = chart.ttm ? b.kind === 'ttm' && chart.last.endsWith(b.label) : b.kind === 'fy' && chart.last === b.label;
  if (same) return '';
  return b.kind === 'ttm' ? t('TTM {label}', { label: b.label }) : t('FY {label}', { label: b.label });
}
