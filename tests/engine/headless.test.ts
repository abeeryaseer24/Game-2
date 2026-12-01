import { describe, expect, it } from 'vitest';
import { runBot } from '../../scripts/balance';
import { US_PACK } from '../../src/packs/us/pack';

describe('headless bot runs', () => {
  it('ten seeded years complete, replay identically, and reach every storylet', { timeout: 60_000 }, () => {
    const runs = Array.from({ length: 10 }, (_, i) => runBot(`head-${i}`, { countryId: 'us', partyId: i % 2 ? 'dem' : 'rep', days: 365 }));
    for (const r of runs) expect(r.daysPlayed).toBeGreaterThan(0);
    expect(runBot('head-3', { countryId: 'us', partyId: 'dem', days: 365 })).toEqual(runs[3]);

    const fired = new Set(runs.flatMap((r) => Object.keys(r.storyletFires)));
    const reachable = US_PACK.storylets.filter((st) => !st.queuedOnly && !st.rare && !st.system).map((st) => st.id);
    expect(reachable.filter((id) => !fired.has(id))).toEqual([]);
  });
});
