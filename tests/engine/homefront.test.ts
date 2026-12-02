import { beforeAll, describe, expect, it } from 'vitest';
import { createGame, step } from '../../src/engine';
import { openCrisis } from '../../src/engine/crises';
import { replaceLeader } from '../../src/engine/diplomacy';
import { tickGovernorsMonthly } from '../../src/engine/governors';
import { runCovert, tickAlliancesMonthly } from '../../src/engine/intel';
import { metricTargets, tickMetricsMonthly } from '../../src/engine/metrics';
import { tickPersonalMonthly } from '../../src/engine/personal';
import { rng } from '../../src/engine/rng';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);
const rep = (seed = 'hf') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });

describe('governors and the states', () => {
  it('seats a governor of either party in every state', () => {
    const s = rep();
    const govs = Object.values(s.governors);
    expect(govs.length).toBe(50);
    expect(new Set(govs.map((g) => g.party)).size).toBe(2);
  });

  it('a disaster brings a request for aid; granting it helps, ignoring it costs', () => {
    const s = rep('aid');
    const r = rng(s.meta.rng);
    const c = openCrisis(s, { kind: 'hurricane', title: 'Hurricane', severity: 0.7, days: [20, 40], daily: {} }, null, r);
    expect(s.aidRequests).toHaveLength(1);
    const a = s.aidRequests[0]!;
    const res = step(s, { type: 'grantAid', params: { aidId: a.id } });
    expect(res.error).toBeNull();
    expect(res.state.crises[c.id]!.response).toBeGreaterThan(s.crises[c.id]!.response);
    const ignored = rep('aid2');
    openCrisis(ignored, { kind: 'flood', title: 'Floods', severity: 0.5, days: [20, 40], daily: {} }, null, rng(ignored.meta.rng));
    const before = ignored.stats.approval;
    ignored.meta.day += 20;
    tickGovernorsMonthly(ignored, rng(ignored.meta.rng));
    expect(ignored.aidRequests[0]!.status).toBe('refused');
    expect(ignored.stats.approval).toBeLessThan(before);
  });

  it('federalising a border state’s Guard strengthens the border', () => {
    const s = rep();
    const res = step(s, { type: 'deployGuard', params: { unitId: 'TX' } });
    expect(res.error).toBeNull();
    expect(res.state.defense.border).toBeGreaterThan(s.defense.border);
  });
});

describe('the numbers people feel', () => {
  it('a war and a blockade push petrol up; a strong border pushes crossings down', () => {
    const s = rep();
    const calm = metricTargets(s);
    s.defense.border = 90;
    s.wars.w = { id: 'w', nationId: 'ir', startedDay: 0, level: 2, momentum: 0, casualties: 0, weariness: 0, authorized: false, talks: 0, blockade: true, coalition: [], spent: 0, withdrawBy: null, outcome: null, endedDay: null };
    const t = metricTargets(s);
    expect(t.petrol).toBeGreaterThan(calm.petrol);
    expect(t.crossings).toBeLessThan(calm.crossings);
    for (let i = 0; i < 6; i++) tickMetricsMonthly(s);
    expect(s.metrics.petrol).toBeGreaterThan(3.3);
  });
});

describe('covert operations and alliances', () => {
  it('a failed, exposed operation leaves a public fact and raises tension', () => {
    let exposed = 0;
    for (let i = 0; i < 20; i++) {
      const s = rep(`cv-${i}`);
      const before = s.nations.ru!.tension;
      const ok = runCovert(s, s.nations.ru!, 'regimeChange', rng(s.meta.rng), replaceLeader);
      if (!ok && Object.values(s.facts).some((f) => f.public && f.summary.includes('covert'))) {
        exposed++;
        expect(s.nations.ru!.tension).toBeGreaterThan(before);
      }
    }
    expect(exposed).toBeGreaterThan(3);
  });

  it('a reaffirmed treaty deters an adversary’s probe', () => {
    const s = rep('treaty');
    for (const n of Object.values(s.nations)) if (n.treaty) s.flags[`treaty:affirmed:${n.id}`] = s.meta.day;
    s.nations.ru!.tension = 90;
    const r = rng(s.meta.rng);
    for (let i = 0; i < 200; i++) tickAlliancesMonthly(s, r);
    expect(s.history.some((e) => e.tags.includes('deterred'))).toBe(true);
    expect(s.history.some((e) => e.tags.includes('probe'))).toBe(false);
  });

  it('an arms sale brings money in', () => {
    const s = rep();
    const res = step(s, { type: 'armsSale', params: { nationId: 'jp' } });
    expect(res.error).toBeNull();
    expect(res.state.stats.treasury).toBeGreaterThan(s.stats.treasury);
    expect(step(s, { type: 'armsSale', params: { nationId: 'ru' } }).error).toMatch(/never allow/);
  });
});

describe('the player as a person', () => {
  it('strain wears health down; time off restores it; failing health can put you in hospital', () => {
    const s = rep('health');
    const start = s.personal.health;
    s.wars.w = { id: 'w', nationId: 'ir', startedDay: 0, level: 3, momentum: 0, casualties: 0, weariness: 0, authorized: false, talks: 0, blockade: false, coalition: [], spent: 0, withdrawBy: null, outcome: null, endedDay: null };
    const r = rng(s.meta.rng);
    for (let i = 0; i < 12; i++) tickPersonalMonthly(s, r);
    expect(s.personal.health).toBeLessThan(start);
    const rested = step(s, { type: 'takeTimeOff' }).state;
    expect(rested.personal.health).toBeGreaterThan(s.personal.health);
    s.personal.health = 10;
    for (let i = 0; i < 40 && !s.flags['health:incapacitated']; i++) tickPersonalMonthly(s, r);
    expect(s.flags['health:incapacitated']).toBe(true);
  });
});
