// Modified by LumaTrail. See public/NOTICE.txt.
import { DEFAULT_SETTINGS, settingsStorage } from '@src/store/settings';
import { Switch } from '@src/ui/components';
import { useStorage } from '@src/ui/hooks';
import { t } from '@src/ui/i18n';
import { SettingsCard, SettingsRow } from './SettingsCard';
export function PrivacyCard() {
  const settings = useStorage(settingsStorage, DEFAULT_SETTINGS);
  return (
    <SettingsCard title={t('privacy.title')} className="flex flex-col gap-4">
      <p className="text-sm">{t('lt.boundary')}</p>
      <p className="text-sm">{t('models.keysNote')}</p>
      <SettingsRow label={t('lt.vision')} description={t('lt.visionHint')}>
        <Switch
          aria-label={t('lt.vision')}
          checked={settings.allowModelScreenshots === true}
          onChange={on => void settingsStorage.set(s => ({ ...s, allowModelScreenshots: on }))}
        />
      </SettingsRow>
      <a className="text-sm text-nb-link underline" href="/PRIVACY.txt" target="_blank" rel="noreferrer">
        {t('privacy.policy')}
      </a>
    </SettingsCard>
  );
}
