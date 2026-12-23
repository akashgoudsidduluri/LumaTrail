// LumaTrail. Expose constrained, browser-reported facts. Never interpolate arbitrary attribute text.
import { property } from './ax';
import type { AXNode } from './ax';
import type { FieldFacts } from './capture';
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1e9;

export function sliderHints(node: AXNode, facts: FieldFacts | undefined): string[] {
  const hints: string[] = [];
  const low = property(node, 'valuemin'),
    high = property(node, 'valuemax');
  if (finite(low) && finite(high) && low < high) hints.push(`range ${low} to ${high}`);
  const orientation = property(node, 'orientation');
  if (orientation === 'horizontal' || orientation === 'vertical') hints.push(orientation);
  if (facts?.tag === 'input' && facts.type === 'range') {
    hints.push('native range');
    if (finite(facts.step) && facts.step > 0) hints.push(`step ${facts.step}`);
  } else if (property(node, 'focusable') === true) hints.push('focusable');
  return hints;
}
