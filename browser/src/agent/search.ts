// LumaTrail. Search is an explicit user setting. Only the normal browser layer can send a query.
import type { Result } from '@src/browser-control';
import type { SearchEngine } from '@src/store/types';
import type { AgentTool } from './tools';
import type { LayerPort } from './ports';

const engines = {
  Bing: 'https://www.bing.com/search',
  DuckDuckGo: 'https://duckduckgo.com/',
  Google: 'https://www.google.com/search',
} satisfies Record<SearchEngine, string>;

export function validEngine(name: unknown): name is SearchEngine {
  return typeof name === 'string' && Object.hasOwn(engines, name);
}

export const SEARCH_TOOL: AgentTool = {
  name: 'web_search',
  source: 'agent',
  group: 'acting',
  description: 'Search the web in the current tab for public terms only. Inspect the source before citing.',
  parameters: {
    type: 'object',
    additionalProperties: false,
    required: ['query'],
    properties: {
      query: { type: 'string', minLength: 1, maxLength: 180 },
      tabId: { type: 'integer', minimum: 0 },
    },
  },
};

export async function searchWeb(
  layer: LayerPort,
  args: Record<string, unknown>,
  engine: SearchEngine | undefined,
  signal: AbortSignal,
): Promise<Result> {
  const refuse = (text: string): Result => ({ ok: false, text: 'No search sent. ' + text });
  if (!validEngine(engine) || signal.aborted) return refuse('Search is disabled or the engine changed.');
  const q = typeof args.query === 'string' ? args.query.trim() : '';
  const tab = args.tabId;
  if (
    !q ||
    q.length > 180 ||
    /[\p{Cc}\p{Cf}]/u.test(q) ||
    (tab !== undefined && (typeof tab !== 'number' || !Number.isSafeInteger(tab) || tab < 0)) ||
    Object.keys(args).some(k => k !== 'query' && k !== 'tabId')
  )
    return refuse('Use a short public query and an optional tab ID.');
  if (/@|:\/\/|\b(?:password|api[ _-]?key|bearer|access[ _-]?token|otp)\s*[:= ]\s*\S+|\d{9,}/i.test(q))
    return refuse('Keep personal data, private links and credentials out of searches.');
  const url = new URL(engines[engine]);
  url.searchParams.set('q', q);
  const navigation = await layer.call(
    'navigate',
    { url: url.href, ...(tab !== undefined ? { tabId: tab } : {}), observe: 'full' },
    signal,
  );
  const page = navigation.page;
  if (
    !navigation.ok ||
    !page ||
    navigation.pageError ||
    navigation.pending?.length ||
    signal.aborted ||
    !URL.canParse(page.url) ||
    new URL(page.url).origin !== url.origin
  )
    return navigation;
  const links = await layer
    .call('find', { role: 'link', rank: q, limit: 12, tabId: page.tabId }, signal)
    .catch(() => null);
  if (!links?.ok || links.pending?.length || links.pageError || !Array.isArray(links.data) || !links.data.length)
    return navigation;
  return {
    ...navigation,
    text: 'Search via ' + engine + ' · ranked links, verify each destination.\n' + links.text + '\n' + navigation.text,
  };
}
