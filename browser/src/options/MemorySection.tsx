import { LockedLogins } from './LockedLogins';
import { createStorage } from '@src/store/storage';
import { EMPTY_PROFILES, saveProfile } from '@src/store/preferences';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, settingsStorage } from '@src/store/settings';
import { CUSTOM_INSTRUCTIONS_MAX } from '@src/store/types';
import { useStorage } from '@src/ui/hooks';
import { t } from '@src/ui/i18n';
import { SettingsCard } from './SettingsCard';

const profiles = createStorage('lt.profiles', EMPTY_PROFILES, { liveUpdate: true });
const button = 'rounded-lg border border-nb-border px-3 py-2 text-sm disabled:opacity-50';
/**
 * Custom instructions: edited here only, kept as typed and saved after a pause or on leaving the field, so the stored
 * value never moves the caret.
 */
function CustomInstructions() {
  const savedProfiles = useStorage(profiles, EMPTY_PROFILES);
  const [name, rename] = useState('');
  const [notice, report] = useState('');
  const settings = useStorage(settingsStorage, DEFAULT_SETTINGS);
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const value = draft ?? settings.customInstructions;
  const save = (text: string) => {
    clearTimeout(timer.current);
    void settingsStorage.set(s => ({ ...s, customInstructions: text })).then(() => setSaved(true));
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <SettingsCard
      title={t('agent.instructions')}
      description={t('agent.instructionsHint')}
      className="flex flex-col gap-2">
      <textarea
        aria-label={t('agent.instructions')}
        value={value}
        rows={6}
        maxLength={CUSTOM_INSTRUCTIONS_MAX}
        className="rounded-lg border border-nb-border bg-nb-bg px-3 py-2 text-[15px] leading-relaxed focus:border-nb-accent focus:outline-none focus:ring-2 focus:ring-nb-accent/25"
        onChange={e => {
          const text = e.target.value;
          setDraft(text);
          setSaved(false);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => save(text), 600);
        }}
        onBlur={() => draft !== null && draft !== settings.customInstructions && save(draft)}
      />
      <p className="text-sm text-nb-muted">
        {t('agent.instructionsCount', {
          count: value.length.toLocaleString(),
          max: CUSTOM_INSTRUCTIONS_MAX.toLocaleString(),
        })}
        {saved && draft !== null && draft === settings.customInstructions ? ` · ${t('agent.instructionsSaved')}` : ''}
      </p>
      <div className="mt-3 flex flex-col gap-3 border-t border-nb-border pt-4">
        <h4 className="font-semibold">Preference profiles</h4>
        <p className="text-sm text-nb-muted">
          The instructions above are active across chats and can go to your model. Save named copies locally in plain
          text. Only load a copy you want to share. Keep secrets out.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Profile name"
            className="min-w-0 flex-1 rounded-lg border border-nb-border bg-nb-bg px-3 py-2"
            value={name}
            placeholder="Profile name"
            maxLength={48}
            onChange={e => rename(e.target.value)}
          />
          <button
            className={button}
            disabled={!value.trim() || !name.trim()}
            onClick={async () => {
              try {
                await profiles.set(old => saveProfile(old, name, value, Date.now()));
                rename('');
                report('Saved a local copy.');
              } catch (e) {
                report(e instanceof Error ? e.message : 'Unable to save.');
              }
            }}>
            Save copy
          </button>
          <button
            className={button}
            disabled={!value}
            onClick={() => {
              setDraft('');
              save('');
              report('Cleared active instructions. Saved copies and past chats are unchanged.');
            }}>
            Clear active
          </button>
        </div>
        {savedProfiles.map(p => (
          <details key={p.name} className="rounded-lg border border-nb-border p-3">
            <summary className="cursor-pointer break-all">
              {p.name} · {new Date(p.savedAt).toLocaleDateString()}
              {value === p.instructions ? ' · Matches active' : ''}
            </summary>
            <p className="my-3 whitespace-pre-wrap break-words text-sm">{p.instructions}</p>
            <div className="flex flex-wrap gap-2">
              <button
                className={button}
                disabled={value === p.instructions}
                onClick={() => {
                  if (
                    window.confirm(
                      'Replace active instructions with this profile for future model requests across chats?',
                    )
                  ) {
                    setDraft(p.instructions);
                    save(p.instructions);
                    report('Profile applied.');
                  }
                }}>
                Replace active instructions
              </button>
              <button
                className={button}
                onClick={async () => {
                  await profiles.set(old => old.filter(x => x.name !== p.name));
                  report('Local copy deleted. Use Clear active to remove the active text.');
                }}>
                Delete copy
              </button>
            </div>
          </details>
        ))}
        <p className="text-sm text-nb-muted" role="status">
          {notice}
        </p>
      </div>
    </SettingsCard>
  );
}

export function MemorySection() {
  return (
    <div className="flex flex-col gap-6">
      <h2 className="sr-only">{t('settings.nav.memory')}</h2>
      <CustomInstructions />
      <LockedLogins />
    </div>
  );
}
