import { afterEach, expect, it, vi } from 'vitest';
import { active, startWatch, sample, hour } from '../watch';
const date = '2026-12-24T00:00:00Z';
const signal = new AbortController().signal;
const allow = async () => {};
afterEach(() => vi.unstubAllGlobals());
it('checks no more than hourly and never catches up on missed checks or runs past expiry', async () => {
  const w = startWatch('owner/project', date, 0);
  const fn = vi
    .fn()
    .mockResolvedValue(
      Response.json({ private: false, full_name: w.repo, default_branch: 'main', pushed_at: '2026-12-25T00:00:00Z' }),
    );
  vi.stubGlobal('fetch', fn);
  expect(await sample(w, hour - 1, allow, signal)).toBe(w);
  expect(await sample(w, 24 * hour, allow, signal)).toBe(w);
  expect(active({ ...w, attempts: 23 }, hour)).toBe(false);
  expect(fn).not.toHaveBeenCalled();
  const next = await sample(w, 4 * hour, allow, signal);
  expect(next).toMatchObject({ changed: 4 * hour, last: 4 * hour, attempts: 1, failed: false });
  expect(fn).toHaveBeenCalledTimes(1);
});
it('retains the prior good timestamp during blocked checks and counts failures against the limit', async () => {
  const w = startWatch('owner/project', date, 0);
  const fn = vi.fn();
  vi.stubGlobal('fetch', fn);
  const next = await sample(
    w,
    hour,
    async () => {
      throw Error('Site blocked');
    },
    signal,
  );
  expect(next).toMatchObject({ failed: true, push: date, attempts: 1 });
  expect(fn).not.toHaveBeenCalled();
});
