/// <reference lib="esnext" />
// Where a number comes from (financial review F16): the concept, form, filing date and accession number of the SEC fact
// behind a table cell, and a link to that filing on sec.gov. Pure rules; proc() in app/process.ts attaches them to the cells,
// ui/ProvenanceTip.tsx draws them, one tooltip element for the whole page

/** One SEC filing a derived value is built from (a year to date minus another, a year minus nine months). */
export type FilingRef = { accn: string; start?: string; end: string };

export type Provenance = {
  /** the concept, or the rule over concepts of a value built from other rows (`Revenues - CostOfRevenue`) */
  concept: string;
  form?: string;
  filed?: string;
  accn?: string;
  start?: string;
  end?: string;
  /** a value no filing reports for its own period: built from other facts (Δ, ÷ and the gross profit fallback) */
  derived: boolean;
  /** the filings a derived value is built from, its own one first */
  from?: FilingRef[];
};

/** The provenance of an extracted row (data-utils ExtractedFact), undefined without one. */
export function provenanceOf(row: any): Provenance | undefined {
  if (!row || typeof row !== 'object' || !row._concept) return undefined;
  const derived = !!row._derived || String(row._concept).includes(' ');
  const out: Provenance = { concept: String(row._concept), derived };
  if (row.form) out.form = String(row.form);
  if (row.filed) out.filed = String(row.filed);
  if (row.accn) out.accn = String(row.accn);
  if (row.start) out.start = String(row.start);
  if (row.end) out.end = String(row.end);
  const from: FilingRef[] = [];
  for (const part of Object.values<any>(row._derivedFrom || {})) {
    if (!part?.accn || !part.end) continue;
    from.push({ accn: String(part.accn), ...(part.start ? { start: String(part.start) } : {}), end: String(part.end) });
  }
  if (from.length) out.from = from;
  return out;
}

/** The accession numbers of a cell, each once: its own filing first, then the ones it is built from. */
export function filingsOf(p: Provenance | undefined): string[] {
  if (!p) return [];
  const list = [p.accn, ...(p.from || []).map((part) => part.accn)].filter((accn): accn is string => !!accn);
  return Array.from(new Set(list));
}

/** The folder of one filing on sec.gov: `https://www.sec.gov/Archives/edgar/data/<cik>/<accn without dashes>/`. */
export function filingUrl(cik: string | number, accn: string): string {
  const id = String(cik).replace(/^0+/, '') || '0';
  return `https://www.sec.gov/Archives/edgar/data/${id}/${accn.replace(/-/g, '')}/`;
}

/** Annual reports whose full-year facts tell the fiscal year end. */
const ANNUAL_FORMS = new Set(['10-K', '20-F', '40-F', '10-KT']);

/**
 * The newest fiscal year end of a company: the latest end of a full-year (340 to 380 days) fact an annual report tags,
 * as `YYYY-MM-DD`; null without one (a filer of 6-K only)
 */
export function fiscalYearEnd(facts: any): string | null {
  let best: string | null = null;
  for (const taxonomy of Object.values<any>(facts || {})) {
    for (const fact of Object.values<any>(taxonomy || {})) {
      for (const rows of Object.values<any>(fact?.units || {})) {
        for (const row of Array.isArray(rows) ? rows : []) {
          if (!row?.start || !row?.end || !ANNUAL_FORMS.has(String(row.form || '').replace('/A', ''))) continue;
          const days = (Date.parse(row.end) - Date.parse(row.start)) / 86_400_000;
          if (days >= 340 && days <= 380 && (!best || row.end > best)) best = row.end;
        }
      }
    }
  }
  return best;
}

/**
 * The newest filing among a company's facts: its filing date and form, the date of the data (the As of stamp of the
 * company header says when we fetched it, its tooltip says this); null without a dated fact
 */
export function newestFiling(facts: any): { filed: string; form: string; end?: string } | null {
  let best: { filed: string; form: string; end?: string } | null = null;
  for (const taxonomy of Object.values<any>(facts || {})) {
    for (const fact of Object.values<any>(taxonomy || {})) {
      for (const rows of Object.values<any>(fact?.units || {})) {
        for (const row of Array.isArray(rows) ? rows : []) {
          const filed = typeof row?.filed === 'string' ? row.filed : '';
          if (!filed) continue;
          const end = typeof row.end === 'string' && row.end ? row.end : '';
          // a filing repeats the comparative periods of earlier years: its period end is the latest end among its rows
          if (best && filed === best.filed && end && (!best.end || end > best.end)) best.end = end;
          else if (!best || filed > best.filed) best = { filed, form: String(row.form || ''), ...(end ? { end } : {}) };
        }
      }
    }
  }
  return best;
}
