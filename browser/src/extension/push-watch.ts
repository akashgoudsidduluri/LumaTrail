import { active, currentWatch, hour, sample, watchKey, writeWatch } from '../connectors/watch';
import { permit } from '../connectors/permit';

const name = 'lumatrail-public-push';
let pending: AbortController | undefined;
async function schedule() {
  const current = await currentWatch();
  if (!current || !active(current, Date.now())) {
    await chrome.alarms.clear(name);
    return;
  }
  await chrome.alarms.create(name, { when: Math.max(Date.now() + 30000, current.last + hour), periodInMinutes: 60 });
}
async function check() {
  if (pending) return;
  const controller = new AbortController();
  pending = controller;
  try {
    const watch = await currentWatch();
    if (!watch || !active(watch, Date.now())) return;
    const next = await sample(watch, Date.now(), permit, controller.signal);
    if (next !== watch && !controller.signal.aborted) await writeWatch(next, watch.id);
  } finally {
    pending = undefined;
    await schedule();
  }
}
chrome.alarms.onAlarm.addListener(a => {
  if (a.name === name) void check();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[watchKey]) {
    pending?.abort();
    void schedule();
  }
});
chrome.runtime.onStartup.addListener(() => void schedule());
chrome.runtime.onInstalled.addListener(() => void schedule());
