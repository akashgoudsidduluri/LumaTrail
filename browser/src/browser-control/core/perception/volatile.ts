// Adapted by LumaTrail from the separate LumaTrail fork. See public/NOTICE.txt.
// Volatile text (explicit countdown timers) must not change a control's identity: a cart row re-rendering
// "Ends in 02:14:33" every second is the same record. Preserve prices and appointments before digest/name compare.
const VOLATILE = [
  /\b(?:ends|expires)\s+in\s+\d{1,3}(?::\d{2}){1,2}\b/gi,
  /\b\d+\s*(?:h|hr|hrs|hours?)\s*(?:\d+\s*(?:m|min|mins|minutes?))?\s+(?:left|remaining)\b/gi,
  /\b\d+\s*(?:m|min|mins|minutes?)\s*(?:\d+\s*(?:s|sec|secs|seconds?))?\s+(?:left|remaining)\b/gi,
];
export function stripVolatile(text: string): string {
  let out = text;
  for (const re of VOLATILE) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim();
}
