// Conservative consistency checks, not a semantic grader. No text leaves the device.
const values =
  /(?:[$€£₹¥]|\b(?:USD|EUR|GBP|INR)\s*)?[+−-]?\d+(?:[.,:]\d+)*(?:\s*(?:%|×|x\b|(?:USD|EUR|GBP|INR|ms|km|kg|GB|TB|MB|GHz|hours?|minutes?|days?|years?)\b))?/giu;
const normalize = (s: string) => s.normalize('NFKC').replace(/\s+/gu, ' ').trim();
function numbers(text: string) {
  return (normalize(text).match(values) ?? []).map(n =>
    n.replace(/\s/g, '').toLowerCase().replace('−', '-').replace('×', 'x'),
  );
}
export function missingSupport(text: string, sources: string[]): string | undefined {
  const facts = numbers(text);
  const data = sources.map(s => new Set(numbers(s)));
  if (facts.some(n => !data.some(set => set.has(n))))
    return 'A number, unit or currency differs from the cited passage.';
  const quotes = normalize(text).matchAll(/“([^”]{8,})”|"([^"]{8,})"/gu);
  for (const hit of quotes)
    if (!sources.some(s => normalize(s).includes(hit[1] ?? hit[2])))
      return 'A quotation is missing from its cited passage.';
  return undefined;
}
