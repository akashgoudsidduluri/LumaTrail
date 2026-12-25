// The diagnostic only picks from the ranked search block. Drop ambiguous labels, domain-only
// attribution links and controls with no keyword overlap. This is a benchmark constraint.
export function candidates(text, query) {
  const block = text.match(
    /^Search via .+ · ranked links, verify each destination\.\n[\s\S]*?<<<page-content ([0-9a-f]+)[^>]*>>>\n([\s\S]*?)\n<<<end-page-content \1>>>/,
  );
  if (!block) return [];
  const terms = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const links = [
    ...block[2].matchAll(/^\s*\[([a-zA-Z]+\d+)\] link ["«]([^"»\n]+)["»]/gm),
  ].map(([, ref, label]) => ({ ref, label }));
  return links.filter(
    ({ label }) =>
      label.length <= 100 &&
      !/[\\\n]/.test(label) &&
      !/^\S+\.\w+\/?$/.test(label) &&
      links.filter((l) => l.label === label).length === 1 &&
      terms.some((t) => label.toLowerCase().includes(t)),
  );
}

export function destination(header, clickResult, searchOrigin) {
  const id = clickResult.match(/^new tab: (\d+) /m)?.[1];
  const tabs = [...header.matchAll(/\[(\d+)\] «[^»]*» «(https:\/\/[^»]+)»/g)];
  const found = tabs.filter(
    (m) =>
      (!id || m[1] === id) &&
      URL.canParse(m[2]) &&
      new URL(m[2]).origin !== searchOrigin,
  );
  return found.length === 1 ? Number(found[0][1]) : undefined;
}

// Constrain the local trial to simple HTTPS homepages, no path, parameters or account data.
export function homepage(name) {
  const host = name
    .trim()
    .toLowerCase()
    .replace(/^https:\/\//, "")
    .replace(/\/$/, "");
  if (
    !/^(?:[a-z][a-z0-9-]{0,40}\.){1,2}(?:org|com|net|io|edu|dev|gov)$/.test(
      host,
    )
  )
    return;
  return "https://" + host + "/";
}

export function reached(header, target) {
  const landed = header.match(
    /^active tab: \[\d+\] «[^»]*» «(https:\/\/[^»]+)»/m,
  )?.[1];
  if (!landed || !URL.canParse(landed)) return false;
  const page = new URL(landed);
  return (
    !page.username &&
    !page.password &&
    !page.port &&
    page.hostname.replace(/^www\./, "") ===
      new URL(target).hostname.replace(/^www\./, "")
  );
}

// Accept only a verbatim passage within one marked excerpt. Relevance still needs review.
export function evidence(text) {
  return [
    ...text.matchAll(
      /^(\[\[cite:[a-f0-9]+-\d+\]\])[^\n]*\n[^\n]*\n<<<page-content ([a-f0-9]+)[^>]*>>>\s*«([^»]+)»\s*<<<end-page-content \2>>>/gm,
    ),
  ].map(([, citation, , passage]) => ({ citation, passage }));
}

export function quotedAnswer(excerpts, output) {
  const quote = output.trim().replace(/^["“«]|["”»]$/g, "");
  if (
    quote.length < 24 ||
    quote.length > 360 ||
    /\[\[|<<<|\n|<think>/i.test(quote)
  )
    return;
  const hit = excerpts.find(({ passage }) => passage.includes(quote));
  if (hit) return "“" + quote + "” " + hit.citation;
}
