// Runs only in the top frame's isolated world. No agent, storage or network dependencies.
export type Row = { table: number; row: number; cells: string[] };
export type Reading = {
  origin: string;
  excerpts: string[];
  rows: Row[];
  skippedTables?: number;
  truncated?: boolean;
  limitedLabels?: boolean;
};

export function capture(nonce: string, check: boolean): Reading | null {
  const world = globalThis as typeof globalThis & { lumatrailReader?: string };
  if (
    document.visibilityState !== 'visible' ||
    !/^https?:$/.test(location.protocol) ||
    document.querySelector(
      'input[type=password], [autocomplete*="password" i], [autocomplete*="one-time-code" i], [autocomplete*="cc-" i], [autocomplete*="webauthn" i], [autocomplete*="username" i]',
    )
  )
    return null;
  const result: Reading = { origin: location.origin, excerpts: [], rows: [] };
  if (check) return world.lumatrailReader === nonce ? result : null;
  world.lumatrailReader = nonce;
  const blocked =
    'script, style, noscript, input, select, textarea, form, button, option, iframe, object, [hidden], [inert], [aria-hidden=true i], [contenteditable], [role=textbox], [role=combobox], [role=searchbox]';
  function visible(element: Element) {
    return (
      !element.closest(blocked) &&
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })
    );
  }
  let budget = 40000,
    remaining = 10000;
  function text(root: Element, table: boolean) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let joined = '';
    while (walker.nextNode()) {
      if (--remaining < 0) throw Error('Document exceeds reader limits');
      const el = walker.currentNode.parentElement;
      if (!el || !visible(el) || (!table && el.closest('table'))) continue;
      const s = (walker.currentNode.nodeValue ?? '').trim();
      if (!s) continue;
      budget -= s.length;
      if (budget < 0) throw Error('Document exceeds reader limits');
      joined += (joined ? ' ' : '') + s;
    }
    return joined.replace(/\s+/g, ' ');
  }
  const prose = 'h1,h2,h3,h4,h5,h6,p,li,dt,dd,blockquote,figcaption';
  const blocks = document.querySelectorAll(prose);
  const tables = document.querySelectorAll('table');
  if (blocks.length > 1500) return null;
  result.skippedTables = Math.max(0, tables.length - 20);
  for (const el of blocks) {
    if (!visible(el) || el.closest('table')) continue;
    const s = text(el, false);
    if (s.length > 600) result.truncated = true;
    if (s) result.excerpts.push(s.slice(0, 600));
  }
  for (const [i, table] of Array.from(tables).slice(0, 20).entries()) {
    if (!visible(table)) continue;
    // Never compute totals from part of a table. Other tables and prose remain useful.
    if (
      table.rows.length > 500 ||
      table.parentElement?.closest('table') ||
      table.querySelector('table,[rowspan],[colspan]') ||
      Array.from(table.rows).some(row => row.cells.length > 40)
    ) {
      result.skippedTables++;
      continue;
    }
    for (const row of table.rows) {
      if (!visible(row)) continue;
      const cells = Array.from(row.cells, c => (visible(c) ? text(c, true) : ''));
      result.rows.push({ table: i + 1, row: row.rowIndex + 1, cells });
    }
  }
  // Card titles and route metrics can be plain text leaves outside semantic prose.
  // Spend only the unused budget, without duplicating prose or reading skipped tables.
  const labels = document.querySelectorAll('div,span,a,time');
  for (let i = 0; i < labels.length; i++) {
    if (i >= 3000 || --remaining < 0 || result.excerpts.length >= 1500) {
      result.limitedLabels = true;
      break;
    }
    const el = labels[i];
    if (el.childElementCount || el.closest(prose + ',table') || !visible(el)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) continue;
    const value = el.textContent.trim().replace(/\s+/g, ' ');
    if (!value) continue;
    if (value.length > budget) {
      result.limitedLabels = true;
      break;
    }
    budget -= value.length;
    if (value.length > 600) result.truncated = true;
    result.excerpts.push(value.slice(0, 600));
  }
  return result;
}

export function findMatches(data: Reading, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const lines = data.excerpts.flatMap((s, i) =>
    s.toLowerCase().includes(q) ? ['Passage ' + (i + 1) + ' · ' + s] : [],
  );
  for (const id of new Set(data.rows.map(r => r.table))) {
    const table = data.rows.filter(r => r.table === id);
    const header = table[0];
    if (!header || header.row !== 1) continue;
    const body = table.slice(1);
    const matches = body.filter(r => r.cells.some(c => c.toLowerCase().includes(q)));
    if (!matches.length) continue;
    lines.push('Table ' + id + ' · ' + matches.length + ' of ' + body.length + ' visible data rows');
    for (const [col, label] of header.cells.entries()) {
      const values = matches.map(r => r.cells[col]);
      if (!label || !values.every(v => /^-?(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(v ?? ''))) continue;
      const cents = values.map(v => Math.round(Number(v) * 100));
      if (!Number.isSafeInteger(cents.reduce((a, b) => a + Math.abs(b), 0))) continue;
      lines.push(label + ' · sum ' + cents.reduce((a, b) => a + b, 0) / 100);
    }
    for (const r of matches) lines.push('Table ' + id + ' / row ' + r.row + ' · ' + r.cells.join(' | '));
  }
  return lines;
}

export function readingNotice(data: Reading): string {
  const count = data.skippedTables ?? 0;
  const notes = [];
  if (count) notes.push(count === 1 ? '1 table skipped' : count + ' tables skipped');
  if (data.truncated) notes.push('long passages shortened');
  if (data.limitedLabels) notes.push('some labels omitted');
  return notes.length ? ' · Partial page · ' + notes.join(' · ') : '';
}
