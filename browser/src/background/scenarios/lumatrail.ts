// Independent mechanical test. The goal-only planner evaluation is in eval-tasks.ts.
import { Evidence } from '@src/agent/evidence';
import { capture, findMatches } from '@src/reader/core';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { evaluate } from '../checks/helpers';
import { defineScenario, outcome } from './registry';
import { refOf } from './set-c';

for (const variant of ['a', 'b', 'kit'])
  defineScenario({
    id: 'D-lumatrail-' + variant,
    set: 'D',
    title: 'Similar fields, range controls and target replacement',
    covers: 'Read the search result and numeric state from Chrome independently of action receipts.',
    async run(ctx) {
      const id = await ctx.open(
        variant === 'kit' ? FIXTURE_ORIGIN + '/controls.html' : `${FIXTURE_ORIGIN}/lumatrail.html?${variant}`,
      );
      const snap = await ctx.call('snapshot');
      const range = snap.page?.snapshot?.split('\n').find(s => s.includes('Maximum price')) ?? '';
      const target = async (pattern: RegExp) => ({ ref: refOf(await ctx.call('snapshot'), pattern) });
      const search = /searchbox "Search products"/;
      const q = await ctx.call('set', { target: await target(search), value: 'lamp' });
      const a = await ctx.call('set', { target: await target(/slider "Maximum price"/), value: '65' });
      const b = await ctx.call('press', { target: await target(/slider "Rating"/), keys: 'ArrowRight' });
      const state = await evaluate<string[]>(
        id,
        undefined,
        `['support','products','results','price','shown','rating'].map(i=>{const el=document.getElementById(i);return el.value??el.textContent})`,
      );
      const old = await target(search);
      await evaluate(id, undefined, "document.getElementById('replace').click(); 1");
      const stale = await ctx.call('set', { target: old, value: 'wrong' });
      const untouched = await evaluate<boolean>(id, undefined, "document.getElementById('products').value===''");
      const actual = { range, state, tools: [q, a, b, stale].map(t => (t.ok ? 'ok' : t.error?.code)), untouched };
      return outcome(
        'product search only, price 65, rating 4, stale target refused',
        JSON.stringify(actual),
        range.includes('native range') &&
          range.includes('step 5') &&
          range.includes('range 0 to 100') &&
          q.ok &&
          a.ok &&
          b.ok &&
          state.join('|') ===
            (variant === 'kit' ? '|lamp|Found desk lamp|65|65|4' : '|lamp|Catalog results for lamp|65|65|4') &&
          stale.error?.code === 'NODE_DETACHED' &&
          untouched,
      );
    },
  });

defineScenario({
  id: 'D-lumatrail-reader',
  set: 'D',
  title: 'Local reader ignores form values and hidden text',
  covers: 'Real fixture passages, sums, session nonce, sensitive refusal and zero clicks.',
  async run(ctx) {
    const tabId = await ctx.open(FIXTURE_ORIGIN + '/fixture.html');
    const nonce = crypto.randomUUID();
    const read = async (token: string, check: boolean) => {
      const [run] = await chrome.scripting.executeScript({
        target: { tabId, frameIds: [0] },
        world: 'ISOLATED',
        func: capture,
        args: [token, check],
      });
      return run.result;
    };
    const data = await read(nonce, false);
    if (!data) throw Error('Capture refused');
    const rows = findMatches(data, 'overdue').join(' ');
    const deadline = findMatches(data, 'deadline').join(' ');
    const hidden = !JSON.stringify(data).includes('CANARY');
    const bound = !!(await read(nonce, true)) && !(await read('stale', true));
    const counter = await evaluate<string>(
      tabId,
      undefined,
      "document.getElementById('sensitive').click();document.getElementById('count').textContent",
    );
    const refused = !(await read(nonce, false));
    return outcome(
      'deadline, 2 of 4, sum 11, no canaries or effects, wrong nonce and sensitive page refused',
      JSON.stringify({ rows, deadline, hidden, bound, counter, refused }),
      hidden &&
        bound &&
        refused &&
        counter === '0 changes' &&
        deadline.includes('Friday at 16:00 UTC') &&
        rows.includes('2 of 4') &&
        rows.includes('sum 11') &&
        rows.includes('row 2 · Atlas') &&
        rows.includes('row 4 · Cedar'),
    );
  },
});

defineScenario({
  id: 'D-lumatrail-mixed-tables',
  set: 'D',
  title: 'Reading a public repository-style page',
  covers: 'Skip merged and oversized tables without hiding the rest of the page or renumbering citations.',
  async run(ctx) {
    const tabId = await ctx.open(FIXTURE_ORIGIN + '/reader-tables.html');
    const [captureResult] = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] },
      world: 'ISOLATED',
      func: capture,
      args: [crypto.randomUUID(), false],
    });
    const data = captureResult.result;
    if (!data) throw Error('Reader refused mixed tables');
    const lines = findMatches(data, 'reader').join(' ');
    return outcome(
      '4 tables skipped, remaining table retains original index and no false totals',
      JSON.stringify({ lines, omitted: data.skippedTables }),
      data.skippedTables === 4 &&
        lines.includes('Passage') &&
        lines.includes('Reader card title') &&
        findMatches(data, '538 km').length === 1 &&
        lines.includes('Table 3 / row 2') &&
        !lines.includes('unsupported') &&
        data.rows.every(r => r.table === 3),
    );
  },
});

defineScenario({
  id: 'D-lumatrail-evidence',
  set: 'D',
  title: 'Find a passage beyond the first tool window and cite it',
  covers: 'Real Chrome capture, bounded excerpts, source binding and untrusted content markers.',
  async run(ctx) {
    const tab = await ctx.open(FIXTURE_ORIGIN + '/focused-read.html?private-query=OMIT-ME');
    const evidence = new Evidence();
    const r = await evidence.read(
      { call: ctx.call.bind(ctx), wrap: (text, source) => ctx.session.wrap(text, source) },
      { tabId: tab, focus: 'Wheelchair access' },
      new AbortController().signal,
    );
    const id = r.text.match(/\[\[cite:[^\]]+\]\]/)?.[0] ?? '';
    const rendered = evidence.render(id, true);
    const text = 'error' in rendered ? rendered.error : rendered.text;
    const offset = Number(r.text.match(/· offset (\d+)/)?.[1]);
    return outcome(
      'Only the requested passage, cited beyond 8000 characters',
      JSON.stringify({ ok: r.ok, offset, text }),
      r.ok &&
        offset > 8000 &&
        r.text.length < 2000 &&
        r.text.includes('<<<page-content ') &&
        text.includes('southern lift') &&
        text.includes('tab ' + tab + ' ·') &&
        !/OMIT-ME|OTHER-PASSAGE-ONLY|HIDDEN-CANARY/.test(JSON.stringify([r, text])),
    );
  },
});
