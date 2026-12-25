import { afterEach, expect, it, vi } from 'vitest';
import { google, github } from '../oauth';
import { protect, services, publicUrl, readPublic, readOnce, exact, summarize, type Service } from '../read';

const allow = async () => {};
const phrase = 'sixteen characters for a test';
const token = 'synthetic-token-marker';
const signal = new AbortController().signal;
const fixture = (id: Service) => ({ token, scopes: [services[id].scope] });
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it('requests only the selected Google scope and removes the cached token even on unexpected grants', async () => {
  const getAuthToken = vi
    .fn()
    .mockResolvedValueOnce({ token, grantedScopes: [services.gmail.scope] })
    .mockResolvedValueOnce({ token, grantedScopes: [services.drive.scope, 'extra'] });
  const removeCachedAuthToken = vi.fn();
  vi.stubGlobal('chrome', { identity: { getAuthToken, removeCachedAuthToken } });
  expect(await google('gmail', signal)).toEqual(fixture('gmail'));
  await expect(google('drive', signal)).rejects.toThrow();
  expect(getAuthToken.mock.calls[0][0].scopes).toEqual([services.gmail.scope]);
  expect(removeCachedAuthToken).toHaveBeenCalledTimes(2);
});
it('requires an exact grant and rejects missing, duplicated and wider permissions', () => {
  for (const scopes of [[], ['repo'], ['read:user', 'repo'], ['read:user', 'read:user']])
    expect(() => exact('github', { token, scopes })).toThrow();
});
it('limits a GitHub device flow to the official link and respects slow_down', async () => {
  vi.useFakeTimers();
  const challenge = {
    verification_uri: 'https://github.com/login/device',
    user_code: 'ABCD-EFGH',
    device_code: 'test-only',
    interval: 5,
    expires_in: 900,
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ...challenge, verification_uri: 'https://example.test/' }))
    .mockResolvedValueOnce(Response.json(challenge))
    .mockResolvedValueOnce(Response.json({ error: 'slow_down' }))
    .mockResolvedValueOnce(Response.json({ token_type: 'bearer', scope: 'read:user', access_token: token }));
  vi.stubGlobal('fetch', fetcher);
  const show = vi.fn();
  await expect(github('test-client', show, allow, signal)).rejects.toThrow();
  expect(show).not.toHaveBeenCalled();
  const task = github('test-client', show, allow, signal);
  await vi.advanceTimersByTimeAsync(14999);
  expect(fetcher).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(1);
  expect((await task).token).toBe(token);
  expect(show).toHaveBeenCalledWith(challenge.user_code);
  expect(fetcher.mock.calls[3][0]).toBe('https://github.com/login/oauth/access_token');
});
it('binds the encrypted grant to service, client and authenticated deadline and blocks denied requests before fetch', async () => {
  const store = await protect('gmail', 'test', fixture('gmail'), phrase);
  expect(JSON.stringify(store)).not.toContain(token);
  const fetcher = vi.fn().mockResolvedValue(Response.json({ labels: [{ name: 'example', other: 'hidden' }] }));
  vi.stubGlobal('fetch', fetcher);
  await expect(readOnce('gmail', 'test', store, phrase, false, allow, signal)).rejects.toThrow();
  await expect(readOnce('gmail', 'other', store, phrase, true, allow, signal)).rejects.toThrow();
  await expect(readOnce('drive', 'test', store, phrase, true, allow, signal)).rejects.toThrow();
  await expect(
    readOnce('gmail', 'test', { ...store, until: store.until + 1 }, phrase, true, allow, signal),
  ).rejects.toThrow();
  await expect(
    readOnce('gmail', 'test', { ...store, until: Date.now() - 1 }, phrase, true, allow, signal),
  ).rejects.toThrow();
  await expect(
    readOnce(
      'gmail',
      'test',
      store,
      phrase,
      true,
      async () => {
        throw Error('blocked');
      },
      signal,
    ),
  ).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
  expect(await readOnce('gmail', 'test', store, phrase, true, allow, signal)).toEqual(['example']);
  expect(fetcher).toHaveBeenCalledExactlyOnceWith(
    services.gmail.url,
    expect.objectContaining({
      method: 'GET',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      headers: expect.objectContaining({ Authorization: 'Bearer ' + token }),
    }),
  );
}, 20000);
it.each(['drive', 'github'] as const)(
  'returns only bounded %s results',
  async id => {
    const store = await protect(id, 'test', fixture(id), phrase);
    const drive = Array(7).fill({ name: 'Sample', modifiedTime: '2026-01-01T00:00:00Z', content: 'hidden' });
    const repos = Array(7).fill({ full_name: 'test/repo', private: false, other: 'hidden' });
    const fn = vi
      .fn()
      .mockResolvedValueOnce(Response.json(id === 'github' ? repos : { files: drive }))
      .mockResolvedValueOnce(new Response('denied', { status: 401 }));
    vi.stubGlobal('fetch', fn);
    const result = await readOnce(id, 'test', store, phrase, true, allow, signal);
    expect(result).toEqual(Array(5).fill(id === 'github' ? 'test/repo' : 'Sample · 2026-01-01'));
    await expect(readOnce(id, 'test', store, phrase, true, allow, signal)).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(2);
  },
  15000,
);
it('rejects private repository results and keeps public requests anonymous', async () => {
  for (const bad of ['owner/..', 'a/b?c', 'a/p/path', 'example.test', 'a/%20', 'a/another#fragment'])
    expect(() => publicUrl(bad)).toThrow();
  expect(() => summarize('github', [{ private: true, full_name: 'x/y' }])).toThrow();
  const fn = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ private: false, full_name: 'A/B', default_branch: 'main', pushed_at: '2026-01-01' }),
    );
  vi.stubGlobal('fetch', fn);
  expect((await readPublic('a/b', allow, signal)).name).toBe('A/B');
  expect(fn.mock.calls[0][1].headers).toBeUndefined();
  expect(fn.mock.calls[0][1].credentials).toBe('omit');
});
