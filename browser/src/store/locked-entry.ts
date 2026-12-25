// Options-only storage. One passphrase per entry, no unlocked key cache.
export interface Login {
  origin: string;
  username: string;
  password: string;
}
export interface Envelope {
  version: 1;
  id: string;
  salt: string;
  iv: string;
  body: string;
}
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const decode = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const utf8 = new TextEncoder();
async function derive(phrase: string, salt: Uint8Array<ArrayBuffer>) {
  if (phrase.length < 16 || !phrase.trim() || salt.length !== 16) throw Error('Invalid key input');
  const source = await crypto.subtle.importKey('raw', utf8.encode(phrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    source,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
function params(id: string, iv: Uint8Array<ArrayBuffer>) {
  if (iv.length !== 12) throw Error('Invalid nonce');
  return { name: 'AES-GCM', iv, additionalData: utf8.encode('LumaTrail/login/v1/' + id) };
}
function validate(value: Login) {
  const u = new URL(value.origin);
  if (
    u.protocol !== 'https:' ||
    u.origin !== value.origin ||
    typeof value.username !== 'string' ||
    typeof value.password !== 'string' ||
    !value.username.trim() ||
    !value.password
  )
    throw Error('Invalid login');
  return value;
}
export async function lockLogin(login: Login, phrase: string): Promise<Envelope> {
  const raw = utf8.encode(JSON.stringify(validate(login)));
  if (raw.length > 16000 || phrase === login.password) throw Error('Invalid entry');
  const id = crypto.randomUUID(),
    salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(params(id, iv), await derive(phrase, salt), raw);
  return { id, version: 1, salt: encode(salt), iv: encode(iv), body: encode(new Uint8Array(body)) };
}
export async function unlockLogin(e: Envelope, phrase: string): Promise<Login> {
  if (e.version !== 1 || e.body.length > 22000) throw Error('Invalid record');
  const bytes = await crypto.subtle.decrypt(
    params(e.id, decode(e.iv)),
    await derive(phrase, decode(e.salt)),
    decode(e.body),
  );
  return validate(JSON.parse(new TextDecoder().decode(bytes)));
}
