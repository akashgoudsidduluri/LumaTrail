// Opt-in developer check. Anonymous public GitHub GET, no model or signed-in account.
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { publicUrl } from '../../connectors/read';

defineCheck({
  name: 'public-connector',
  title: 'Check a public GitHub repository',
  description: 'Read the selected public repository through Settings with no OAuth token.',
  async run(args) {
    if (args.publicGitHub !== true || typeof args.repo !== 'string') throw Error('Explicit public repository required');
    const url = publicUrl(args.repo);
    const view = await chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#connectors'), active: true });
    const options = (op: string, extra: Record<string, unknown> = {}) =>
      chrome.runtime.sendMessage({ nbTest: 'options', op, ...extra }) as Promise<{ ok: boolean; body?: string }>;
    try {
      await waitForLoad(view.id!);
      await sleep(700);
      const fill = await options('fill', { label: 'Owner and repository', text: args.repo, submit: true });
      if (!fill.ok) throw Error('Missing repository field');
      for (let i = 0; i < 90; i++) {
        await sleep(200);
        const body = (await options('read')).body ?? '';
        if (body.includes('Unable to verify')) throw Error('Repository check failed');
        if (body.includes('Last push ·') && body.includes('Default branch ·') && body.includes(args.repo)) {
          const tab = await chrome.tabs.get(view.id!);
          if (!tab.active || (tab.url !== view.url && tab.url !== chrome.runtime.getURL('/options.html#connectors')))
            throw Error('Settings moved');
          const start = await options('click', { label: 'Watch pushes for 24 hours' });
          await sleep(800);
          const name = 'lumatrail-public-push';
          const alarm = await chrome.alarms.get(name);
          if (!start.ok || alarm?.periodInMinutes !== 60) throw Error('No hourly watch');
          const image = await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });
          await options('click', { label: 'Stop and delete watch' });
          await sleep(600);
          if ((await chrome.alarms.get(name)) || (await chrome.storage.local.get('lt.publicPush'))['lt.publicPush'])
            throw Error('Watch survived removal');
          return {
            hourlyWatchCreatedAndRemoved: true,
            url,
            verified: true,
            anonymous: true,
            image,
          };
        }
      }
      throw Error('No verified repository metadata');
    } finally {
      await chrome.tabs.remove(view.id!).catch(() => undefined);
    }
  },
});
