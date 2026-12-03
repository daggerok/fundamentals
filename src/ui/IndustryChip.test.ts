/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { industryChipText } from './IndustryChip';

test('the industry chip: the SIC description, else the code, else the industry the tags show; none for an industrial company without a code', () => {
  expect(industryChipText({ kind: 'bank', by: 'sic', sic: 6021 }, 'NATIONAL COMMERCIAL BANKS')).toEqual({
    value: 'National commercial banks',
    title: 'National commercial banks, SIC 6021. Statements of: Bank',
  });
  expect(industryChipText({ kind: null, by: 'sic', sic: 3571 }, 'ELECTRONIC COMPUTERS')).toEqual({
    value: 'Electronic computers',
    title: 'Electronic computers, SIC 3571. Industrial statements',
  });
  expect(industryChipText({ kind: null, by: 'sic', sic: 6211 }, 'SECURITY BROKERS, DEALERS & FLOTATION COMPANIES')).toEqual({
    value: 'Security brokers, dealers & flotation companies',
    title: 'Security brokers, dealers & flotation companies, SIC 6211. Industrial statements: its facts have none of the rows of a bank',
  });
  expect(industryChipText({ kind: 'reit', by: 'sic', sic: 6798 }, undefined)).toEqual({ value: 'SIC 6798', title: 'SIC 6798. Statements of: REIT' });
  expect(industryChipText({ kind: 'insurer', by: 'tags' }, undefined)).toEqual({
    value: 'Insurer',
    title: 'No SIC code (LIVE mode): told by the tags of its facts. Statements of: Insurer',
  });
  expect(industryChipText({ kind: null, by: null }, undefined)).toBeNull();
});
