import { expect, test } from 'bun:test';
import { diffValues } from '../scripts/values-diff';

const row = (...cols: string[]) => cols.join('\t');

test('diffValues sorts the changes of two snapshots and flags what a fill must not do', () => {
  const before = [
    row('AAA', 'Y', 'm', 'netIncome', '2020-12-31', '5', '', 'NetIncomeLoss'),
    row('AAA', 'Y', 'm', 'revenue', '2021-12-31', '10', '', 'RevenueFromContractWithCustomerIncludingAssessedTax'),
    row('AAA', 'Y', 'm', 'assets', '2021-12-31', '100', '', 'Assets'),
    row('AAA', 'Y', 'm', 'revenue', '2019-12-31', '9', '', 'Revenues'),
  ].join('\n');
  const after = [
    row('AAA', 'Y', 'm', 'revenue', '2020-12-31', '11', '', 'RegulatedAndUnregulatedOperatingRevenue'),
    row('AAA', 'Y', 'm', 'revenue', '2021-12-31', '12', '', 'RegulatedAndUnregulatedOperatingRevenue'),
    row('AAA', 'Y', 'm', 'assets', '2021-12-31', '101', '', 'Assets'),
    row('AAA', 'Y', 'm', 'revenue', '2019-12-31', '9', '', 'Revenues'),
  ].join('\n');
  const result = diffValues(before, after, true);
  expect(result.sections.ADDED).toHaveLength(1);
  expect(result.sections.REMOVED).toHaveLength(1);
  expect(result.sections.CHANGED).toHaveLength(2);
  expect(result.sections.CONCEPT).toHaveLength(0);
  expect(result.unexpected).toHaveLength(2);
  expect(result.unexpected.some((line) => line.includes('netIncome') && line.includes('2020-12-31'))).toBe(true);
  expect(result.unexpected.some((line) => line.includes('assets') && line.includes('100 -> 101'))).toBe(true);
  expect(diffValues(before, before, true).unexpected).toEqual([]);
});
