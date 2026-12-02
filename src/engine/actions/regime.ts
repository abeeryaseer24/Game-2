/**
 * The slide into dictatorship (head of government) and the road to
 * revolution (opposition). Every step works now and costs later.
 */
import { outletOwner } from '../business';
import { addPolicy } from '../economy';
import { addStat } from '../effects';
import { addFact } from '../facts';
import { log } from '../log';
import { clamp, remember } from '../memory';
import { resolveUprising, setRegime } from '../regime';
import { declareEmergency, endEmergency, EMERGENCY, extendEmergency, extensionCost, restoreConstitution } from '../emergency';
import type { Rng } from '../rng';
import type { Character, GameState, PowerBases, Role } from '../types';
import { registerAction, type Params } from './registry';

const OPPOSITION: Role[] = ['opposition', 'minorOpposition', 'extraParliamentary'];

function base(s: GameState, key: keyof PowerBases, delta: number): void {
  s.powerBases[key] = clamp(0, 100, s.powerBases[key] + delta);
}

function pickActive(s: GameState, kind: Character['kind'], r: Rng, prefer?: (c: Character) => number): Character | undefined {
  const xs = Object.values(s.characters).filter((c) => c.kind === kind && c.status === 'active' && c.id !== s.meta.playerId);
  return prefer ? r.weighted(xs, prefer) : xs.length ? r.pick(xs) : undefined;
}

export function registerRegimeActions(): void {
  // ── Head of government ────────────────────────────────────────────────
  registerAction({
    id: 'declareEmergency',
    label: 'Declare a state of emergency',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 3, pc: 10 }),
    validate: (s) => {
      if (s.regime.type !== 'democracy') return 'The country is not under ordinary rule.';
      if (s.powerBases.army < 50) return 'The generals will not back it.';
      return null;
    },
    resolve: (s) => {
      declareEmergency(s);
      base(s, 'street', -5);
    },
  });

  registerAction({
    id: 'extendEmergency',
    label: 'Extend the state of emergency',
    roles: ['head'],
    dark: true,
    cost: (s) => ({ ap: 2, pc: extensionCost(s) }),
    validate: (s) => {
      if (s.regime.type !== 'emergency') return 'There is no emergency to extend.';
      if ((s.regime.extensions ?? 0) >= EMERGENCY.maxExtensions) return 'The courts and Congress will not accept another extension. Lift it or let it lapse.';
      if ((s.regime.extensions ?? 0) >= 2 && s.powerBases.army < 55) return 'The generals will not back a third extension.';
      return null;
    },
    resolve: (s) => extendEmergency(s),
  });

  registerAction({
    id: 'liftEmergency',
    label: 'Lift the state of emergency',
    cooldown: 0,
    roles: ['head'],
    cost: () => ({ ap: 1, pc: 0 }),
    validate: (s) => (s.regime.type === 'emergency' ? null : 'There is no emergency to lift.'),
    resolve: (s) => endEmergency(s, 'lifted'),
  });

  registerAction({
    id: 'restoreElections',
    label: 'Restore the election calendar',
    roles: ['head'],
    cost: () => ({ ap: 1, pc: 3 }),
    validate: (s) => (s.regime.electionsSuspended && s.regime.type === 'emergency' ? null : 'Elections are not suspended under an emergency.'),
    resolve: (s) => {
      s.regime.electionsSuspended = false;
      base(s, 'foreign', 10);
      log(s, 'action', 'The election calendar is restored. The next vote goes ahead on its date.', { tags: ['action', 'regime'] });
    },
  });

  registerAction({
    id: 'restoreConstitution',
    label: 'Restore the constitution',
    roles: ['head'],
    cost: () => ({ ap: 3, pc: 10 }),
    validate: (s) => (s.regime.type === 'dictatorship' || s.regime.type === 'revolutionary' ? null : 'The constitution is in force.'),
    resolve: (s) => restoreConstitution(s),
  });

  registerAction<{ outletId?: string }>({
    id: 'shutOutlet',
    label: 'Close down a news outlet',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 2, pc: 6 }),
    validate: (s, p) => {
      if (s.regime.type === 'democracy') return 'The courts would reopen it by Friday. Not under ordinary rule.';
      const o = typeof p.outletId === 'string' ? s.outlets[p.outletId] : undefined;
      if (!o) return 'No such outlet.';
      if (o.banned) return `${o.name} is already closed.`;
      return null;
    },
    resolve: (s, p) => {
      const o = s.outlets[p.outletId as string]!;
      o.banned = true;
      s.regime.pressFreedom = clamp(0, 100, s.regime.pressFreedom - 15);
      const owner = outletOwner(s, o.id);
      if (owner && s.characters[owner]) remember(s.characters[owner]!, s.meta.playerId, 'betrayed', s.meta.day);
      for (const c of Object.values(s.characters)) {
        if (c.outletId === o.id && c.status === 'active') remember(c, s.meta.playerId, 'humiliated', s.meta.day);
      }
      base(s, 'foreign', -5);
      log(s, 'action', `Police seal the offices of ${o.name}. Its website goes dark at midnight.`, { tags: ['action', 'regime', 'dark'], refs: [o.id] });
    },
  });

  registerAction({
    id: 'purgeCourts',
    label: 'Purge the courts',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 3, pc: 10 }),
    validate: (s) => (s.regime.type === 'democracy' ? 'Not under ordinary rule.' : null),
    resolve: (s, _p, r) => {
      s.regime.judicialIndependence = clamp(0, 100, s.regime.judicialIndependence - 40);
      const official = pickActive(s, 'official', r);
      addFact(s, {
        subjectId: s.meta.playerId,
        kind: 'courtPurge',
        summary: 'the lists of judges marked for removal',
        severity: 0.6,
        evidence: 0.6,
        knownBy: official ? [official.id] : [],
        implicates: official ? [s.meta.playerId, official.id] : [s.meta.playerId],
      });
      base(s, 'elites', -5);
      log(s, 'action', 'Forty judges are retired by decree. Their replacements are sworn in the same afternoon.', { tags: ['action', 'regime', 'dark'] });
    },
  });

  registerAction({
    id: 'suspendElections',
    label: 'Suspend elections',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 3, pc: 15 }),
    validate: (s) => {
      if (s.regime.type !== 'emergency') return 'Only under a state of emergency.';
      if (s.regime.electionsSuspended) return 'Elections are already suspended.';
      return null;
    },
    resolve: (s) => {
      s.regime.electionsSuspended = true;
      base(s, 'foreign', -25);
      base(s, 'army', -10);
      log(s, 'action', 'Elections are postponed "until order is fully restored". No date is given.', { tags: ['action', 'regime', 'dark'] });
    },
  });

  registerAction({
    id: 'proclaimRule',
    label: 'Rule by decree',
    roles: ['head'],
    dark: true,
    cost: () => ({ ap: 4, pc: 20 }),
    validate: (s) => {
      if (s.regime.type !== 'emergency') return 'Only from a state of emergency.';
      if (!s.regime.electionsSuspended) return 'Elections must be suspended first.';
      if (s.regime.judicialIndependence >= 40) return 'The courts would strike it down.';
      if (s.powerBases.army < 60) return 'The army is not yet yours.';
      return null;
    },
    resolve: (s) => {
      setRegime(s, 'dictatorship');
      s.stats.leadershipSecurity = 100;
      base(s, 'foreign', -20);
      log(s, 'action', 'You sign the decree at a desk that once belonged to people who were voted out. Nobody will vote you out.', {
        tags: ['action', 'regime', 'dark'],
      });
    },
  });

  // ── Opposition ────────────────────────────────────────────────────────
  registerAction({
    id: 'organiseRally',
    label: 'Organise a rally',
    cooldown: 14,
    roles: OPPOSITION,
    cost: () => ({ ap: 2, pc: 0 }),
    resolve: (s) => {
      const anger = s.regime.type === 'democracy' ? 0 : 2;
      base(s, 'street', 5 + anger);
      log(s, 'action', anger ? 'They came despite the curfew. More than last time.' : 'A good crowd, good weather, a good speech.', {
        tags: ['action', 'street'],
      });
    },
  });

  registerAction({
    id: 'buildNetwork',
    label: 'Build an underground network',
    cooldown: 14,
    roles: OPPOSITION,
    dark: true,
    cost: () => ({ ap: 2, pc: 2 }),
    resolve: (s, _p, r) => {
      base(s, 'street', 3);
      const activist = pickActive(s, 'activist', r);
      addFact(s, {
        subjectId: s.meta.playerId,
        kind: 'network',
        summary: 'a network of cells organised by your office',
        severity: 0.4,
        evidence: 0.4,
        knownBy: activist ? [activist.id] : [],
        implicates: [s.meta.playerId],
      });
      log(s, 'action', 'Cells of five, none knowing the others. Phones left at home.', { tags: ['action', 'street', 'dark'] });
    },
  });

  registerAction({
    id: 'courtOfficers',
    label: 'Sound out army officers',
    cooldown: 21,
    roles: OPPOSITION,
    dark: true,
    cost: () => ({ ap: 3, pc: 5 }),
    validate: (s) => (Object.values(s.characters).some((c) => c.kind === 'officer' && c.status === 'active') ? null : 'There is no officer to approach.'),
    resolve: (s, _p, r) => {
      const officer = pickActive(s, 'officer', r, (c) => Math.max(0.05, 0.2 + c.traits.ambition - c.traits.loyalty / 2))!;
      base(s, 'army', 6);
      remember(officer, s.meta.playerId, 'favour', s.meta.day);
      addFact(s, {
        subjectId: s.meta.playerId,
        kind: 'sedition',
        summary: `your private meetings with ${officer.name}`,
        severity: 0.85,
        evidence: 0.5,
        knownBy: [officer.id],
        implicates: [s.meta.playerId, officer.id],
      });
      log(s, 'action', `A walk in the park with ${officer.name}. Nothing is said that could be repeated in court. Almost nothing.`, {
        tags: ['action', 'army', 'dark'],
        refs: [officer.id],
      });
    },
  });

  registerAction({
    id: 'generalStrike',
    label: 'Call a general strike',
    roles: OPPOSITION,
    cost: () => ({ ap: 3, pc: 5 }),
    validate: (s) => (s.powerBases.street < 40 ? 'Not enough people would walk out yet.' : null),
    resolve: (s) => {
      addStat(s, 'stability', -10);
      base(s, 'street', 5);
      addPolicy(s, { label: 'General strike', growth: -0.5, inflation: 0.1, deficit: 0, lagDays: 7, durationDays: 45 });
      log(s, 'action', 'The ports close, then the railways, then the schools. The capital is silent by noon.', { tags: ['action', 'street'] });
    },
  });

  registerAction({
    id: 'launchUprising',
    label: 'Launch an uprising',
    roles: OPPOSITION,
    dark: true,
    cost: () => ({ ap: 5, pc: 0 }),
    validate: (s) => (s.powerBases.street < 50 ? 'The street is not ready. It would be a massacre.' : null),
    resolve: (s, _p: Params, r) => {
      const outcome = resolveUprising(s, r);
      if (outcome !== 'success') s.meta.ended = { reason: outcome, day: s.meta.day };
    },
  });
}
