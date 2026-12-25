// LumaTrail. One in-memory transport per approved run. Never serialize a grant or a raw endpoint.
import { bedrockEndpoint, bedrockRegion, openAICompatibleBaseUrl } from '@src/llm';
import { privateFetch } from '@src/llm/private-fetch';
import type { ProviderConfig } from '@src/store/settings';

export const GRANT_MS = 30 * 60_000;
export type Scope = Pick<ProviderConfig, 'id' | 'kind' | 'baseUrl'> & { model: string; screenshots: boolean };
export type Consent = {
  signal: AbortSignal;
  screenshots: boolean;
  ask: (details: { origin: string; model: string; screenshots: boolean }) => Promise<boolean>;
};

function endpoint(scope: Scope): URL {
  const { kind, baseUrl } = scope;
  let address: string | undefined;
  if (kind === 'bedrock') {
    const region = bedrockRegion(baseUrl);
    if (region) address = bedrockEndpoint('bedrock-runtime', region);
  } else if (kind === 'openai' || kind === 'anthropic' || kind === 'gemini') {
    address =
      baseUrl ||
      {
        openai: 'https://api.openai.com/v1',
        anthropic: 'https://api.anthropic.com/v1',
        gemini: 'https://generativelanguage.googleapis.com/v1beta',
      }[kind];
  } else address = openAICompatibleBaseUrl(kind, baseUrl);
  const url = address && URL.canParse(address) ? new URL(address) : undefined;
  if (
    !url ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
  )
    throw Error('Use an HTTPS model endpoint or a local loopback server, without credentials, query or fragment.');
  return url;
}

export async function authorizeTransport(
  scope: Scope,
  consent: Consent,
  current: () => Promise<Scope | undefined>,
  send: typeof fetch = globalThis.fetch,
): Promise<typeof fetch> {
  const url = endpoint(scope);
  const base = url.pathname.replace(/\/+$/, '');
  const metadata =
    scope.kind === 'ollama' || scope.kind === 'lmstudio'
      ? ['/api/ps', '/api/show', '/api/v0/models'].map(path => base.replace(/\/v1$/, '') + path)
      : [];
  const { signal } = consent;
  signal.throwIfAborted();
  if ((await consent.ask({ origin: url.origin, model: scope.model, screenshots: scope.screenshots })) !== true)
    throw Error('Model access declined. No conversation was sent for this request.');
  signal.throwIfAborted();
  const until = Date.now() + GRANT_MS;
  const check = async () => {
    const active = await current();
    signal.throwIfAborted();
    if (
      Date.now() >= until ||
      !active ||
      active.kind !== scope.kind ||
      active.id !== scope.id ||
      active.model !== scope.model ||
      active.baseUrl !== scope.baseUrl ||
      active.screenshots !== scope.screenshots
    )
      throw Error('Model permission expired or settings changed. Start a new run to review access.');
  };
  await check();
  const transport = privateFetch(send);
  return async (input, init) => {
    const target = new URL(input instanceof Request ? input.url : String(input));
    if (
      target.origin !== url.origin ||
      target.username ||
      target.password ||
      !(target.pathname.startsWith(base + '/') || metadata.includes(target.pathname))
    )
      throw Error('The request is outside the approved model endpoint.');
    await check();
    const original = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    return transport(input, { ...init, signal: original ? AbortSignal.any([signal, original]) : signal });
  };
}
