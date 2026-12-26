import { useState } from 'react';
import { alertKey, markRead, messages, withAlerts, saveAlerts, type Alert } from '../store/alerts';
import { createStorage } from '../store/storage';
import { useStorage } from '../ui/hooks';
const empty: Alert[] = [];
const inbox = createStorage(alertKey, empty, { liveUpdate: true });

export function Alerts({
  active,
  onOpen,
  onExpand,
  available,
}: {
  active: boolean;
  onOpen: (id: string) => void;
  onExpand: () => void;
  available: (id: string) => boolean;
}) {
  const rows = useStorage(inbox, empty);
  const [open, expand] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!rows.length) return null;
  const unread = rows.filter(a => !a.read).length;
  const ids = rows.map(a => a.id);
  const update = (work: Promise<unknown>) => {
    setFailed(false);
    void work.catch(() => setFailed(true));
  };
  return (
    <section className="shrink-0 border-b border-nb-border px-3 py-1.5 text-xs">
      <button
        className="flex w-full items-center gap-2 text-left"
        aria-expanded={open}
        aria-label="Alerts"
        onClick={() => {
          if (!open) onExpand();
          expand(!open);
        }}>
        <strong aria-live="polite">Alerts {unread ? '· ' + unread + ' new' : ''}</strong>
        <span className="min-w-0 flex-1 truncate text-nb-muted">{open ? '' : messages[rows[0].kind]}</span>
        {open ? 'Hide' : 'View'}
      </button>
      {open && (
        <>
          <ul className="my-2 max-h-[25vh] overflow-y-auto">
            {rows.map(row => {
              const watch = row.id.startsWith('watch-');
              return (
                <li key={row.id} className="border-t border-nb-border py-2">
                  <p className={row.read ? 'text-nb-muted' : 'font-medium'}>{messages[row.kind]}</p>
                  <div className="mt-1 flex flex-wrap justify-between gap-1 text-nb-muted">
                    {new Date(row.at).toLocaleString()}
                    <button
                      className="underline disabled:opacity-50"
                      disabled={!watch && (active || !available(row.owner))}
                      onClick={() => {
                        update(markRead([row.id]));
                        expand(false);
                        if (watch) void chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#connectors') });
                        else onOpen(row.owner);
                      }}>
                      {watch ? 'View watch' : 'View task'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {failed && <p role="alert">Could not update alerts. Try again.</p>}
          <div className="flex justify-between gap-2">
            <button className="underline disabled:opacity-50" disabled={!unread} onClick={() => update(markRead(ids))}>
              Mark all read
            </button>
            <button
              className="underline"
              onClick={() =>
                update(
                  withAlerts(current =>
                    saveAlerts(
                      current,
                      current.filter(a => !ids.includes(a.id)),
                    ),
                  ),
                )
              }>
              Clear alerts
            </button>
          </div>
        </>
      )}
    </section>
  );
}
