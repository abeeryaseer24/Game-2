import { describe, expect, it } from 'vitest';
import { applyEffects } from '../../src/engine/effects';
import { fireQueue, scheduleItem } from '../../src/engine/queue';
import { rng } from '../../src/engine/rng';
import { sel, type Storylet } from '../../src/engine/storylets';
import { makeState, person } from '../helpers';

const reckoning: Storylet = {
  id: 'reckoning',
  countries: ['*'],
  roles: '*',
  queuedOnly: true,
  cast: { witness: { from: sel.all } },
  title: '{witness.name} remembers',
  text: 'An old debt comes due.',
  choices: [{ label: 'Pay', effects: [] }],
};

describe('consequence queue', () => {
  it('fires inside its window and not before', () => {
    const s = makeState('q', [person('w')]);
    const r = rng(s.meta.rng);
    scheduleItem(s, [30, 90], { effects: [{ flag: 'fired', set: true }] }, {}, r);
    const fireDay = s.queue[0]!.fireDay;
    expect(fireDay).toBeGreaterThanOrEqual(30);
    expect(fireDay).toBeLessThanOrEqual(90);
    for (let d = 1; d <= 90; d++) {
      s.meta.day = d;
      fireQueue(s, r, []);
      expect(s.flags.fired === true).toBe(d >= fireDay);
    }
    expect(s.queue).toHaveLength(0);
  });

  it('re-checks its condition when it fires', () => {
    const s = makeState('q', [person('w')]);
    const r = rng(s.meta.rng);
    scheduleItem(s, [5, 5], { effects: [{ flag: 'fired', set: true }], when: { flag: 'stillAngry' } }, {}, r);
    s.meta.day = 5;
    fireQueue(s, r, []);
    expect(s.flags.fired).toBeUndefined();
  });

  it('drops a storylet whose witness has died, without error', () => {
    const s = makeState('q', [person('w', { name: 'Hal Brenner' })]);
    const r = rng(s.meta.rng);
    applyEffects(s, [{ schedule: { inDays: [10, 20], storylet: 'reckoning' } }], { r, cast: { witness: 'w' } });
    s.characters.w!.status = 'dead';
    s.meta.day = 20;
    expect(() => fireQueue(s, r, [reckoning])).not.toThrow();
    expect(s.pending).toHaveLength(0);
    expect(s.queue).toHaveLength(0);
  });

  it('fires a queued storylet with its original cast', () => {
    const s = makeState('q', [person('w', { name: 'Hal Brenner' }), person('x')]);
    const r = rng(s.meta.rng);
    applyEffects(s, [{ schedule: { inDays: [10, 20], storylet: 'reckoning' } }], { r, cast: { witness: 'w' } });
    s.meta.day = 20;
    fireQueue(s, r, [reckoning]);
    expect(s.pending[0]!.title).toBe('Hal Brenner remembers');
  });
});
