// A single public push monitor. No credentials, model calls or background tab access.
import { publicUrl, readPublic, type Permit } from './read';
export const watchKey = 'lt.publicPush';
export const hour = 3600000;
export type Watch = {
  id: string;
  repo: string;
  created: number;
  last: number;
  push: string;
  attempts: number;
  changed?: number;
  failed?: boolean;
};
export function startWatch(repo: string, push: string, now = Date.now()): Watch {
  publicUrl(repo);
  if (!push || !Number.isFinite(Date.parse(push))) throw Error('No baseline');
  return { id: crypto.randomUUID(), repo, created: now, last: now, push, attempts: 0 };
}
export function active(w: Watch, now: number) {
  return (
    w.created <= now &&
    now < w.created + 24 * hour &&
    Number.isInteger(w.attempts) &&
    w.attempts >= 0 &&
    w.attempts < 23
  );
}
export async function sample(w: Watch, now: number, permit: Permit, signal: AbortSignal): Promise<Watch> {
  if (!active(w, now) || !Number.isFinite(w.last) || w.last < w.created || now - w.last < hour) return w;
  const next = { ...w, attempts: w.attempts + 1, last: now };
  try {
    const data = await readPublic(w.repo, permit, signal);
    const push = data.push;
    if (!Number.isFinite(Date.parse(push))) throw Error('Missing timestamp');
    return { ...next, push, failed: false, ...(push !== w.push ? { changed: now } : {}) };
  } catch {
    return { ...next, failed: true };
  }
}
export async function currentWatch(): Promise<Watch | undefined> {
  return (await chrome.storage.local.get(watchKey))[watchKey] as Watch | undefined;
}
export async function writeWatch(value?: Watch, expectedId?: string) {
  await navigator.locks.request(watchKey, async () => {
    if (expectedId && (await currentWatch())?.id !== expectedId) return;
    if (value) await chrome.storage.local.set({ [watchKey]: value });
    else await chrome.storage.local.remove(watchKey);
  });
}
