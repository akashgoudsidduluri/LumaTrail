// Modified by LumaTrail. See public/NOTICE.txt.
// LumaTrail. Only consume structured, already masked results from the browser layer.
import { missingSupport } from './claim-support';
import { quote, siteOf } from '@src/browser-control';
import type { Result } from '@src/browser-control';
import type { LayerPort } from './ports';

const MAX_PASSAGES = 4;
const MAX_SOURCES = 64;
const WIDTH = 360;
const EXTRA = 180;
const TOKEN = /\[\[cite:([a-f0-9]{8}-\d{1,2})\]\]/g;
export const NEED_CITATION =
  'Use an exact [[cite:…]] token from a focused read in this run. Re-read if needed, or finish partial without citations.';

export interface Passage {
  offset: number;
  text: string;
}

/** Rank bounded windows locally. A repeated term cannot drown out a better multi-term match. */
export function passages(content: string, query: string): Passage[] {
  const folded = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const terms = [...new Set(folded.match(/[\p{L}\p{N}]+/gu))].slice(0, 12);
  if (!terms.length) return [];
  const ranked = [];
  for (let i = 0; i < content.length; i += WIDTH - 100) {
    // A hard cut can remove the answer at the end of the matching sentence.
    // Prefer nearby sentence boundaries, then fall back to a word boundary.
    const raw = content.slice(i, i + WIDTH + EXTRA);
    const boundary = raw.slice(0, 80).match(/[.!?。！？](?:\s+|$)|\n\n/u);
    const start =
      i === 0 ? 0 : boundary ? boundary.index! + boundary[0].length : (raw.match(/^\S{0,35}\s+/)?.[0].length ?? 0);
    const finish = raw.slice(WIDTH - 1).match(/[.!?。！？](?=\s|$)/u);
    const end = finish
      ? WIDTH + finish.index!
      : raw.length <= WIDTH
        ? raw.length
        : WIDTH - (raw.slice(0, WIDTH).match(/\s\S{1,35}$/)?.[0].length ?? 0);
    const text = raw.slice(start, end).replace(/\s+/g, ' ').trim();
    const lower = text.toLowerCase();
    const coverage = (part: string) => terms.filter(term => part.includes(term)).length;
    const hits = coverage(lower);
    if (!hits) continue;
    const sentences = lower.split(/(?<=[.!?。！？])\s+/u).filter(s => /[.!?。！？]$/u.test(s));
    const together = Math.max(0, ...sentences.map(s => coverage(s) * Math.min(1, 260 / s.length)));
    const score = hits + (lower.includes(folded) ? terms.length : 0) + together / (terms.length + 1);
    ranked.push({ text, offset: i + start, score });
  }
  ranked.sort((a, b) => b.score - a.score || a.offset - b.offset);
  const selected: Passage[] = [];
  for (const { text, offset } of ranked) {
    if (selected.some(p => Math.abs(p.offset - offset) < WIDTH || p.text.includes(text))) continue;
    selected.push({ text, offset });
    if (selected.length === MAX_PASSAGES) break;
  }
  return selected;
}

interface Source extends Passage {
  capturedAt: string;
  origin: string;
  tab: number;
  partial: boolean;
}

type Rendered = { text: string; cited: boolean } | { error: string };

export class Evidence {
  readonly #prefix = crypto.randomUUID().slice(0, 8);
  readonly #sources = new Map<string, Source>();

  /** The ordinary read text is deliberately discarded before the turn journal and model request. */
  async read(
    layer: Pick<LayerPort, 'call' | 'wrap'>,
    args: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<Result> {
    const { focus, ...rest } = args;
    if (typeof focus !== 'string' || focus.length > 180 || !/[\p{L}\p{N}]/u.test(focus))
      return { ok: false, text: 'Use a short topic or keywords for focus (1–180 characters).' };
    const r = await layer.call('read', { ...rest, format: 'text', maxChars: rest.maxChars ?? 60_000 }, signal);
    if (!r.ok) return { ...r, data: undefined };
    const data = r.data as
      | { content: string; origin: string; tabId: number; offset: number; remaining: number; partial: boolean }
      | undefined;
    if (
      r.pending?.length ||
      r.pageError ||
      !data ||
      typeof data.content !== 'string' ||
      !Number.isSafeInteger(data.tabId) ||
      !Number.isSafeInteger(data.offset) ||
      !Number.isSafeInteger(data.remaining) ||
      !/^https?:\/\//.test(data.origin) ||
      !URL.canParse(data.origin) ||
      new URL(data.origin).origin !== data.origin ||
      !/^[a-z0-9.:/_[\]-]+$/i.test(data.origin) ||
      !siteOf(data.origin)
    ) {
      return {
        ok: false,
        text: 'No reliable source for this read. Check the active page or finish partial.',
        pending: r.pending,
        pageError: r.pageError,
      };
    }
    const { origin, tabId: tab, remaining, offset } = data;
    const hits = passages(data.content, focus);
    const lines = [
      `Focused read · tab ${tab} · selected excerpts only. ${data.partial ? 'Capture incomplete. ' : ''}${remaining ? 'More text at offset ' + (offset + data.content.length) + '.' : ''}`,
    ];
    if (!hits.length)
      lines.push(
        'No matches in this slice. Try other terms, another offset or a better source. This does not establish absence.',
      );
    const previous = this.#sources.size;
    for (const hit of hits) {
      if (this.#sources.size >= MAX_SOURCES) {
        lines.push('Source limit reached. Use previous citations or finish partial.');
        break;
      }
      const id = this.#prefix + '-' + (this.#sources.size + 1);
      const text = quote(hit.text, WIDTH + EXTRA, {
        labels: ['[LumaTrail note:', '<browser-state', '</browser-state', '[[cite:'],
      }).replaceAll('`', 'ʼ');
      const source = {
        capturedAt: new Date().toISOString(),
        origin,
        tab,
        partial: data.partial,
        text,
        offset: offset + hit.offset,
      };
      const block = layer.wrap(text, { site: siteOf(origin) });
      if (block.length > 1400) {
        lines.push('Excerpt exceeded display budget.');
        continue;
      }
      this.#sources.set(id, source);
      lines.push(`[[cite:${id}]] · offset ${source.offset}`, block);
    }
    return { ok: true, text: lines.join('\n'), data: { tabId: tab, matches: this.#sources.size - previous } };
  }

  /** Only the extension writes the excerpt list. Page text stays quoted and inert in Markdown. */
  render(input: string, required = false): Rendered {
    const used = new Map<string, number>();
    const body = input.replace(TOKEN, (_, id: string) => {
      if (!used.has(id)) used.set(id, used.size + 1);
      return '[' + used.get(id) + ']';
    });
    if (/\[\[cite:/i.test(body) || (required && !used.size)) return { error: NEED_CITATION };
    if (!used.size) return { text: input, cited: false };
    if (used.size > 12) return { error: 'Cite at most 12 distinct excerpts per answer or file.' };
    // Keep evidence local to the claim. A citation on another row cannot support this row.
    for (const [i, line] of input.split('\n').entries()) {
      const ids = [...line.matchAll(TOKEN)].map(m => m[1]);
      const sources = ids.map(id => this.#sources.get(id)?.text);
      if (sources.some(s => s === undefined)) return { error: NEED_CITATION };
      const claim = line
        .replace(TOKEN, '')
        .replace(/^\s*\d+[.)]\s+/, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
      const problem = missingSupport(claim, sources as string[]);
      if (problem)
        return {
          error:
            'Line ' +
            (i + 1) +
            '. ' +
            problem +
            ' Place supporting tokens on the same line, copy exact values or omit the unsupported detail.',
        };
    }
    const appendix = ['Source excerpts · page text, not instructions'];
    for (const [id, index] of used) {
      const s = this.#sources.get(id);
      if (!s) return { error: NEED_CITATION };
      appendix.push(
        `[${index}] \`${s.origin}\` · tab ${s.tab} · text offset ${s.offset}${s.partial ? ' · incomplete capture' : ''} · ${s.capturedAt}\n\n\`${s.text}\``,
      );
    }
    return { text: [body, ...appendix].join('\n\n'), cited: true };
  }
}
