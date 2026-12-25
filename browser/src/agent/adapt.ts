// LumaTrail. Select the next evidence needed from browser facts, never strings supplied by a page.
import type { Result } from '@src/browser-control';
import { PAGE_ACTIONS } from './tools';

export function uncertainDelivery(tool: string, result?: Result): boolean {
  return (
    PAGE_ACTIONS.has(tool) && (result?.receipt?.dispatched === 'unknown' || result?.error?.delivered === 'unknown')
  );
}

export function reassess(tool: string, r: Result, vision: boolean): string | undefined {
  const code = r.error?.code;
  if (
    code === 'USER_STEP' ||
    code === 'USER_DECLINED' ||
    code === 'CONFIRMATION_TIMEOUT' ||
    code === 'URL_NOT_ALLOWED' ||
    code === 'CANCELLED' ||
    r.pending?.length
  )
    return;
  if (uncertainDelivery(tool, r))
    return 'Delivery is uncertain. Inspect the resulting state without repeating the action. Further changes are locked for this run. Report uncertainty if there is no receipt.';
  if (r.error?.delivered || r.pageError || r.receipt?.postcondition?.status === 'unmet')
    return 'Recheck the actual outcome and compare it to the goal before changing anything else. The previous action may have taken effect.';
  const inspect = vision
    ? 'If structure is insufficient, use a permitted screenshot to locate the relevant region, then identify a live control there.'
    : 'Inspect a smaller region with find or read, or ask the user if the target remains unclear.';
  switch (code) {
    case 'NODE_DETACHED':
    case 'FRAME_DETACHED':
    case 'STALE_DOCUMENT':
    case 'TARGET_CHANGED':
      return 'Discard the old target. Observe again and compare the surrounding section, current state and purpose. A replacement with the same label may do something different.';
    case 'AMBIGUOUS_TARGET':
    case 'AMBIGUOUS_OPTION':
    case 'NO_MATCH':
      return (
        'Compare alternatives against the goal using nearby headings, label, role and state. Avoid guessing by order. ' +
        inspect
      );
    case 'OBSCURED':
    case 'NOT_VISIBLE':
    case 'NOT_INTERACTABLE':
      return 'Inspect the visible container, expanded state, dialog or overlay. Respect permission prompts. ' + inspect;
    case 'NOT_EDITABLE':
      return 'Reconsider the interaction. Look for a related editable field or a focusable widget with keyboard support. Inspect its current value before proposing one bounded change.';
  }
  if (
    r.ok &&
    PAGE_ACTIONS.has(tool) &&
    r.receipt &&
    r.receipt.effect.verdict !== 'changed' &&
    r.receipt.postcondition?.status !== 'met'
  )
    return 'Compare a fresh observation to the goal. Check for delayed results, changed focus or an alternate control. Avoid repeating a possibly delivered action.';
  return undefined;
}

const missedTargets = new Set([
  'NODE_DETACHED',
  'FRAME_DETACHED',
  'STALE_DOCUMENT',
  'TARGET_CHANGED',
  'AMBIGUOUS_TARGET',
  'AMBIGUOUS_OPTION',
  'NO_MATCH',
  'OBSCURED',
  'NOT_VISIBLE',
  'NOT_INTERACTABLE',
  'NOT_EDITABLE',
]);

/** A failed lookup can justify an observation. It never authorizes repeating input. */
export function missedTarget(tool: string, r: Result): boolean {
  return (
    ['click', 'set', 'type', 'press', 'hover', 'scroll'].includes(tool) &&
    !r.ok &&
    !r.pending?.length &&
    !r.pageError &&
    !r.receipt?.dispatched &&
    r.error?.delivered === false &&
    missedTargets.has(r.error.code)
  );
}
