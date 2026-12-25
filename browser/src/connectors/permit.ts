import { isBlockedSite } from '@src/browser-control';
import { siteRulesStorage } from '@src/store/settings';
export async function permit(url: string) {
  const rules = await siteRulesStorage.get();
  if (
    isBlockedSite(
      url,
      Object.keys(rules).filter(site => rules[site].rule === 'block'),
    )
  )
    throw Error('Blocked');
}
