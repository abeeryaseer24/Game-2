import { beforeAll, describe, expect, it } from 'vitest';
import { advance, createGame, step } from '../../src/engine';
import { courtMedian, courtReview, justices, reassignCabinet } from '../../src/engine/agencies';
import { introduce } from '../../src/engine/congress';
import { rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { registerPacks } from '../../src/packs';

beforeAll(registerPacks);

const rep = (seed = 'ag') => createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed });
const flush = (s: GameState) => ({ ...s, stats: { ...s.stats, ap: 10, politicalCapital: 100 } });

describe('agencies', () => {
  it('links every agency to whoever holds its post', () => {
    const s = rep();
    expect(s.agencies.doj!.headId).toBe('rep-ag');
    expect(s.agencies.fbi!.headId).toBe('off-fbi');
    expect(s.agencies.fed!.headId).toBe('fed-chair');
    expect(Object.values(s.agencies).every((a) => a.headId !== null)).toBe(true);
  });

  it('firing an independent FBI director becomes a scandal', () => {
    const s = flush(rep());
    const res = step(s, { type: 'fireAgencyHead', params: { agencyId: 'fbi' } });
    expect(res.error).toBeNull();
    expect(res.state.agencies.fbi!.headId).toBeNull();
    expect(Object.values(res.state.scandals).some((x) => x.title.includes('Patricia Kolbe'))).toBe(true);
  });

  it('nominees face a Senate confirmation vote', () => {
    let s = flush(rep('nom'));
    s = step(s, { type: 'fireAgencyHead', params: { agencyId: 'epa' } }).state;
    s = step(flush(s), { type: 'nominate', params: { agencyId: 'epa', targetId: 'rep-populist-mp-1' } }).state;
    const log = s.history.map((e) => e.text).join('\n');
    expect(log).toMatch(/Senate (confirms|rejects)/);
  });

  it('an honest agency can refuse to be used against a rival, and it leaves a trail either way', () => {
    let refusals = 0;
    for (let i = 0; i < 12; i++) {
      const s = flush(rep(`weapon-${i}`));
      s.characters['rep-ag']!.traits.integrity = 1;
      s.agencies.doj!.independence = 0.95;
      const out = step(s, { type: 'orderInvestigation', params: { targetId: 'dem-leader' } }).state;
      expect(Object.values(out.facts).some((f) => f.kind === 'weaponisedState')).toBe(true);
      if (!Object.values(out.scandals).some((x) => x.subjectId === 'dem-leader')) refusals++;
    }
    expect(refusals).toBeGreaterThan(6);
  });

  it('a pardon frees a detained ally', () => {
    let s = flush(rep('pardon'));
    s.characters['rep-chief']!.status = 'detained';
    s = step(s, { type: 'pardon', params: { targetId: 'rep-chief' } }).state;
    expect(s.characters['rep-chief']!.status).toBe('active');
  });

  it('a new government names its own cabinet', () => {
    const s = rep('swap');
    reassignCabinet(s, 'dem');
    const state = s.characters[s.agencies.state!.headId!]!;
    expect(state.partyId).toBe('dem');
    expect(s.characters['rep-state']!.post).toBeNull();
    expect(s.agencies.fbi!.headId).toBe('off-fbi');
  });
});

describe('the Supreme Court', () => {
  it('seats nine justices with a 6–3 conservative median', () => {
    const s = rep();
    expect(justices(s)).toHaveLength(9);
    expect(courtMedian(s)).toBeGreaterThan(0.4);
  });

  it('strikes down a law far from its median', () => {
    const s = rep('struck');
    const b = introduce(s, 'gun-safety', 'rep');
    b.stage = 'law';
    courtReview(s, b.id);
    expect(s.bills[b.id]!.stage).toBe('struck');
    const ok = introduce(s, 'infrastructure', 'rep');
    ok.stage = 'law';
    courtReview(s, ok.id);
    expect(s.bills[ok.id]!.stage).toBe('law');
  });

  it('a vacancy reaches the President and a nominee can be confirmed', () => {
    let s = rep('vacancy');
    s.characters['judge-castellane']!.status = 'retired';
    s = { ...s, meta: { ...s.meta, startDate: '2027-01-31', date: '2027-01-31', day: 0 } };
    for (let i = 0; i < 6 && !s.pending.some((p) => p.storyletId === 'court-vacancy'); i++) s = advance({ ...s, pending: [] }, 'day').state;
    const p = s.pending.find((x) => x.storyletId === 'court-vacancy')!;
    expect(p).toBeDefined();
    s = step(flush(s), { type: 'choose', params: { pendingId: p.id, choice: 1 } }).state;
    expect(s.history.some((e) => /confirmed to the Supreme Court|rejects .* Supreme Court/.test(e.text))).toBe(true);
  });

  it('a story about the president reaching investigation brings the special-counsel decision', () => {
    let s = rep('counsel');
    const r = rng(s.meta.rng);
    void r;
    s.facts['fact-x'] = { id: 'fact-x', subjectId: s.meta.playerId, kind: 'graft', summary: 'the pipeline contract', severity: 0.9, evidence: 0.95, knownBy: [], implicates: [s.meta.playerId], public: true, createdDay: 0, linkedScandalId: null };
    s.scandals['scandal-x'] = { id: 'scandal-x', factId: 'fact-x', subjectId: s.meta.playerId, title: 'the pipeline contract', stage: 'story', heat: 80, evidence: 0.95, severity: 0.9, startedDay: 0, stageDay: 0, coverUps: 0, outcome: null };
    for (let i = 0; i < 5 && !s.pending.some((p) => p.storyletId === 'special-counsel'); i++) s = advance({ ...s, pending: [] }, 'day').state;
    expect(s.pending.some((p) => p.storyletId === 'special-counsel')).toBe(true);
  });
});
