/// <reference lib="esnext" />
// The industry of the company in its header (financial review F17): the SIC description of its SEC record as a chip, or
// the industry its tags show when there is no SIC code (LIVE mode); and one line under the chips that says which
// statements a bank, an insurer, a REIT or a utility gets. The words come from ui/words.ts, the rules from app/industry.ts
import * as React from 'react';
import { t } from '../app/i18n';
import { industryOfSic, sicName, type IndustryKind } from '../app/industry';
import { Chip } from './Chip';
import { industryName, industryNote } from './words';

/** the chip text: the SIC description, else the code, else the industry the tags show; nothing for an industrial company without a code */
export function industryChipText(industry: IndustryKind, description: string | undefined): { value: string; title: string } | null {
  // a bank or insurer code whose facts carry none of the rows of those statements (BLK, AON, BRK-B)
  const unconfirmed = !industry.kind && industry.by === 'sic' ? industryOfSic(industry.sic) : null;
  const statements = industry.kind
    ? `${t('Statements of:')} ${industryName(industry.kind)}`
    : unconfirmed
      ? t('Industrial statements: its facts have none of the rows of a {kind}', { kind: industryName(unconfirmed).toLowerCase() })
      : t('Industrial statements');
  if (industry.by === 'sic') {
    const name = sicName(description);
    return { value: name || `SIC ${industry.sic}`, title: `${name ? `${name}, ` : ''}SIC ${industry.sic}. ${statements}` };
  }
  if (industry.kind) return { value: industryName(industry.kind), title: `${t('No SIC code (LIVE mode): told by the tags of its facts')}. ${statements}` };
  return null;
}

export const IndustryChip = ({ industry, description }: { industry: IndustryKind; description?: string }) => {
  const text = industryChipText(industry, description);
  return text ? <Chip name={t('Industry')} value={text.value} title={text.title} data="industry" clip /> : null;
};

export const IndustryNote = ({ industry }: { industry: IndustryKind }) => {
  const note = industry.kind ? industryNote(industry.kind) : '';
  return note ? <p className="mt-2 text-xs text-slate-500 dark:text-slate-400" data-industry-note={industry.kind}>{note}</p> : null;
};
