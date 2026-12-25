import { services, exact, strict, type Credential, type Permit } from './read';
export async function google(id: 'gmail' | 'drive', signal: AbortSignal): Promise<Credential> {
  const response = await chrome.identity.getAuthToken({
    interactive: true,
    enableGranularPermissions: true,
    scopes: [services[id].scope],
  });
  if (!response.token) throw Error('No token');
  // The extension keeps only the encrypted, session-bound copy.
  await chrome.identity.removeCachedAuthToken({ token: response.token });
  signal.throwIfAborted();
  const credential = { token: response.token, scopes: response.grantedScopes ?? [] };
  exact(id, credential);
  return credential;
}
async function post(url: string, data: Record<string, string>, permit: Permit, signal: AbortSignal) {
  await permit(url);
  const res = await fetch(url, {
    ...strict(signal),
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: new URLSearchParams(data),
  });
  if (!res.ok) throw Error('OAuth unavailable');
  return res.json();
}
function delay(ms: number, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(handle);
      reject(Error('Cancelled'));
    };
    const handle = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, ms);
    signal.addEventListener('abort', stop, { once: true });
  });
}
export async function github(
  client: string,
  show: (code: string) => void,
  permit: Permit,
  signal: AbortSignal,
): Promise<Credential> {
  if (!/^[\w.-]{8,100}$/.test(client)) throw Error('Invalid client');
  const request = await post(
    'https://github.com/login/device/code',
    { client_id: client, scope: services.github.scope },
    permit,
    signal,
  );
  if (
    request.verification_uri !== 'https://github.com/login/device' ||
    typeof request.user_code !== 'string' ||
    !/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(request.user_code) ||
    typeof request.device_code !== 'string' ||
    !request.device_code ||
    !Number.isSafeInteger(request.expires_in) ||
    request.expires_in < 1 ||
    !Number.isSafeInteger(request.interval) ||
    request.interval < 1
  )
    throw Error('Invalid challenge');
  const deadline = Date.now() + Math.min(900, request.expires_in) * 1000;
  let interval = Math.max(5, request.interval);
  signal.throwIfAborted();
  show(request.user_code);
  while (Date.now() + interval * 1000 < deadline) {
    await delay(interval * 1000, signal);
    if (Date.now() >= deadline) break;
    const response = await post(
      'https://github.com/login/oauth/access_token',
      {
        client_id: client,
        device_code: request.device_code,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      },
      permit,
      signal,
    );
    if (response.error === 'authorization_pending') continue;
    if (response.error === 'slow_down') {
      interval += 5;
      continue;
    }
    if (response.error || response.token_type?.toLowerCase() !== 'bearer' || Date.now() >= deadline)
      throw Error('Authorization failed');
    const c = { token: response.access_token, scopes: [response.scope], expiresIn: response.expires_in };
    exact('github', c);
    return c;
  }
  throw Error('Device request expired');
}
