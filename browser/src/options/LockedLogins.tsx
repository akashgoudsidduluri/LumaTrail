import { useEffect, useRef, useState } from 'react';
import { lockLogin, unlockLogin, type Envelope, type Login } from '@src/store/locked-entry';
import { createStorage } from '@src/store/storage';
import { useStorage } from '@src/ui/hooks';
import { SettingsCard } from './SettingsCard';

const emptyEntries: Envelope[] = [];
const records = createStorage<Envelope[]>('lt.locked', [], { liveUpdate: true });
const field = 'min-w-0 rounded-lg border border-nb-border bg-nb-bg px-3 py-2';
export function LockedLogins() {
  const entries = useStorage(records, emptyEntries);
  const [open, setOpen] = useState<Login | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [choice, select] = useState('');
  const epoch = useRef(0);
  const form = useRef<HTMLFormElement>(null);
  const entry = entries.find(e => e.id === choice);
  function clear() {
    epoch.current++;
    setOpen(null);
    form.current?.reset();
  }
  useEffect(() => {
    const invalidate = (changes: Record<string, unknown>, area: string) => {
      if ((area === 'local' && changes['lt.locked']) || (area === 'session' && changes['lt.reset'])) clear();
    };
    chrome.storage.onChanged.addListener(invalidate);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      clear();
      chrome.storage.onChanged.removeListener(invalidate);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
    };
  }, []);
  useEffect(() => {
    if (open) {
      const timer = setTimeout(clear, 20000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [open]);
  return (
    <SettingsCard
      title="Locked logins · experimental"
      description="Use test credentials only. Each entry needs its own unlock step. Only encrypted fields are saved locally. No recovery, autofill or model access. Use your browser password manager for real sign-ins."
      className="flex flex-col gap-3">
      <select
        className={field}
        aria-label="Saved login"
        disabled={busy}
        value={entry?.id ?? ''}
        onChange={e => {
          clear();
          select(e.target.value);
          setNotice('');
        }}>
        <option value="">Add a test login</option>
        {entries.map((e, i) => (
          <option key={e.id} value={e.id}>
            Entry {i + 1} · {e.id.slice(0, 6)}
          </option>
        ))}
      </select>
      {open ? (
        <div className="break-all rounded-lg border border-nb-border p-3">
          <p>{open.origin}</p>
          <p>{open.username}</p>
          <p>{open.password}</p>
          <button className={field} onClick={clear}>
            Hide now
          </button>
        </div>
      ) : (
        <form
          ref={form}
          autoComplete="off"
          className="flex flex-col gap-2"
          onSubmit={async ev => {
            ev.preventDefault();
            if (busy) return;
            const data = new FormData(ev.currentTarget);
            const get = (name: string) => String(data.get(name) ?? '');
            clear();
            const token = epoch.current;
            setBusy(true);
            setNotice('');
            try {
              if (entry) {
                const login = await unlockLogin(entry, get('phrase'));
                if (epoch.current === token && document.hasFocus()) setOpen(login);
              } else {
                if (get('phrase') !== get('confirm')) throw Error();
                const encrypted = await lockLogin(
                  { origin: get('origin'), username: get('username'), password: get('password') },
                  get('phrase'),
                );
                if (epoch.current !== token) return;
                await records.set(old => [...old, encrypted]);
                select(encrypted.id);
                setNotice('Saved locally.');
              }
            } catch {
              setNotice('Could not save or unlock. Check the exact HTTPS origin and passphrase.');
            } finally {
              setBusy(false);
            }
          }}>
          {!entry && (
            <>
              <input
                className={field}
                required
                type="url"
                name="origin"
                placeholder="https://example.org"
                aria-label="HTTPS origin"
                maxLength={512}
              />
              <input className={field} required name="username" placeholder="Test username" maxLength={512} />
              <input
                className={field}
                required
                type="password"
                autoComplete="new-password"
                name="password"
                placeholder="Test password"
                maxLength={1024}
              />
            </>
          )}
          <input
            className={field}
            required
            type="password"
            autoComplete="new-password"
            name="phrase"
            placeholder="Separate passphrase · 16+ characters"
            minLength={16}
            maxLength={512}
          />
          {!entry && (
            <input
              className={field}
              required
              type="password"
              autoComplete="new-password"
              name="confirm"
              placeholder="Repeat passphrase"
              maxLength={512}
            />
          )}
          <button className={field} disabled={busy}>
            {busy ? 'Working…' : entry ? 'Reveal for 20 seconds' : 'Encrypt and save'}
          </button>
        </form>
      )}
      {entry && (
        <button
          className="self-start text-sm underline"
          disabled={busy}
          onClick={async () => {
            if (!window.confirm('Permanently delete this encrypted entry?')) return;
            clear();
            await records.set(old => old.filter(e => e.id !== entry.id));
            select('');
            setNotice('Deleted.');
          }}>
          Delete entry
        </button>
      )}
      <p role="status" className="text-sm text-nb-muted">
        {notice}
      </p>
    </SettingsCard>
  );
}
