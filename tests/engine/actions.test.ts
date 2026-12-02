import { beforeAll, describe, expect, it } from 'vitest';
import { checkPromises, ensureActions, listActions, performAction, type PlayerAction } from '../../src/engine/actions';
import { addFact } from '../../src/engine/facts';
import { rng } from '../../src/engine/rng';
import { breakScandal } from '../../src/engine/scandals';
import type { GameState } from '../../src/engine/types';
import { makeState, person } from '../helpers';

beforeAll(ensureActions);

function world(seed = 'act') {
  return makeState(seed, [
    person('min', { kind: 'minister', post: 'Treasury', factionId: 'blue-left', name: 'Ruth Calder' }),
    person('mate', { factionId: 'blue-left' }),
    person('spy', { kind: 'official', partyId: null, name: 'Director Kell' }),
    person('rival', { partyId: 'red' }),
    person('jail', { status: 'detained' }),
    person('hack', { kind: 'journalist', partyId: null }),
  ]);
}

function act(s: GameState, a: PlayerAction) {
  return performAction(s, a, rng(s.meta.rng));
}

function expectRefused(s: GameState, a: PlayerAction, msg: RegExp) {
  const before = JSON.stringify(s);
  expect(act(s, a)).toMatch(msg);
  expect(JSON.stringify(s)).toBe(before);
}

describe('refusals leave state untouched', () => {
  it('rejects repeating an action on the same target before its cooldown', () => {
    const s = world();
    expect(act(s, { type: 'speech' })).toBeNull();
    expectRefused(s, { type: 'speech' }, /Ready again in 7 days/);
  });
  it('needs no time or capital: it works with both at zero', () => {
    const s = world();
    s.stats.ap = 0;
    s.stats.politicalCapital = 0;
    expect(act(s, { type: 'orderArrest', params: { targetId: 'rival' } })).toBeNull();
  });
  it('rejects a missing or inactive target', () => {
    const s = world();
    expectRefused(s, { type: 'praise', params: { targetId: 'nobody' } }, /does not exist/);
    expectRefused(s, { type: 'praise', params: { targetId: 'jail' } }, /out of reach/);
    expectRefused(s, { type: 'praise', params: {} }, /Choose/);
    expectRefused(s, { type: 'praise', params: { targetId: 'me' } }, /yourself/);
  });
  it('rejects unknown actions and ended runs', () => {
    const s = world();
    expectRefused(s, { type: 'launchRocket' }, /Unknown/);
    s.meta.ended = { reason: 'removedByParty', day: 0 };
    expectRefused(s, { type: 'speech' }, /ended/);
  });
  it('rejects sacking someone without a post', () => {
    const s = world();
    expectRefused(s, { type: 'sack', params: { targetId: 'rival' } }, /no post/);
  });
});

describe('cooldowns', () => {
  it('are per target: praising one person does not stop you praising another', () => {
    const s = world();
    expect(listActions(s).find((a) => a.id === 'praise')!.cooldown).toBe(7);
    expect(act(s, { type: 'praise', params: { targetId: 'rival' } })).toBeNull();
    expect(act(s, { type: 'praise', params: { targetId: 'rival' } })).toMatch(/Ready again/);
    expect(act(s, { type: 'praise', params: { targetId: 'spy' } })).toBeNull();
  });
  it('run out with time', () => {
    const s = world();
    expect(act(s, { type: 'speech' })).toBeNull();
    s.meta.day += 7;
    expect(act(s, { type: 'speech' })).toBeNull();
  });
});

describe('effects of actions', () => {
  it('surveillance always leaves a fact implicating the player', () => {
    const s = world();
    expect(act(s, { type: 'surveil', params: { targetId: 'rival' } })).toBeNull();
    const f = Object.values(s.facts).find((x) => x.kind === 'surveillance')!;
    expect(f.implicates).toEqual(['me', 'spy']);
    expect(f.knownBy).toEqual(['spy']);
  });

  it('surveillance can turn up a target secret', () => {
    let found = false;
    for (let i = 0; i < 10 && !found; i++) {
      const s = world(`spy-${i}`);
      const secret = addFact(s, { subjectId: 'rival', kind: 'debt', summary: 'gambling debts', severity: 0.5, evidence: 0.6, knownBy: [], implicates: ['rival'] });
      act(s, { type: 'surveil', params: { targetId: 'rival' } });
      found = s.facts[secret.id]!.knownBy.includes('me');
    }
    expect(found).toBe(true);
  });

  it('sacking a minister sours their faction', () => {
    const s = world();
    expect(act(s, { type: 'sack', params: { targetId: 'min' } })).toBeNull();
    expect(s.factions['blue-left']!.mood).toBeCloseTo(-0.15);
    expect(s.characters.min!.status).toBe('retired');
    expect(s.characters.mate!.memory[0]!.kind).toBe('insulted');
  });

  it('an arrest detains, leaves evidence and schedules unrest', () => {
    const s = world();
    expect(act(s, { type: 'orderArrest', params: { targetId: 'rival' } })).toBeNull();
    expect(s.characters.rival!.status).toBe('detained');
    expect(Object.values(s.facts).some((f) => f.kind === 'arrest' && f.knownBy.includes('spy'))).toBe(true);
    expect(s.queue).toHaveLength(1);
  });

  it('a broken promise is remembered on the due day', () => {
    const s = world();
    act(s, { type: 'promise', params: { targetId: 'mate', key: 'a seat on the committee', dueInDays: 30 } });
    s.meta.day = 29;
    checkPromises(s);
    expect(s.characters.mate!.memory.map((m) => m.kind)).toEqual(['favour']);
    s.meta.day = 30;
    checkPromises(s);
    expect(s.characters.mate!.memory.map((m) => m.kind)).toEqual(['favour', 'promiseBroken']);
    expect(s.promises).toHaveLength(0);
  });

  it('a kept promise is remembered warmly', () => {
    const s = world();
    act(s, { type: 'promise', params: { targetId: 'mate', key: 'funding for the bridge', dueInDays: 10 } });
    act(s, { type: 'keepPromise', params: { promiseId: s.promises[0]!.id } });
    s.meta.day = 10;
    checkPromises(s);
    expect(s.characters.mate!.memory.at(-1)!.kind).toBe('promiseKept');
  });

  it('leaking a known fact breaks a scandal and leaves a trail', () => {
    const s = world();
    const f = addFact(s, { subjectId: 'rival', kind: 'affair', summary: 'an affair', severity: 0.6, evidence: 0.7, knownBy: ['me'], implicates: [] });
    expect(act(s, { type: 'leakFact', params: { factId: f.id } })).toBeNull();
    expect(f.public).toBe(true);
    expect(Object.values(s.facts).some((x) => x.kind === 'leaker' && x.knownBy.includes('hack'))).toBe(true);
  });

  it('only your own stories can be buried', () => {
    const s = world();
    const r = rng(s.meta.rng);
    const theirs = breakScandal(s, addFact(s, { subjectId: 'rival', kind: 'x', summary: 'x', severity: 0.5, evidence: 0.5, knownBy: [], implicates: [] }), r);
    expectRefused(s, { type: 'coverUp', params: { scandalId: theirs.id, executorId: 'spy' } }, /not yours/);
    const mine = breakScandal(s, addFact(s, { subjectId: 'me', kind: 'y', summary: 'y', severity: 0.5, evidence: 0.5, knownBy: [], implicates: [] }), r);
    expect(act(s, { type: 'coverUp', params: { scandalId: mine.id, executorId: 'spy' } })).toBeNull();
    expect(mine.coverUps).toBe(1);
  });
});
