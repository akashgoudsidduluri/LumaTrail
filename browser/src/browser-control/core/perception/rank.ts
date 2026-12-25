// Rank observed controls locally, without changing the controls or acting on them.
export function ranked<T extends { name: string }>(matches: T[], query: string): T[] {
  const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
  const phrase = normalize(query);
  const terms = [...new Set(phrase.match(/[\p{L}\p{N}]+/gu))].slice(0, 16);
  if (!terms.length) return matches;
  return matches
    .map(item => {
      const name = normalize(item.name);
      const words = new Set(name.match(/[\p{L}\p{N}]+/gu));
      let score = name.includes(phrase) ? 2 : 0;
      for (const term of terms) score += words.has(term) ? 2 : name.includes(term) ? 1 : 0;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score)
    .map(x => x.item);
}
