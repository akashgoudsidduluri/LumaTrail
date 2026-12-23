import { describe, it, expect } from 'vitest';
import { sliderHints } from '../core/perception/control-hints';
const node = {
  nodeId: '1',
  ignored: false,
  properties: [
    { name: 'orientation', value: { type: 'token', value: 'horizontal' } },
    { name: 'valuemin', value: { type: 'number', value: 0 } },
    { name: 'valuemax', value: { type: 'number', value: 100 } },
  ],
};
describe('slider metadata', () => {
  it('supports native steps', () =>
    expect(sliderHints(node, { tag: 'input', type: 'range', step: 5 })).toEqual([
      'range 0 to 100',
      'horizontal',
      'native range',
      'step 5',
    ]));
  it('does not treat custom sliders as native', () =>
    expect(sliderHints(node, { tag: 'div' })).toEqual(['range 0 to 100', 'horizontal']));
  it('does not include arbitrary text or nonfinite step values', () =>
    expect(
      sliderHints(
        { ...node, properties: [{ name: 'orientation', value: { type: 'token', value: 'page instructions' } }] },
        { tag: 'input', type: 'range', step: Infinity },
      ),
    ).toEqual(['native range']));
});
