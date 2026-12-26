import { defineCheck } from './registry';
import { sleep } from './helpers';
import { openPanelTab, panel, reopenPanel } from './panel-chat';
import { createConversation } from '../../store/conversations';
import { runManager } from '../../extension';
import { notifyFinished } from '../../extension/notify';
import { alertKey, type Alert } from '../../store/alerts';
import { currentWatch, startWatch, writeWatch } from '../../connectors/watch';

async function read() {
  return ((await chrome.storage.local.get(alertKey))[alertKey] ?? []) as Alert[];
}

defineCheck({
  name: 'alerts',
  title: 'Local activity inbox',
  description: 'Disposable autorun only. Concurrent events, permission fallback, panel, cancellation and wipe.',
  async run() {
    if (!import.meta.env.WXT_AUTORUN_URL) throw Error('Disposable autorun profile required');
    const view = await openPanelTab();
    const click = async (label: string) => {
      if (!(await panel(view.id!, 'click', { label })).ok) throw Error('Missing ' + label);
      await sleep(220);
    };
    try {
      const task = await createConversation({ mode: 'ask', title: 'Inbox routing check' });
      const watch = startWatch('owner/example', '2026-01-01T00:00:00Z');
      const change = { ...watch, attempts: 1, last: watch.last + 1, push: '2026-01-02T00:00:00Z' };
      await writeWatch(watch);
      await Promise.all([
        ...Array.from({ length: 5 }, (_, i) => notifyFinished(task.id, i !== 2, undefined, 'run-' + i)),
        writeWatch(change, watch.id),
        notifyFinished(task.id, true, undefined, 'run-0'),
      ]);
      const rows = await read();
      const event = rows.find(a => a.kind === 'push');
      if (
        !event ||
        rows.length !== 6 ||
        new Set(rows.map(a => a.id)).size !== 6 ||
        JSON.stringify(rows).includes(watch.repo)
      )
        throw Error('Missing, duplicated or sensitive alert');
      const granted = await chrome.permissions.contains({ permissions: ['notifications'] });
      if (granted && !(event.id in (await chrome.notifications.getAll())))
        throw Error('Chrome did not register the watch notification');
      await reopenPanel(view.id!);
      await click('Alerts');
      const body = (await panel(view.id!, 'read')).body;
      if (!body.includes('new push timestamp') || !body.includes('Task finished.') || !body.includes('Task stopped'))
        throw Error('Inbox incomplete');
      await click('Mark all read');
      if ((await read()).some(a => !a.read)) throw Error('Unread after mark');
      if (granted && event.id in (await chrome.notifications.getAll())) throw Error('Notification survived read');
      await writeWatch(undefined, watch.id);
      await writeWatch(change, watch.id);
      if ((await currentWatch()) || (await read()).length !== 5)
        throw Error('Stopped watch revived or lost task events');
      await click('View task');
      if ((await panel(view.id!, 'read')).title !== task.title) throw Error('Did not reopen task');
      await click('Alerts');
      await click('Clear alerts');
      if ((await read()).length) throw Error('Clear failed');
      await writeWatch(watch);
      await writeWatch(change, watch.id);
      await notifyFinished('last', true, undefined);
      await runManager.deleteAll();
      await writeWatch({ ...change, attempts: 2, last: change.last + 1, failed: true }, watch.id);
      await sleep(300);
      if ((await currentWatch()) || (await read()).length || (await chrome.alarms.get('lumatrail-public-push')))
        throw Error('Watch or alerts survived wipe');
      return {
        events: rows.length,
        chromeRegistration: granted ? 'verified' : 'permission absent',
        panelReopen: true,
        taskRouting: true,
        cancellation: true,
        wipe: true,
      };
    } finally {
      await chrome.tabs.remove(view.id!).catch(() => undefined);
    }
  },
});
