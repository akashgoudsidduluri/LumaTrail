// A newly opened tab may still show an intermediary URL. Check only browser metadata,
// after recording the action. The next turn reads the actual session state.
export async function settleTab(
  inspect: () => Promise<Pick<chrome.tabs.Tab, 'url' | 'status'> | undefined>,
  stop: () => boolean,
  pause: () => Promise<void> = () => new Promise(resolve => setTimeout(resolve, 180)),
): Promise<void> {
  let previous: string | undefined;
  for (let i = 0; i < 22 && !stop(); i++) {
    const tab = await inspect().catch(() => undefined);
    if (!tab || stop()) return;
    const ready = tab.status === 'complete' && /^https?:\/\//i.test(tab.url ?? '') ? tab.url : undefined;
    if (ready && previous === ready && i >= 3) return;
    previous = ready;
    if (i < 21) await pause();
  }
}
