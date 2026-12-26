import { useEffect, useRef, useState } from 'react';
import { permit } from '../connectors/permit';
import { active, currentWatch, startWatch, watchKey, writeWatch, type Watch } from '../connectors/watch';
import { github, google } from '../connectors/oauth';
import { ids, key, protect, readOnce, readPublic, services, type Service, type Stored } from '../connectors/read';
import { SettingsCard } from './SettingsCard';

const field = 'min-w-0 rounded-lg border border-nb-border bg-nb-bg px-3 py-2';
const button = 'self-start rounded-lg bg-nb-accent px-4 py-2 font-medium text-white disabled:opacity-50';
function Results({ rows }: { rows: string[] }) {
  return (
    <ul aria-live="polite" className="divide-y divide-nb-border">
      {rows.map((row, i) => (
        <li key={i} className="break-words py-2 text-sm">
          {row}
        </li>
      ))}
    </ul>
  );
}
function PublicCheck() {
  const [rows, show] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [baseline, setBaseline] = useState<{ name: string; push: string }>();
  const [watch, setWatch] = useState<Watch>();
  useEffect(() => {
    const refresh = () => void currentWatch().then(setWatch);
    const onChange = (c: Record<string, unknown>, a: string) => {
      if (a === 'local' && c[watchKey]) refresh();
    };
    chrome.storage.onChanged.addListener(onChange);
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => {
      clearInterval(timer);
      chrome.storage.onChanged.removeListener(onChange);
    };
  }, []);
  const controller = useRef<AbortController>();
  useEffect(() => () => controller.current?.abort(), []);
  return (
    <SettingsCard
      title="Public repository"
      description="Send just an owner and repository name to api.github.com without signing in.">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={async e => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          show([]);
          const repo = String(new FormData(e.currentTarget).get('repo')).trim();
          controller.current = new AbortController();
          try {
            const data = await readPublic(repo, permit, controller.current.signal);
            setBaseline(data);
            show([data.name, 'Default branch · ' + data.branch, 'Last push · ' + data.push]);
          } catch {
            show([
              'Unable to verify that public repository. Check the name, site permissions and GitHub availability.',
            ]);
          } finally {
            setBusy(false);
          }
        }}>
        <input
          className={field + ' flex-1'}
          name="repo"
          aria-label="Owner and repository"
          required
          maxLength={140}
          placeholder="owner/repository"
          disabled={busy}
          onChange={() => show([])}
        />
        <button className={button} disabled={busy}>
          {busy ? 'Reading…' : 'Check repository'}
        </button>
      </form>
      <Results rows={rows} />
      {watch ? (
        <div className="mt-3 rounded-lg border border-nb-border p-3 text-sm">
          <p className="font-medium">
            {watch.repo} · {active(watch, Date.now()) ? 'Watching hourly' : 'Watch ended'}
          </p>
          <p>
            Last check {new Date(watch.last).toLocaleString()} · {watch.attempts} scheduled checks
          </p>
          <p>Last known push {watch.push}</p>
          {watch.changed && <p>Change detected {new Date(watch.changed).toLocaleString()}</p>}
          {watch.failed && <p>Latest check failed or was blocked. Showing the last verified result.</p>}
          <button className="mt-2 underline" onClick={() => void writeWatch(undefined, watch.id)}>
            Stop and delete watch
          </button>
        </div>
      ) : baseline && rows.length === 3 ? (
        <div className="mt-2 text-sm">
          <p>
            Optional watch sends this public repository name to api.github.com hourly for up to 24 hours while Chrome
            runs. Changes and failed checks appear in Alerts and, if allowed, desktop notifications. No account or model
            access.
          </p>
          <button className={field + ' mt-2'} onClick={() => void writeWatch(startWatch(baseline.name, baseline.push))}>
            Watch pushes for 24 hours
          </button>
        </div>
      ) : null}
    </SettingsCard>
  );
}
function Account({ id }: { id: Service }) {
  const service = services[id];
  const storageKey = key(id);
  const [record, setRecord] = useState<Stored>();
  const [ready, setReady] = useState(false);
  const [code, show] = useState('');
  const [rows, display] = useState<string[]>([]);
  const [message, say] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const task = useRef<AbortController>();
  const client = chrome.runtime.getManifest().oauth2?.client_id ?? '';
  const enabled = id === 'github' || !!client;
  useEffect(() => {
    let live = true;
    const refresh = async () => {
      const obj = await chrome.storage.session.get(storageKey);
      if (live) {
        setRecord(obj[storageKey] as Stored | undefined);
        setReady(true);
      }
    };
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'session' && (storageKey in changes || 'lt.reset' in changes)) {
        task.current?.abort();
        display([]);
        show('');
        say('');
        form.current?.reset();
        void refresh();
      }
    };
    const hide = () => {
      if (document.hidden) {
        display([]);
        form.current?.reset();
      }
    };
    document.addEventListener('visibilitychange', hide);
    chrome.storage.onChanged.addListener(changed);
    void refresh();
    return () => {
      live = false;
      task.current?.abort();
      chrome.storage.onChanged.removeListener(changed);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [storageKey]);
  useEffect(() => {
    if (!record) return undefined;
    const timer = setTimeout(
      () => {
        void chrome.storage.session.remove(storageKey);
      },
      Math.max(0, record.until - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [record, storageKey]);
  return (
    <SettingsCard title={service.name} description={service.purpose} className="flex flex-col gap-3">
      <code className="break-all text-sm text-nb-muted">{service.scope}</code>
      {!enabled ? (
        <p className="text-sm">Setup required. Build with a Google Chrome extension client ID for this extension.</p>
      ) : (
        <>
          <p className="text-sm">
            {record
              ? 'Locked · expires at ' +
                new Date(record.until).toLocaleTimeString() +
                ' · local access expires automatically.'
              : 'No local grant'}
          </p>
          <form
            className="flex flex-col gap-3"
            ref={form}
            autoComplete="off"
            onSubmit={async e => {
              e.preventDefault();
              if (busy || !ready || !enabled) return;
              const data = new FormData(e.currentTarget);
              const approved = data.has('approve');
              if (!approved) return;
              const phrase = String(data.get('phrase'));
              const clientId = id === 'github' ? String(data.get('client')).trim() : client;
              if (!record && phrase !== data.get('repeat')) {
                say('Passphrases differ.');
                return;
              }
              e.currentTarget.reset();
              const op = new AbortController();
              task.current = op;
              const signal = op.signal;
              setBusy(true);
              display([]);
              say('');
              try {
                await permit(service.url);
                await permit(id === 'github' ? 'https://github.com' : 'https://accounts.google.com');
                signal.throwIfAborted();
                if (record) {
                  const result = await readOnce(id, clientId, record, phrase, approved, permit, signal);
                  if (!signal.aborted && !document.hidden) display(result.length ? result : ['No matching entries.']);
                } else {
                  const auth =
                    id === 'github' ? await github(clientId, show, permit, signal) : await google(id, signal);
                  signal.throwIfAborted();
                  const stored = await protect(id, clientId, auth, phrase);
                  signal.throwIfAborted();
                  await chrome.storage.session.set({ [storageKey]: stored });
                }
              } catch {
                say(
                  signal.aborted
                    ? 'Cancelled.'
                    : 'Request failed. Check client setup, exact permissions, expiry and passphrase. No fallback was attempted.',
                );
              } finally {
                setBusy(false);
                show('');
              }
            }}>
            <fieldset className="flex flex-col gap-2" disabled={busy || !ready}>
              {id === 'github' && (
                <input
                  className={field}
                  name="client"
                  required
                  placeholder="Your GitHub OAuth app client ID"
                  aria-label="Public GitHub client ID"
                  minLength={8}
                  maxLength={100}
                />
              )}
              <input
                className={field}
                type="password"
                name="phrase"
                required
                autoComplete="new-password"
                minLength={16}
                maxLength={512}
                placeholder="Local vault passphrase · 16+ characters"
              />
              {!record && (
                <input
                  className={field}
                  type="password"
                  name="repeat"
                  required
                  autoComplete="new-password"
                  maxLength={512}
                  placeholder="Repeat vault passphrase"
                />
              )}
              <label className="text-sm">
                <input type="checkbox" name="approve" required />{' '}
                {record
                  ? 'Allow one read from ' + new URL(service.url).hostname
                  : 'Authorize ' + service.name + ' and keep an encrypted token for up to 30 minutes'}
              </label>
              <button className={button}>
                {busy ? 'Waiting…' : record ? 'Unlock and read once' : 'Connect ' + service.name}
              </button>
            </fieldset>
          </form>
          {code && (
            <p>
              Use code <strong>{code}</strong> at{' '}
              <a className="underline" href="https://github.com/login/device" target="_blank" rel="noreferrer">
                github.com/login/device
              </a>
              . Approve only your own app.
            </p>
          )}
          {busy && (
            <button className="self-start underline" onClick={() => task.current?.abort()}>
              Cancel
            </button>
          )}
          {record && (
            <button
              className="self-start underline"
              onClick={() => {
                task.current?.abort();
                void chrome.storage.session.remove(storageKey);
              }}>
              Disconnect locally
            </button>
          )}
          {message && (
            <p role="status" className="text-sm">
              {message}
            </p>
          )}
          <Results rows={rows} />
        </>
      )}
    </SettingsCard>
  );
}
export function Connectors() {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-2xl font-semibold">Read-only connectors</h2>
      <p>
        Results stay in this view. No model access or background account reads. Use test accounts with this experimental
        build. Local disconnect removes the encrypted session token. Revoke app access separately in your provider
        settings.
      </p>
      <PublicCheck />
      {ids.map(id => (
        <Account id={id} key={id} />
      ))}
    </div>
  );
}
