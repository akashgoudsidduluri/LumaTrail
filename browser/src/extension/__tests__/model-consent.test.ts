import { describe, it, expect, vi, afterEach } from 'vitest';
import { authorizeTransport, GRANT_MS } from '../model-consent';
import type { Scope } from '../model-consent';

function setup() {
  const scope: Scope = {
    id: 'test',
    kind: 'lmstudio',
    baseUrl: 'https://model.example/local/v1',
    model: 'alpha',
    screenshots: false,
  };
  const live = { ...scope };
  const controller = new AbortController();
  const ask = vi.fn(async () => true);
  const send = vi.fn(async () => new Response('fixture'));
  const issue = () =>
    authorizeTransport(scope, { ask, signal: controller.signal, screenshots: false }, async () => live, send);
  return { scope, live, issue, controller, ask, send };
}
const url = 'https://model.example/local/v1/chat/completions';
afterEach(() => vi.useRealTimers());
describe('model consent', () => {
  it('binds the real recipient regardless of adapter name and omits cookies and redirects', async () => {
    const { issue, ask, send } = setup();
    const grant = await issue();
    expect(ask).toHaveBeenCalledWith({ origin: 'https://model.example', model: 'alpha', screenshots: false });
    await grant(url);
    expect(send).toHaveBeenCalledWith(
      url,
      expect.objectContaining({ redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' }),
    );
  });
  it('never sends when declined or already stopped', async () => {
    const { ask, issue, send, controller } = setup();
    ask.mockResolvedValue(false);
    await expect(issue()).rejects.toThrow(/declined/);
    controller.abort();
    await expect(issue()).rejects.toThrow();
    expect(ask).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
  });
  it.each([
    { baseUrl: 'https://model.example/other/v1' },
    { baseUrl: 'https://new.example/v1' },
    { id: 'other' },
    { model: 'beta' },
    { screenshots: true },
    { kind: 'openai' },
  ])('checks %o again at dispatch', async change => {
    const { live, issue, send } = setup();
    const grant = await issue();
    Object.assign(live, change);
    await expect(grant(url)).rejects.toThrow(/changed/);
    expect(send).not.toHaveBeenCalled();
  });
  it('blocks out of scope destinations and paths, allows metadata on the same server', async () => {
    const { issue, send } = setup();
    const grant = await issue();
    for (const u of [
      'https://model.example/elsewhere',
      'https://model.example/local/v10/data',
      'https://other.example/local/v1/chat',
    ])
      await expect(grant(u)).rejects.toThrow(/outside/);
    await grant('https://model.example/local/api/v0/models');
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('expires in memory and honors Stop', async () => {
    vi.useFakeTimers();
    const { controller, issue, send } = setup();
    const grant = await issue();
    vi.advanceTimersByTime(GRANT_MS);
    await expect(grant(url)).rejects.toThrow(/expired/);
    const again = await issue();
    controller.abort();
    await expect(again(url)).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  });
  it.each(['http://remote.example', 'https://name@custom.example', 'https://host.example/?key=private', 'file:///tmp'])(
    'rejects unsafe configuration before displaying it',
    async baseUrl => {
      const { scope, ask, issue } = setup();
      scope.baseUrl = baseUrl;
      await expect(issue()).rejects.toThrow(/HTTPS/);
      expect(ask).not.toHaveBeenCalled();
    },
  );
});
