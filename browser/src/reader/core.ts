// Runs only in the top frame's isolated world. No agent, storage or network dependencies.
export type Row = { table: number; row: number; cells: string[] };
export type Reading = { origin: string; excerpts: string[]; rows: Row[] };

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
  const blocks = document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,dt,dd,blockquote,figcaption');
  const tables = document.querySelectorAll('table');
  if (blocks.length > 1500 || tables.length > 20) return null;
  for (const el of blocks) {
    if (!visible(el) || el.closest('table')) continue;
    const s = text(el, false);
    if (s) result.excerpts.push(s.slice(0, 600));
  }
  for (const [i, table] of Array.from(tables).entries()) {
    if (!visible(table)) continue;
    if (table.rows.length > 500 || table.querySelector('table,[rowspan],[colspan]')) return null;
    for (const row of table.rows) {
      if (!visible(row)) continue;
      if (row.cells.length > 40) return null;
      const cells = Array.from(row.cells, c => (visible(c) ? text(c, true) : ''));
      result.rows.push({ table: i + 1, row: row.rowIndex + 1, cells });
    }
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
