import { it, expect } from 'vitest';
import { ranked } from '../perception/rank';
it('preserves references and stable order for ties, including unfamiliar labels', () => {
  const items = ['Menu', 'Bay guide', 'Bay guide', 'BAY LIGHTHOUSE guide', 'Lighthouse'].map((name, ref) => ({
    name,
    ref,
  }));
  expect(ranked(items, 'bay lighthouse').map(l => l.ref)).toEqual([3, 1, 2, 4, 0]);
  expect(ranked(items, '***')).toEqual(items);
  expect(ranked(items, 'Ｂａｙ')[0]).toBe(items[1]);
  expect(items[0].ref).toBe(0);
});
