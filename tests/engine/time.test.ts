import { describe, expect, it } from 'vitest';
import { dayToIso, daysBetween, isFirstOfMonth, isMonday } from '../../src/engine/time';
import { newId } from '../../src/engine/ids';

describe('time', () => {
  it('maps day offsets to ISO dates across month and year ends', () => {
    expect(dayToIso('2026-12-01', 0)).toBe('2026-12-01');
    expect(dayToIso('2026-12-01', 31)).toBe('2027-01-01');
    expect(dayToIso('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('knows Mondays and month starts', () => {
    expect(isMonday('2026-12-07')).toBe(true);
    expect(isMonday('2026-12-08')).toBe(false);
    expect(isFirstOfMonth('2027-01-01')).toBe(true);
    expect(isFirstOfMonth('2027-01-02')).toBe(false);
  });
  it('counts days between dates', () => {
    expect(daysBetween('2025-01-20', '2033-01-20')).toBe(2922);
  });
});

describe('ids', () => {
  it('allocates sequential ids from state', () => {
    const s = { meta: { nextId: 1 } };
    expect(newId(s, 'fact')).toBe('fact-1');
    expect(newId(s, 'scandal')).toBe('scandal-2');
    expect(s.meta.nextId).toBe(3);
  });
});
