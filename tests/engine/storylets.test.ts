import { describe, expect, it } from 'vitest';
import { lintStorylets } from '../../src/engine/lint';
import { rng } from '../../src/engine/rng';
import {
  castRoles,
  expirePending,
  fireStorylet,
  isEligible,
  resolveChoice,
  rollStorylets,
  sel,
  type Storylet,
} from '../../src/engine/storylets';
import { renderTemplate } from '../../src/engine/templates';
import { makeState, person } from '../helpers';

const ministers = () => [
  person('m1', { kind: 'minister', post: 'Treasury', name: 'Ruth Calder', traits: { ambition: 0.9 } as never }),
  person('m2', { kind: 'minister', post: 'Defence', name: 'Owen Marsh', traits: { ambition: 0.2 } as never }),
];

const sackable: Storylet = {
  id: 'ambitious-minister',
  countries: ['*'],
  roles: ['head'],
  cast: { minister: { from: sel.cabinet, where: (c) => c.traits.ambition > 0.7 } },
  title: '{minister.name} is briefing against you',
  text: 'Word reaches you that the {minister.post} secretary has been talking.',
  choices: [
    { label: 'Have it out with {minister.name}', cost: { ap: 2 }, effects: [{ memory: 'insulted', who: '@minister', about: '$player' }] },
    { label: 'Let it go', effects: [{ flag: 'ignoredBriefing', set: true }] },
  ],
};

describe('casting and eligibility', () => {
  it('casts only characters who match', () => {
    const s = makeState('t', ministers());
    const cast = castRoles(s, sackable, rng(s.meta.rng));
    expect(cast).toEqual({ minister: 'm1' });
  });

  it('cannot cast when nobody matches', () => {
    const s = makeState('t', [ministers()[1]!]);
    expect(castRoles(s, sackable, rng(s.meta.rng))).toBeNull();
  });

  it('casts the same person for the same seed', () => {
    const open: Storylet = { ...sackable, cast: { minister: { from: sel.cabinet } } };
    const a = makeState('same', ministers());
    const b = makeState('same', ministers());
    expect(castRoles(a, open, rng(a.meta.rng))).toEqual(castRoles(b, open, rng(b.meta.rng)));
  });

  it('respects role, country, once and cooldown', () => {
    const s = makeState('t', ministers());
    expect(isEligible(s, sackable)).toBe(true);
    expect(isEligible(s, { ...sackable, countries: ['uk'] })).toBe(false);
    s.meta.role = 'opposition';
    expect(isEligible(s, sackable)).toBe(false);
    s.meta.role = 'head';
    s.lastFired[sackable.id] = 0;
    s.meta.day = 10;
    expect(isEligible(s, { ...sackable, cooldownDays: 30 })).toBe(false);
    s.meta.day = 31;
    expect(isEligible(s, { ...sackable, cooldownDays: 30 })).toBe(true);
    expect(isEligible(s, { ...sackable, once: true })).toBe(false);
  });

  it('fires a once-only storylet exactly once over a long run', () => {
    const s = makeState('t', ministers());
    const r = rng(s.meta.rng);
    const lib = [{ ...sackable, once: true, interrupt: false }];
    let fired = 0;
    for (let d = 1; d <= 1000; d++) {
      s.meta.day = d;
      const before = s.pending.length;
      rollStorylets(s, r, lib);
      if (s.pending.length > before) fired++;
      s.pending = [];
    }
    expect(fired).toBe(1);
  });
});

describe('templates', () => {
  it('fills cast names and posts', () => {
    const s = makeState('t', ministers());
    expect(renderTemplate('{minister.name} resigns from {minister.post}', s, { minister: 'm1' })).toBe(
      'Ruth Calder resigns from Treasury',
    );
    expect(renderTemplate('{player.name} on {date}', s, {})).toBe('Eleanor Whitcombe on 2026-12-01');
    expect(renderTemplate('{ghost.name}', s, {})).toBe('[?]');
  });
});

describe('pending decisions', () => {
  it('resolving a choice pays its cost and applies effects', () => {
    const s = makeState('t', ministers());
    const r = rng(s.meta.rng);
    fireStorylet(s, sackable, { minister: 'm1' }, r);
    const p = s.pending[0]!;
    expect(p.title).toBe('Ruth Calder is briefing against you');
    expect(resolveChoice(s, p.id, 0, r, [sackable])).toEqual({ ok: true });
    expect(s.stats.ap).toBe(8);
    expect(s.characters.m1!.memory[0]!.kind).toBe('insulted');
    expect(s.pending).toHaveLength(0);
  });

  it('refuses an unaffordable choice and leaves the decision open', () => {
    const s = makeState('t', ministers());
    s.stats.ap = 1;
    const r = rng(s.meta.rng);
    fireStorylet(s, sackable, { minister: 'm1' }, r);
    const res = resolveChoice(s, s.pending[0]!.id, 0, r, [sackable]);
    expect(res.ok).toBe(false);
    expect(s.pending).toHaveLength(1);
  });

  it('an ignored decision expires into its default choice', () => {
    const s = makeState('t', ministers());
    const r = rng(s.meta.rng);
    fireStorylet(s, sackable, { minister: 'm1' }, r);
    s.meta.day = 7;
    expirePending(s, r, [sackable]);
    expect(s.pending).toHaveLength(0);
    expect(s.flags.ignoredBriefing).toBe(true);
  });
});

describe('lint', () => {
  it('passes a well-formed storylet', () => {
    expect(lintStorylets([sackable])).toEqual([]);
  });

  it('flags bad placeholders, unknown roles, missing schedules and orphans', () => {
    const bad: Storylet = {
      id: 'bad',
      countries: ['*'],
      roles: '*',
      title: '{ghost.name} appears',
      text: '',
      choices: [
        {
          label: 'x',
          effects: [{ memory: 'insulted', who: '@phantom', about: '$player' }, { schedule: { inDays: [1, 2], storylet: 'nowhere' } }],
        },
      ],
    };
    const orphan: Storylet = { id: 'orphan', countries: ['*'], roles: '*', queuedOnly: true, title: 't', text: 't', choices: [] };
    const errors = lintStorylets([bad, orphan, { ...orphan }]).join('\n');
    expect(errors).toContain('{ghost.name}');
    expect(errors).toContain('@phantom');
    expect(errors).toContain('"nowhere"');
    expect(errors).toContain('orphan: queued-only');
    expect(errors).toContain('orphan: duplicate id');
  });

  it('lets a queued storylet use roles its scheduler binds', () => {
    const first: Storylet = {
      id: 'first',
      countries: ['*'],
      roles: '*',
      cast: { donor: { from: sel.all } },
      title: 't',
      text: 't',
      choices: [{ label: 'take it', effects: [{ schedule: { inDays: [30, 60], storylet: 'second' } }] }],
    };
    const second: Storylet = { id: 'second', countries: ['*'], roles: '*', queuedOnly: true, title: '{donor.name} calls', text: '', choices: [] };
    expect(lintStorylets([first, second])).toEqual([]);
  });
});
