import type { RunRecord } from '@src/store/types';
// Opt-in trial with a runtime goal. The observer has no answer key, navigation rules or site-action approvals. Only the local model is authorized.
import { getRun } from '@src/store/conversations';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel } from './panel-chat';

defineCheck({
  name: 'public-goal',
  title: 'Public question from a blank tab',
  description: 'Use a local research adapter and record evidence for independent review. Public data only.',
  async run(args) {
    if (
      typeof args.publicGoal !== 'string' ||
      !args.publicGoal.trim() ||
      args.publicGoal.length > 300 ||
      args.live !== true ||
      args.allowLocalModel !== true
    )
      throw Error('Pass a short publicGoal and enable live browsing and allowLocalModel.');
    const model = 'lumatrail-discovery';
    const provider = {
      id: 'discovery',
      kind: 'lmstudio',
      name: 'Local trial',
      baseUrl: 'http://127.0.0.1:18236/v1',
      models: [{ name: model, overrides: { contextWindow: 32768 } }],
    };
    const old = await chrome.storage.local.get(['nb.settings', 'nb.providers']);
    await chrome.storage.local.set({
      'nb.providers': [provider],
      'nb.settings': {
        defaultMode: 'ask',
        defaultModel: { providerId: provider.id, model },
        searchEngine: 'Bing',
        allowModelScreenshots: false,
        turnCap: 8,
      },
    });
    const original = new Set((await chrome.tabs.query({})).map(tab => tab.id));
    const id = (await chrome.tabs.create({ url: 'about:blank', active: false })).id!;
    const view = await chrome.tabs.create({ url: chrome.runtime.getURL('/sidepanel.html#tab=' + id), active: true });
    try {
      await waitForLoad(view.id!);
      await sleep(700);
      await panel(id, 'type-send', { text: args.publicGoal });
      // Only authorize this disposable local model. No site prompts are answered.
      const allowed = await panel(id, 'allow-local-trial');
      if (!allowed.ok) throw Error('Local trial model was not offered.');
      const until = Date.now() + 120000;
      let run: RunRecord | null | undefined;
      while (Date.now() < until) {
        await sleep(350);
        const scope = (await chrome.storage.session.get('nb.scope'))['nb.scope'] as
          { tabs: Record<string, { conversationId: string }> } | undefined;
        const conversation = scope?.tabs[id]?.conversationId;
        if (conversation) run = await getRun(conversation);
        if (run && run.status !== 'running') break;
      }
      if (!run) throw Error('No recorded run.');
      const capture = async (tab: number) => {
        await chrome.tabs.update(tab, { active: true });
        await sleep(750);
        return chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });
      };
      const answer = await capture(view.id!);
      const state = await panel(id, 'read');
      if (run.status === 'running' || run.status === 'awaiting_user')
        await panel(id, 'click', { label: 'Stop' }).catch(() => undefined);
      const pages = [];
      for (const tab of (await chrome.tabs.query({ windowId: view.windowId }))
        .filter(t => t.id && !original.has(t.id) && t.url?.startsWith('https://'))
        .slice(0, 4)) {
        pages.push({ origin: new URL(tab.url!).origin, title: tab.title, image: await capture(tab.id!) });
      }
      return {
        status: run.status,
        reportedOutcome: run.outcome,
        turns: run.turns,
        answer,
        transcript: state.transcript.slice(-2200),
        pages,
        grading: 'independent review required',
      };
    } finally {
      await chrome.tabs.remove([id, view.id!]).catch(() => undefined);
      await chrome.storage.local.remove(['nb.settings', 'nb.providers']);
      await chrome.storage.local.set(old);
    }
  },
});
