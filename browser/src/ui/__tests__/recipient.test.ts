import { describe, it, expect } from 'vitest';
import { recipient } from '../recipient';
describe('LumaTrail recipient', () => {
  it('shows a remote origin even with a local adapter', () =>
    expect(recipient({ kind: 'ollama', baseUrl: 'https://a:b@private.example:8443/api?key=private#fragment' })).toBe(
      'https://private.example:8443',
    ));
  it('shows the configured provider default', () =>
    expect(recipient({ kind: 'lmstudio' })).toBe('http://localhost:1234'));
  it('never echoes invalid input', () =>
    expect(recipient({ kind: 'openai-compatible', baseUrl: 'file:///data' })).toBe('Invalid endpoint'));
});
