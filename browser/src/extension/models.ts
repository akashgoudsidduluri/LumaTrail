// Modified by LumaTrail. See public/NOTICE.txt.
// Resolves a conversation's live model and effort to a callable model and its profile, from the stored providers and
// keys. The key leaves storage only to build the provider client.
import { createModel, detectContext, makePair, resolveProfile } from '@src/llm';
import {
  type ProviderConfig,
  type Settings,
  capabilityOf,
  findModel,
  getLive,
  keysStorage,
  learnFacts,
  learnt,
  LOCAL_KINDS,
  providersStorage,
  settingsStorage,
  usableModel,
} from '@src/store/settings';
import { authorizeTransport } from './model-consent';
import type { Consent } from './model-consent';
import type { LivePair } from '@src/store/types';
import type { ResolvedModel } from '@src/agent/run';

export class ModelUnavailable extends Error {}

/**
 * The model and effort a run uses: the conversation's live pair, or one made from the settings when there is none. An
 * unavailable explicit selection must never silently change the recipient. Null when no model is
 * configured. The key is read first, so a pair written after the call does not reach it.
 */
export async function livePair(conversationId: string | null): Promise<LivePair | null> {
  const [stored, settings, providers] = await Promise.all([
    conversationId ? getLive(conversationId) : undefined,
    settingsStorage.get(),
    providersStorage.get(),
  ]);
  const selected = stored?.model ?? settings.defaultModel;
  const model = usableModel(providers, selected);
  if (selected && (model?.providerId !== selected.providerId || model?.model !== selected.model)) return null;
  if (!model) return null;
  if (stored) return { model, reasoning: stored.reasoning };
  return makePair(model, settings.reasoning, capabilityOf(providers, model));
}

/** Attachment intake must not contact a provider before consent. */
export async function acceptsImages(pair: LivePair | null): Promise<boolean> {
  const found = findModel(await providersStorage.get(), pair?.model);
  if (!found) return true;
  return resolveProfile({
    kind: found.provider.kind,
    modelName: found.model.name,
    baseUrl: found.provider.baseUrl,
    overrides: found.model.overrides,
    ...learnt(found.model),
  }).vision;
}

export async function resolveModel(pair: LivePair | null, consent: Consent): Promise<ResolvedModel> {
  if (!pair) throw new ModelUnavailable('No model is chosen. Add one in Settings → Providers.');
  const ref = pair.model;
  const providers = await providersStorage.get();
  const found = findModel(providers, ref);
  if (!found) throw new ModelUnavailable(`The model ${ref.model} is no longer configured. Choose another one.`);
  if (found.model.noToolCalling) {
    throw new ModelUnavailable(`${ref.model} did not pass the tool-calling test and cannot run the agent.`);
  }
  const { id, kind, baseUrl } = found.provider;
  const transport = await authorizeTransport(
    { id, kind, baseUrl, model: ref.model, screenshots: consent.screenshots },
    consent,
    async () => {
      const data = await chrome.storage.local.get<{ 'nb.providers': ProviderConfig[]; 'nb.settings': Settings }>([
        'nb.providers',
        'nb.settings',
      ]);
      const active = findModel(data['nb.providers'] ?? [], ref);
      if (!active || active.model.noToolCalling) return;
      return {
        id: active.provider.id,
        kind: active.provider.kind,
        baseUrl: active.provider.baseUrl,
        model: active.model.name,
        screenshots: data['nb.settings']?.allowModelScreenshots === true,
      };
    },
  );
  const keys = await keysStorage.get();
  // Ollama and LM Studio are asked again at the start of each run: the window a server loads can change. A server that
  // answers and has not loaded the model clears the loaded mark, so an old loaded number never raises the window; a slow
  // or silent server keeps what was found before.
  let { detectedContext, detectedLoaded } = found.model;
  if (found.provider.kind === 'ollama' || found.provider.kind === 'lmstudio') {
    const spec = { kind: found.provider.kind, modelName: found.model.name, baseUrl: found.provider.baseUrl };
    const fresh = await Promise.race([
      detectContext(spec, transport),
      new Promise<undefined>(resolve => setTimeout(() => resolve(undefined), 2_000)),
    ]);
    const window = fresh?.window ?? detectedContext;
    if (fresh && (window !== detectedContext || fresh.loaded !== !!detectedLoaded)) {
      detectedContext = window;
      detectedLoaded = fresh.loaded;
      const detected = { detectedContext: window, detectedLoaded: fresh.loaded };
      // Stored only while the provider still has the address that was asked: a change of address clears what was learnt
      // about the old server.
      await providersStorage.set(list =>
        list.map(p =>
          p.id === found.provider.id && (p.baseUrl ?? '') === (found.provider.baseUrl ?? '')
            ? { ...p, models: p.models.map(m => (m.name === found.model.name ? { ...m, ...detected } : m)) }
            : p,
        ),
      );
    }
  }
  const profile = resolveProfile({
    kind: found.provider.kind,
    modelName: found.model.name,
    baseUrl: found.provider.baseUrl,
    overrides: found.model.overrides,
    detectedContext,
    detectedLoaded,
    ...learnt(found.model),
  });
  const chat = createModel(
    {
      kind: found.provider.kind,
      modelName: found.model.name,
      apiKey: keys[found.provider.id],
      baseUrl: found.provider.baseUrl,
      maxOutputTokens: profile.maxOutput,
      // Ollama and LM Studio take one request at a time by default; more wait in the extension, not on the server.
      ...(LOCAL_KINDS.has(found.provider.kind) ? { maxConcurrent: 1 } : {}),
    },
    { fetch: transport },
  );
  const learn = (facts: Parameters<NonNullable<ResolvedModel['learn']>>[0]) =>
    void learnFacts(found.provider.id, found.provider.baseUrl, found.model.name, facts);
  return { ref, chat, profile, reasoning: pair.reasoning, learn };
}
