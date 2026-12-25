import { describe, expect, it } from 'vitest';
import { missedTarget, reassess, uncertainDelivery } from '../adapt';
import { failed, ok, receipt } from '../testing/fake-layer';
describe('evidence-driven replanning', () => {
  it.each(['USER_DECLINED', 'USER_STEP', 'URL_NOT_ALLOWED', 'CONFIRMATION_TIMEOUT', 'CANCELLED'])(
    'no workaround for %s',
    code => {
      expect(reassess('click', failed(code), true)).toBeUndefined();
    },
  );
  it('only suggests available perception and does not echo untrusted strings', () => {
    const result = failed('AMBIGUOUS_TARGET', 'untrusted');
    expect(reassess('click', result, false)).not.toMatch(/screenshot|untrusted/);
    expect(reassess('click', result, true)).toMatch(/screenshot/);
  });
  it('chooses fresh evidence after a rerender', () =>
    expect(reassess('set', failed('NODE_DETACHED'), false)).toContain('Discard'));
  it('distinguishes a missed target from uncertain delivery', () => {
    expect(uncertainDelivery('set', failed('TIMEOUT'))).toBe(false);
    expect(uncertainDelivery('set', failed('TIMEOUT', '', { delivered: 'unknown' }))).toBe(true);
    expect(uncertainDelivery('read', failed('TIMEOUT', '', { delivered: 'unknown' }))).toBe(false);
    expect(uncertainDelivery('click', ok('', { receipt: receipt({ dispatched: 'unknown' }) }))).toBe(true);
  });
  it('does not replan when the requested state already holds', () =>
    expect(
      reassess(
        'set',
        ok('', { receipt: receipt({ postcondition: { status: 'met' }, effect: { verdict: 'none', signals: [] } }) }),
        false,
      ),
    ).toBeUndefined());
});

it('only refreshes proven misses before dispatch', () => {
  expect(missedTarget('click', failed('AMBIGUOUS_TARGET'))).toBe(true);
  expect(missedTarget('click', failed('USER_DECLINED'))).toBe(false);
  expect(missedTarget('set', failed('NODE_DETACHED', '', { delivered: 'unknown' }))).toBe(false);
  expect(missedTarget('click', failed('OBSCURED', '', { delivered: true }))).toBe(false);
  expect(missedTarget('upload', failed('NODE_DETACHED'))).toBe(false);
  expect(missedTarget('click', { ...failed('NODE_DETACHED'), receipt: receipt() })).toBe(false);
});
