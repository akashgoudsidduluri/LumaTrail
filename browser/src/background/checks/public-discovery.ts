// Opt-in only. Public terms and an isolated Chrome profile. A scripted search tests delivery, not model judgment.
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';
import { FIXTURE_ORIGIN } from '../fixtures-config';

defineCheck({
  name: 'public-discovery',
  title: 'Web search from an empty tab',
  description: 'Send one explicitly supplied public query to Bing using a scripted provider.',
  async run(args) {
    if (typeof args.publicQuery !== 'string' || !args.publicQuery.trim()) throw Error('Provide publicQuery to opt in.');
    const query = args.publicQuery;
    await seedFixtureModel();
    const settings = (await chrome.storage.local.get('nb.settings'))['nb.settings'] as Record<string, unknown>;
    await chrome.storage.local.set({ 'nb.settings': { ...settings, searchEngine: 'Bing' } });
    const page = await chrome.tabs.create({ url: 'about:blank', active: false });
    const id = page.id!;
    const view = await chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#general'), active: true });
    try {
      await waitForLoad(view.id!);
      await sleep(800);
      const config = await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });
      await chrome.tabs.update(view.id!, { url: chrome.runtime.getURL('/sidepanel.html#tab=' + id) });
      await waitForLoad(view.id!);
      await sleep(650);
      await scriptReplies([
        { toolCalls: [{ name: 'web_search', input: { query } }] },
        {
          toolCalls: [
            {
              name: 'done',
              input: { outcome: 'partial', summary: 'Search trial ended. Source verification is still required.' },
            },
          ],
        },
      ]);
      await panel(id, 'type-send', { text: 'Search the web for ' + query });
      await waitForText(id, 'Search trial ended', 45000);
      const requests = (await (await fetch(FIXTURE_ORIGIN + '/__llm/requests')).json()) as {
        messages: { role: string; content: unknown }[];
      }[];
      const result = JSON.stringify(requests.at(-1)?.messages.filter(m => m.role === 'tool'));
      const found = await chrome.tabs.get(id);
      const url = new URL(found.url!);
      if (
        url.origin !== 'https://www.bing.com' ||
        url.searchParams.get('q') !== query ||
        !result?.includes('ranked links')
      )
        throw Error('Search or link inspection unavailable. ' + found.title + ' ' + result?.slice(0, 240));
      await chrome.tabs.update(id, { active: true });
      await sleep(900);
      return {
        config,
        search: await chrome.tabs.captureVisibleTab(page.windowId, { format: 'png' }),
        ranked: true,
        title: found.title,
      };
    } finally {
      await chrome.tabs.remove([id, view.id!]).catch(() => undefined);
      await chrome.storage.local.set({ 'nb.settings': settings });
    }
  },
});
