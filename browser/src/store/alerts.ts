// One cross-context lock covers task completion, watch commits and inbox controls.
// Only opaque local IDs, status and time belong here. Never persist model or site text.
export const alertKey = 'lt.alerts';
export const messages = {
  done: 'Task finished.',
  stopped: 'Task stopped before finishing.',
  push: 'The watched repository has a new push timestamp.',
  failed: 'Repository check failed. The last result may be outdated.',
  recovered: 'Repository checks are working again.',
};
export type Alert = {
  id: string;
  owner: string;
  kind: keyof typeof messages;
  at: number;
  read: boolean;
};

export function withAlerts<T>(work: (rows: Alert[]) => Promise<T>) {
  return navigator.locks.request(alertKey, async () => {
    const record = await chrome.storage.local.get(alertKey);
    return work((record[alertKey] ?? []) as Alert[]);
  });
}

export async function desktop(id: string, message: string) {
  try {
    await chrome.notifications?.create(id, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('/icon-128.png'),
      title: 'LumaTrail',
      message,
    });
  } catch {
    // Optional permission or OS service unavailable. The inbox still works.
  }
}

// Caller holds the lock. A sample and its alert go into the same storage write.
export async function saveAlerts(previous: Alert[], next: Alert[], extra: Record<string, unknown> = {}) {
  const kept = next.slice(0, 50);
  if (kept.length || Object.keys(extra).length) await chrome.storage.local.set({ ...extra, [alertKey]: kept });
  else await chrome.storage.local.remove(alertKey);
  for (const row of previous) {
    if (!kept.some(a => a.id === row.id && !a.read) && !row.read)
      await chrome.notifications?.clear(row.id).catch(() => undefined);
  }
  const first = kept[0];
  if (first && !previous.some(a => a.id === first.id)) await desktop(first.id, messages[first.kind]);
}

export function clearAlerts(owner?: string) {
  return withAlerts(rows => saveAlerts(rows, owner === undefined ? [] : rows.filter(a => a.owner !== owner)));
}

export function markRead(ids: string[]) {
  return withAlerts(rows =>
    saveAlerts(
      rows,
      rows.map(a => (ids.includes(a.id) ? { ...a, read: true } : a)),
    ),
  );
}
