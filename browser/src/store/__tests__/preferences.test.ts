import { expect, it } from 'vitest';
import { saveProfile } from '../preferences';
it('keeps snapshots separate and rejects name collisions or implicit truncation', () => {
  const a = saveProfile([], ' Project ', 'Include sources', 10);
  const b = saveProfile(a, 'School', 'Short answers', 20);
  expect(a).toEqual([{ name: 'Project', instructions: 'Include sources', savedAt: 10 }]);
  expect(b).toHaveLength(2);
  expect(() => saveProfile(a, 'project', 'Changed', 30)).toThrow();
  expect(() => saveProfile(a, 'blank', '  ', 30)).toThrow();
  expect(() => saveProfile(a, 'long', 'a'.repeat(1501), 30)).toThrow();
  expect(() => saveProfile(Array(20).fill(a[0]), 'extra', 'data', 40)).toThrow();
});
