import { it, expect } from 'vitest';
import { toolsForRun } from '../tools';
import { searchWeb, validEngine } from '../search';
import { FakeLayer, failed, ok } from '../testing/fake-layer';

const signal = new AbortController().signal;
it('makes search opt-in and respects tool restrictions', () => {
  expect(validEngine('constructor')).toBe(false);
  expect(validEngine('Google')).toBe(true);
  const names = (webSearch?: boolean, disabled?: string[]) =>
    toolsForRun({ vision: false, webSearch, disabled }).map(t => t.name);
  expect(names()).not.toContain('web_search');
  expect(names(true)).toContain('web_search');
  for (const tool of ['find', 'navigate', 'web_search']) expect(names(true, [tool])).not.toContain('web_search');
});
it('sends no query after revocation, cancellation or sensitive input', async () => {
  const l = new FakeLayer();
  for (const query of [' ', 'person@example.com', 'a\nb', 'https://app.test/a', 'password: hello', 'a'.repeat(181)])
    expect((await searchWeb(l, { query }, 'Bing', signal)).ok).toBe(false);
  await searchWeb(l, { query: 'cats' }, undefined, signal);
  await searchWeb(l, { query: 'cats', url: 'https://example.com' }, 'Google', signal);
  await searchWeb(l, { query: 'cats' }, 'Bing', AbortSignal.abort());
  expect(l.calls).toHaveLength(0);
});
it('encodes a single query, ranks the returned tab and keeps the original result', async () => {
  const l = new FakeLayer({
    navigate: () =>
      ok('original', {
        page: { tabId: 42, rev: 2, changed: 'full', title: 'Search', url: 'https://www.bing.com/search' },
      }),
    find: () => ok('live refs', { data: [{ ref: 'a2' }] }),
  });
  const result = await searchWeb(l, { query: 'cloud & lake#1', tabId: 42 }, 'Bing', signal);
  expect(l.calls[0].args.url).toBe('https://www.bing.com/search?q=cloud+%26+lake%231');
  expect(l.calls[1].args).toMatchObject({ tabId: 42, role: 'link', rank: 'cloud & lake#1' });
  expect(result.text).toContain('live refs\noriginal');
  expect(l.started).toEqual(['navigate', 'find']);
});
it('does not fall back when blocked', async () => {
  const l = new FakeLayer({ navigate: () => failed('URL_NOT_ALLOWED') });
  const result = await searchWeb(l, { query: 'clouds' }, 'DuckDuckGo', signal);
  expect(result.error?.code).toBe('URL_NOT_ALLOWED');
  expect(l.started).toEqual(['navigate']);
});
