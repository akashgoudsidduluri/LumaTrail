// Adapted by LumaTrail from the separate LumaTrail fork. See public/NOTICE.txt.
import { describe, expect, it } from 'vitest';
import { stripVolatile } from '../perception/volatile';

describe('stripVolatile', () => {
  it('removes countdowns only, keeps record identity', () => {
    expect(stripVolatile('Train 18:45 · 2 hours')).toBe('Train 18:45 · 2 hours');
    expect(stripVolatile('occiam Earbuds Rs. 949 Deal ends in 02:14:33')).toBe('occiam Earbuds Rs. 949 Deal');
    expect(stripVolatile('SPARX sneakers Rs. 724')).toBe('SPARX sneakers Rs. 724');
    expect(stripVolatile('Sale 2h 14m left shoes')).toBe('Sale shoes');
  });
});
