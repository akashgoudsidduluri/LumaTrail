// Modified by LumaTrail. See public/NOTICE.txt.
// Temporary prompts stay out of the inbox. Out-of-view task results and watch changes share it.
import { desktop, markRead, saveAlerts, withAlerts, type Alert } from '@src/store/alerts';
import type { OpenPrompt } from '@src/ui/protocol';

const tabOfNotification = new Map<string, number>();

function rememberTab(id: string, tabId: number | undefined) {
  if (tabId === undefined) return;
  if (tabOfNotification.size >= 100) tabOfNotification.delete(tabOfNotification.keys().next().value!);
  tabOfNotification.set(id, tabId);
}

export async function notifyNeeds(prompt: OpenPrompt, fallbackTab: number | undefined): Promise<void> {
  const id = `needs-${prompt.id}`;
  rememberTab(id, prompt.tabId ?? fallbackTab);
  await desktop(id, 'A task needs your attention.');
}

export async function notifyFinished(
  conversationId: string,
  ok: boolean,
  tabId: number | undefined,
  runId: string = crypto.randomUUID(),
): Promise<void> {
  const id = `done-${runId}`;
  rememberTab(id, tabId);
  await withAlerts(async rows => {
    if (rows.some(a => a.id === id)) return;
    const event: Alert = { id, owner: conversationId, kind: ok ? 'done' : 'stopped', at: Date.now(), read: false };
    await saveAlerts(rows, [event, ...rows]);
  });
}

export function clearNotification(id: string): void {
  tabOfNotification.delete(id);
  void chrome.notifications?.clear(id).catch(() => undefined);
}

function onClicked(id: string): void {
  const tabId = tabOfNotification.get(id);
  clearNotification(id);
  if (id.startsWith('watch-') || id.startsWith('done-')) void markRead([id]).catch(() => undefined);
  if (id.startsWith('watch-')) {
    void chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#connectors') });
    return;
  }
  if (tabId === undefined) return;
  // A click is a user gesture: the panel may open here (it is not known whether Chrome accepts it).
  chrome.sidePanel.open({ tabId }).catch(() => undefined);
  void chrome.tabs.update(tabId, { active: true }).then(tab => {
    if (tab?.windowId !== undefined) void chrome.windows.update(tab.windowId, { focused: true });
  });
}

/** The click listener, once chrome.notifications exists: when the worker starts, or when the user allows it later. */
function listen(): void {
  if (chrome.notifications && !chrome.notifications.onClicked.hasListener(onClicked)) {
    chrome.notifications.onClicked.addListener(onClicked);
  }
}

listen();
chrome.permissions?.onAdded.addListener(listen);
