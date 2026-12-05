/// <reference lib="esnext" />
// How a verdict looks (owner 2026-12-04: the chart line in the colour of the theme when good, yellow when so-so, red when
// weak; Fable UI/UX architect): the line, its fill and the ink of its number and glyph. By verdict (the default) a chart
// takes the colour of its verdict, no verdict grey; by section (Settings) it keeps its section's colour as before. The
// colour is never the only sign: a glyph goes with it (deuteranopia merges the green palette's three colours). The values
// per theme and palette are CSS variables (index.css --verdict-*, --chart-*), so a theme or palette switch recolours the
// charts without drawing them again (U29, U35)
import type { Verdict } from './verdict';

/** what colours the charts: their verdict or their section */
export type ColourBy = 'verdict' | 'section';
export const COLOUR_BY: readonly ColourBy[] = ['verdict', 'section'];
export const isColourBy = (v: unknown): v is ColourBy => v === 'verdict' || v === 'section';

export type LineColor = { line: string; fill: string; ink: string };

/** the section colours (app/statements.ts `color`) */
const SECTIONS = ['emerald', 'blue', 'purple', 'amber'];
export function sectionColor(color: string): LineColor {
  const c = SECTIONS.includes(color) ? color : 'emerald';
  return { line: `var(--chart-${c})`, fill: `var(--chart-${c}-fill)`, ink: `var(--chart-${c})` };
}

export function verdictColor(v: Verdict): LineColor {
  return { line: `var(--verdict-${v})`, fill: `var(--verdict-${v}-fill)`, ink: v === 'soso' ? 'var(--verdict-soso-ink)' : `var(--verdict-${v})` };
}

/** the colour of a chart: its verdict's, or its section's when the charts are coloured by section or it has no verdict
 * at all (Compare) */
export const lineColor = (verdict: Verdict | undefined, by: ColourBy, section: string): LineColor =>
  by === 'section' || !verdict ? sectionColor(section) : verdictColor(verdict);

/** the glyph that says the verdict without colour; no verdict has none */
export const GLYPH: Record<Verdict, string> = { good: '✓', soso: '≈', weak: '!', none: '' };
