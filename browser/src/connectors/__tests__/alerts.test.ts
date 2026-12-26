import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { alertKey, clearAlerts, markRead, type Alert } from '../../store/alerts';
import { currentWatch, hour, startWatch, writeWatch } from '../watch';
let data: Record<string, unknown>;
const rows = () => (data[alertKey] ?? []) as Alert[];
const start = () => startWatch('owner/project', '2026-01-01T00:00:00Z', 0);
const create = vi.fn(async () => 'id');
const clear = vi.fn(async () => true);
beforeEach(() => {
  data = {};
  vi.clearAllMocks();
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string) => structuredClone({ [key]: data[key] }),
        set: async (values: Record<string, unknown>) => Object.assign(data, structuredClone(values)),
        remove: async (key: string) => {
          delete data[key];
        },
      },
    },
    notifications: { create, clear },
    runtime: { getURL: (s: string) => s },
  });
});
afterEach(() => vi.unstubAllGlobals());
it('emits one alert per outage, then recovery, and omits repository names', async () => {
  const w = start();
  await writeWatch(w);
  for (let i = 1; i <= 4; i++)
    await writeWatch({ ...w, last: i * hour, attempts: i, failed: i === 2 || i === 3 }, w.id);
  expect(rows().map(a => a.kind)).toEqual(['recovered', 'failed']);
  expect(create).toHaveBeenCalledTimes(2);
  expect(JSON.stringify([create.mock.calls, rows()])).not.toContain(w.repo);
  await markRead([rows()[0].id]);
  expect(rows().map(a => a.read)).toEqual([true, false]);
  expect(clear).toHaveBeenCalledTimes(1);
  await clearAlerts(w.id);
  expect(clear).toHaveBeenCalledTimes(2);
});
it('rejects duplicate or replaced samples, keeps the inbox on desktop failure', async () => {
  const w = start();
  const change = { ...w, last: hour, attempts: 1, push: '2026-01-02T00:00:00Z' };
  create.mockRejectedValueOnce(Error('unavailable'));
  await writeWatch(w);
  await Promise.all([writeWatch(change, w.id), writeWatch(change, w.id)]);
  expect(rows().map(a => a.kind)).toEqual(['push']);
  expect(create).toHaveBeenCalledTimes(1);
  const replacement = start();
  await writeWatch(replacement);
  await writeWatch({ ...change, attempts: 2, last: 2 * hour, failed: true }, w.id);
  await writeWatch(undefined, w.id);
  expect(await currentWatch()).toEqual(replacement);
  expect(rows()).toEqual([]);
});
it('retains only 50 events and drops the evicted desktop notification', async () => {
  const w = start();
  await writeWatch(w);
  data[alertKey] = Array.from({ length: 50 }, (_, i) => ({
    id: 'done-' + i,
    owner: 'other',
    kind: 'done',
    at: 0,
    read: false,
  }));
  await writeWatch({ ...w, last: hour, attempts: 1, failed: true }, w.id);
  expect(rows()).toHaveLength(50);
  expect(clear).toHaveBeenCalledWith('done-49');
  await writeWatch(undefined, w.id);
  expect(rows()).toHaveLength(49);
});
