// Fixed destinations only. Provider data is rendered as text in Settings, never as tool instructions.
import { seal, unseal, type Envelope } from '../store/locked-entry';

export const services = {
  gmail: {
    name: 'Gmail',
    scope: 'https://www.googleapis.com/auth/gmail.metadata',
    url: 'https://gmail.googleapis.com/gmail/v1/users/me/labels?fields=labels(name,type)',
    purpose: 'List up to five label names. Google grants broader access to message metadata.',
  },
  drive: {
    name: 'Google Drive',
    scope: 'https://www.googleapis.com/auth/drive.metadata.readonly',
    url: 'https://www.googleapis.com/drive/v3/files?pageSize=5&orderBy=modifiedTime%20desc&q=trashed%3Dfalse&fields=files(name,modifiedTime)',
    purpose: 'List up to five recently changed file names and dates. Google grants metadata access across your Drive.',
  },
  github: {
    name: 'GitHub',
    scope: 'read:user',
    url: 'https://api.github.com/user/repos?visibility=public&sort=updated&per_page=5',
    purpose: 'List up to five public repositories. GitHub also grants profile read access.',
  },
} as const;
export type Service = keyof typeof services;
export const ids = Object.keys(services) as Service[];
export const lifetime = 30 * 60000;
export const key = (id: Service) => 'lt.connector.' + id;
export type Credential = { token: string; scopes: string[]; expiresIn?: number };
export type Permit = (url: string) => Promise<void>;
export function exact(id: Service, c: Credential) {
  if (
    !c ||
    typeof c.token !== 'string' ||
    !/^[\x21-\x7e]{8,8192}$/.test(c.token) ||
    !Array.isArray(c.scopes) ||
    c.scopes.length !== 1 ||
    c.scopes[0] !== services[id].scope
  )
    throw Error('Unexpected grant');
}
export interface Stored {
  entry: Envelope;
  until: number;
}
export async function protect(id: Service, client: string, c: Credential, phrase: string): Promise<Stored> {
  exact(id, c);
  if (!client || !Number.isFinite(c.expiresIn ?? 1800) || (c.expiresIn ?? 1800) <= 0) throw Error('Invalid grant');
  const start = Date.now(),
    until = start + Math.min(lifetime, (c.expiresIn ?? 1800) * 1000);
  const entry = await seal(key(id), { ...c, id, client, start, until }, phrase);
  return { entry, until };
}
export function cleanName(v: unknown): string {
  if (typeof v !== 'string' || !v.trim()) throw Error('Invalid response');
  return v.replace(/[\p{Cc}\p{Cf}]/gu, ' ').slice(0, 150);
}
export function summarize(id: Service, value: unknown): string[] {
  const obj = value as Record<string, unknown>;
  const rows = id === 'github' ? value : obj?.[id === 'gmail' ? 'labels' : 'files'];
  if (!Array.isArray(rows)) throw Error('Invalid response');
  return rows.slice(0, 5).map(r => {
    if (id === 'github') {
      if (r.private !== false) throw Error('Unexpected visibility');
      return cleanName(r.full_name);
    }
    if (id === 'gmail') return cleanName(r.name);
    return cleanName(r.name) + ' · ' + cleanName(r.modifiedTime).slice(0, 10);
  });
}
export async function readOnce(
  id: Service,
  client: string,
  record: Stored,
  phrase: string,
  approved: boolean,
  permit: Permit,
  signal: AbortSignal,
) {
  if (!approved || signal.aborted || !client || !(record.until > Date.now())) throw Error('No consent');
  const c = (await unseal(key(id), record.entry, phrase)) as Credential & {
    id: string;
    client: string;
    start: number;
    until: number;
  };
  exact(id, c);
  const url = services[id].url;
  await permit(url);
  const now = Date.now();
  if (
    signal.aborted ||
    c.id !== id ||
    c.client !== client ||
    c.until !== record.until ||
    !Number.isFinite(c.start) ||
    c.start > now ||
    !(c.until > now && c.until <= c.start + lifetime)
  )
    throw Error('Expired or changed');
  const response = await fetch(url, {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/json' },
    ...strict(signal),
  });
  if (!response.ok) throw Error('Read failed');
  return summarize(id, await response.json());
}
export function strict(signal: AbortSignal): RequestInit {
  return {
    redirect: 'error',
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  };
}
export function publicUrl(repo: string) {
  if (!/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(repo) || /\/\.{1,2}$/.test(repo))
    throw Error('Expected owner/repository');
  return 'https://api.github.com/repos/' + repo;
}
export async function readPublic(repo: string, permit: Permit, signal: AbortSignal) {
  const url = publicUrl(repo);
  await permit(url);
  const response = await fetch(url, { method: 'GET', ...strict(signal) });
  if (!response.ok) throw Error('Unavailable');
  const row = await response.json();
  if (row.private !== false || cleanName(row.full_name).toLowerCase() !== repo.toLowerCase())
    throw Error('Unexpected repository');
  const push = cleanName(row.pushed_at);
  if (!Number.isFinite(Date.parse(push))) throw Error('Invalid push timestamp');
  return { name: cleanName(row.full_name), branch: cleanName(row.default_branch), push };
}
