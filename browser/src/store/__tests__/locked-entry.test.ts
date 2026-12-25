import { expect, it } from 'vitest';
import { lockLogin, unlockLogin } from '../locked-entry';
const login = { origin: 'https://example.test', username: 'user-marker', password: 'test-marker' };
const phrase = 'a long test phrase only';
it('protects all fields and authenticates record ID and ciphertext', async () => {
  const a = await lockLogin(login, phrase),
    b = await lockLogin(login, phrase);
  expect(a.iv).not.toBe(b.iv);
  expect(a.salt).not.toBe(b.salt);
  for (const x of Object.values(login)) expect(JSON.stringify(a)).not.toContain(x);
  expect(await unlockLogin(a, phrase)).toEqual(login);
  for (const e of [
    { ...a, id: b.id },
    { ...a, body: b.body },
  ])
    await expect(unlockLogin(e, phrase)).rejects.toThrow();
  await expect(unlockLogin(a, phrase + 'x')).rejects.toThrow();
}, 15000);
it('requires a bare secure origin and a separate long passphrase', async () => {
  for (const origin of ['http://example.test', 'https://a:b@example.test', 'https://example.test/path'])
    await expect(lockLogin({ ...login, origin }, phrase)).rejects.toThrow();
  await expect(lockLogin(login, 'short')).rejects.toThrow();
  await expect(lockLogin({ ...login, password: phrase }, phrase)).rejects.toThrow();
});
