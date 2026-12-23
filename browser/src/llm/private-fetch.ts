// LumaTrail. A redirect must not forward a model request or voice recording.
export function privateFetch(transport: typeof fetch = globalThis.fetch): typeof fetch {
  return (input, init) =>
    transport(input, { ...init, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' });
}
