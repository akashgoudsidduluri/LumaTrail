// LumaTrail. Only expose an origin, never credentials or query strings.
import type { ProviderConfig } from '@src/store/settings';
const defaults = {
  'openai-compatible': 'Custom endpoint',
  openai: 'https://api.openai.com',
  anthropic: 'https://api.anthropic.com',
  gemini: 'https://generativelanguage.googleapis.com',
  openrouter: 'https://openrouter.ai',
  lmstudio: 'http://localhost:1234',
  ollama: 'http://localhost:11434',
  bedrock: 'Amazon Bedrock',
};
export function recipient(provider?: Pick<ProviderConfig, 'kind' | 'baseUrl'>): string {
  if (!provider) return '—';
  const url = provider.baseUrl?.trim();
  if (!url || provider.kind === 'bedrock' || provider.kind === 'openrouter') return defaults[provider.kind];
  try {
    const parsed = new URL(url);
    if (['http:', 'https:'].includes(parsed.protocol)) return parsed.origin;
  } catch {
    /* Do not echo rejected inputs. */
  }
  return 'Invalid endpoint';
}
