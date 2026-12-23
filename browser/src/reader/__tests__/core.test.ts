import { describe, it, expect } from 'vitest';
import { findMatches, readingNotice } from '../core';
describe('local reader', () => {
  const data = {
    origin: 'https://example.org',
    excerpts: ['Deadline Friday'],
    rows: [
      ['Project', 'Status', 'Hours'],
      ['A', 'Open', '4'],
      ['B', 'Closed', '1'],
      ['C', 'Open', '7'],
    ].map((cells, i) => ({ table: 1, row: i + 1, cells })),
  };
  it('reports omitted tables and abbreviated passages separately from matches', () => {
    expect(readingNotice(data)).toBe('');
    expect(readingNotice({ ...data, limitedLabels: true })).toContain('some labels omitted');
    expect(readingNotice({ ...data, skippedTables: 1 })).toContain('1 table skipped');
    expect(readingNotice({ ...data, skippedTables: 2, truncated: true })).toBe(
      ' · Partial page · 2 tables skipped · long passages shortened',
    );
  });
  it('cites passages and rows and totals only matches', () => {
    expect(findMatches(data, 'deadline')).toEqual(['Passage 1 · Deadline Friday']);
    expect(findMatches(data, 'OPEN')).toEqual([
      'Table 1 · 2 of 3 visible data rows',
      'Hours · sum 11',
      'Table 1 / row 2 · A | Open | 4',
      'Table 1 / row 4 · C | Open | 7',
    ]);
  });
  it.each(['$5', '1.2 EUR', '1,000', 'secret', '', '999999999999999999999'])('skips invalid totals for %s', v => {
    const copy = structuredClone(data);
    copy.rows[1].cells[2] = v;
    expect(findMatches(copy, 'open').join()).not.toContain('sum');
  });
});
