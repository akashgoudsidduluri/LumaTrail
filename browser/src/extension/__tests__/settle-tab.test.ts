import { it, expect } from 'vitest';
import { settleTab } from '../settle-tab';
const pause = async () => undefined;
it('waits for consecutive complete observations of the same destination', async () => {
  const states = ['loading', 'loading', 'complete', 'complete', 'complete'] as const;
  let calls = 0;
  await settleTab(
    async () => ({ url: calls < 3 ? 'https://first.test/' : 'https://last.test/', status: states[calls++] }),
    () => false,
    pause,
  );
  expect(calls).toBe(5);
});
it('stops on a closed or unshared tab and bounds the wait', async () => {
  let calls = 0;
  const load = async () => {
    calls++;
    return { url: 'about:blank', status: 'complete' as const };
  };
  await settleTab(load, () => true, pause);
  expect(calls).toBe(0);
  await settleTab(load, () => calls === 2, pause);
  expect(calls).toBe(2);
  await settleTab(load, () => false, pause);
  expect(calls).toBe(24);
  await settleTab(
    async () => {
      calls++;
      throw Error('closed');
    },
    () => false,
    pause,
  );
  expect(calls).toBe(25);
});
