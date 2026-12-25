// Exercise the real permission card against the synthetic loopback server. No site actions.
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, seedFixtureModel, waitForText, FIXTURE_PROVIDER } from './panel-chat';

defineCheck({
  name: 'panel-consent',
  title: 'Model sharing permission',
  description: 'Count requests before consent, on decline, on allow and after an endpoint edit.',
  async run() {
    await seedFixtureModel();
    const requests = async () =>
      ((await (await fetch('http://localhost:8787/__llm/requests')).json()) as unknown[]).length;
    const tab = await chrome.tabs.create({
      url: chrome.runtime.getURL('/sidepanel.html?manual-consent'),
      active: true,
    });
    const id = tab.id!;
    const wait = async (term: string) => {
      for (let i = 0; i < 60; i++) {
        const state = await panel(id, 'read');
        if (state.body.includes(term)) return state;
        await sleep(150);
      }
      throw Error('Expected panel text ' + term);
    };
    const share = async (text: string) => {
      await panel(id, 'type-send', { text });
      const state = await wait('Allow this run');
      if (!state.body.includes('http://localhost:8787') || !state.body.includes('fixture-model'))
        throw Error('Missing model or destination');
    };
    try {
      await waitForLoad(id);
      await sleep(650);
      await share('First synthetic message');
      const before = await requests();
      const image = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
      await panel(id, 'click', { label: 'Decline' });
      await wait('Model access declined');
      const denied = await requests();
      await sleep(350);
      await share('Second synthetic message');
      await panel(id, 'click', { label: 'Allow this run' });
      await waitForText(id, 'You said: Second synthetic message');
      const allowed = await requests();
      const payload = await (await fetch('http://localhost:8787/__llm/requests')).text();
      if (payload.includes('First synthetic message') || !payload.includes('Second synthetic message'))
        throw Error('Declined text reached a later model request or approved text was missing.');
      await sleep(350);
      await share('New permission after run');
      await chrome.storage.local.set({
        'nb.providers': [{ ...FIXTURE_PROVIDER, baseUrl: FIXTURE_PROVIDER.baseUrl + '/changed' }],
      });
      await panel(id, 'click', { label: 'Allow this run' });
      await wait('settings changed');
      const changed = await requests();
      if (before !== 0 || denied !== 0 || allowed !== 1 || changed !== 1)
        throw Error('Unexpected request counts ' + [before, denied, allowed, changed].join(','));
      return { before, denied, allowed, changed, image };
    } finally {
      await chrome.tabs.remove(id).catch(() => undefined);
      await seedFixtureModel();
    }
  },
});
