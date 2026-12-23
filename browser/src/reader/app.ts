import './style.css';
import { capture, findMatches, readingNotice } from './core';
const form = document.querySelector('form')!;
const field = document.querySelector<HTMLInputElement>('#q')!;
const status = document.querySelector('#status')!;
const results = document.querySelector('section')!;
const clear = document.querySelector<HTMLButtonElement>('#end')!;
const go = document.querySelector<HTMLButtonElement>('#go')!;
let generation = 0;
let target: number | undefined;
let timer: number | undefined;
const active = async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id;
function end(message = 'Cleared.') {
  generation++;
  window.clearTimeout(timer);
  results.replaceChildren();
  field.value = '';
  status.textContent = message;
  clear.disabled = true;
  go.disabled = false;
  target = undefined;
}
clear.onclick = () => end();
chrome.tabs.onActivated.addListener(() => end());
chrome.tabs.onRemoved.addListener(id => {
  if (id === target) end();
});
chrome.tabs.onUpdated.addListener((id, info) => {
  if (id === target && (info.status === 'loading' || info.url)) end();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) end();
});
window.addEventListener('pagehide', () => end());
form.onsubmit = async event => {
  event.preventDefault();
  if (!event.isTrusted || !field.value.trim() || go.disabled) return;
  const epoch = ++generation,
    nonce = crypto.randomUUID(),
    query = field.value;
  clear.disabled = false;
  go.disabled = true;
  results.replaceChildren();
  status.textContent = 'Reading visible text…';
  window.clearTimeout(timer);
  timer = window.setTimeout(() => end('Read timed out.'), 12000);
  try {
    const tabId = await active();
    if (epoch !== generation) return;
    if (tabId === undefined || document.hidden) throw Error();
    target = tabId;
    const [first] = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] },
      world: 'ISOLATED',
      func: capture,
      args: [nonce, false],
    });
    if (epoch !== generation) return;
    if (!first?.result || !first.documentId || (await active()) !== tabId) throw Error();
    const [check] = await chrome.scripting.executeScript({
      target: { tabId, documentIds: [first.documentId] },
      world: 'ISOLATED',
      func: capture,
      args: [nonce, true],
    });
    if (!check?.result || check.documentId !== first.documentId || (await active()) !== tabId) throw Error();
    if (epoch !== generation || document.hidden) return;
    const lines = findMatches(first.result, query);
    status.textContent =
      first.result.origin + ' · Local snapshot · ' + lines.length + ' result lines' + readingNotice(first.result);
    for (const line of lines.slice(0, 100)) {
      const p = document.createElement('p');
      p.textContent = line;
      results.append(p);
    }
    if (lines.length > 100) status.textContent += ' · Showing first 100';
    window.clearTimeout(timer);
    timer = window.setTimeout(() => end('Snapshot expired.'), 15 * 60 * 1000);
  } catch {
    if (epoch === generation)
      end(
        'Reading unavailable. Check for sign-in or payment fields, a restricted page, a large page, or a changed tab.',
      );
  } finally {
    if (epoch === generation) go.disabled = false;
  }
};
