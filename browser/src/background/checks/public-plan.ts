// Opt-in network integration test with a fixed script and a real public reference.
// No credentials, private tabs, real model or form actions are needed.
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';

defineCheck({
  name: 'public-plan',
  title: 'Public Python reference with a scripted plan',
  description: 'Visits docs.python.org and checks the quoted passage in a two-step plan.',
  async run(args) {
    if (args.publicDocs !== true) throw Error('This test needs explicit publicDocs opt-in.');
    await seedFixtureModel();
    const url = 'https://docs.python.org/3/library/pathlib.html';
    const tab = await chrome.tabs.create({ url, active: false });
    const id = tab.id!;
    let view: chrome.tabs.Tab | undefined;
    try {
      const page = await waitForLoad(id, 20000);
      if (page.url !== url || !page.title?.includes('pathlib'))
        throw Error('Reference unavailable or redirected. ' + page.title);
      view = await chrome.tabs.create({ url: chrome.runtime.getURL('/sidepanel.html#tab=' + id), active: true });
      await waitForLoad(view.id!);
      await sleep(700);
      const advance = { name: 'plan', input: { action: 'advance' } };
      await scriptReplies([
        {
          toolCalls: [
            {
              name: 'plan',
              input: {
                action: 'start',
                steps: [
                  { goal: 'Find the path class definitions', check: 'inspect', tabId: id },
                  { goal: 'Check which classes support I/O', check: 'confirm', tabId: id },
                ],
              },
            },
            {
              name: 'read',
              input: { focus: 'pure paths concrete paths computational operations without I/O', tabId: id },
            },
          ],
        },
        { delayMs: 3000, toolCalls: [advance, { name: 'wait', input: { text: 'provide I/O operations', tabId: id } }] },
      ]);
      await panel(id, 'type-send', { text: 'Compare pure and concrete paths in Python. Cite the definition.' });
      // Choose an actual citation from the latest tool output while the second reply is pending.
      let source: string | undefined;
      for (let i = 0; i < 120; i++) {
        await sleep(150);
        const requests = (await (await fetch(FIXTURE_ORIGIN + '/__llm/requests')).json()) as {
          messages: { role: string; content: unknown }[];
        }[];
        if (requests.length < 2) continue;
        const evidence = JSON.stringify(requests[1].messages.filter(m => m.role === 'tool'));
        const hit = evidence
          .split(/(?=\[\[cite:)/)
          .find(
            block =>
              block.startsWith('[[cite:') && block.includes('without I/O') && block.includes('provide I/O operations'),
          );
        source = hit?.match(/^\[\[cite:[a-f0-9]{8}-\d{1,2}\]\]/)?.[0];
        if (!source) throw Error('Missing definition in focused excerpts.');
        break;
      }
      if (!source) throw Error('No focused read returned.');
      const summary = 'Pure paths handle computations without I/O. Concrete paths also support filesystem I/O. ';
      await scriptReplies([
        { toolCalls: [advance, { name: 'done', input: { outcome: 'success', summary: summary + source } }] },
      ]);
      const result = await waitForText(id, 'Source excerpts', 15000);
      if (
        !['2 / 2', 'https://docs.python.org', 'computational operations without I/O', 'provide I/O operations'].every(
          t => result.body.includes(t),
        )
      )
        throw Error('The plan or citation did not render completely.');
      await sleep(450);
      return { url, verified: true, image: await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' }) };
    } finally {
      if (view?.id) await chrome.tabs.remove(view.id).catch(() => undefined);
      await chrome.tabs.remove(id).catch(() => undefined);
    }
  },
});
