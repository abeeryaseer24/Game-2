import { defaultRegime, DEFAULT_POWER_BASES } from '../src/engine/regime';
import { seedRng } from '../src/engine/rng';
import type { Character, GameState, Traits } from '../src/engine/types';

export const TRAITS: Traits = {
  ambition: 0.5,
  loyalty: 0.5,
  integrity: 0.5,
  competence: 0.5,
  temper: 0.5,
  vanity: 0.5,
  pragmatism: 0.5,
  hawkishness: 0.5,
};

export function person(id: string, over: Partial<Character> = {}): Character {
  return {
    id,
    name: `Person ${id}`,
    title: '',
    kind: 'partyFigure',
    partyId: 'blue',
    factionId: null,
    outletId: null,
    traits: { ...TRAITS, ...(over.traits ?? {}) },
    ideology: 0,
    status: 'active',
    post: null,
    bio: '',
    nickname: '',
    goal: { kind: 'loyal', target: null },
    memory: [],
    ...over,
    ...(over.traits ? { traits: { ...TRAITS, ...over.traits } } : {}),
  };
}

/** A small hand-built world for unit tests that don't need a country pack. */
export function makeState(seed = 'test', extra: Character[] = []): GameState {
  const chars: Character[] = [person('me', { kind: 'player', name: 'Eleanor Whitcombe' }), ...extra];
  return {
    meta: {
      version: 1,
      seed,
      rng: seedRng(seed),
      nextId: 1,
      day: 0,
      startDate: '2026-12-01',
      date: '2026-12-01',
      countryId: 'test',
      mode: 'presentDay',
      role: 'head',
      playerId: 'me',
      playerPartyId: 'blue',
      termStart: '2025-01-20',
      ended: null,
    },
    stats: { approval: 50, stability: 60, treasury: 100, politicalCapital: 20, ap: 10, leadershipSecurity: 70 },
    economy: {
      gdpGrowth: 2,
      inflation: 2,
      unemployment: 4.5,
      debtToGdp: 100,
      trendGrowth: 2,
      naturalUnemployment: 4.5,
      targetInflation: 2,
      baseDeficit: 1200,
      gdp: 28000,
      pipeline: [],
    },
    characters: Object.fromEntries(chars.map((c) => [c.id, c])),
    parties: {
      blue: { id: 'blue', name: 'Blue Party', shortName: 'Blue', colour: '#1F3F8C', ideology: -0.3, inGovernment: true },
      red: { id: 'red', name: 'Red Party', shortName: 'Red', colour: '#B5121B', ideology: 0.4, inGovernment: false },
    },
    factions: {
      'blue-left': { id: 'blue-left', partyId: 'blue', name: 'Left wing', ideology: -0.6, strength: 0.4, mood: 0 },
    },
    legislature: { chambers: [{ id: 'lower', name: 'Lower', seats: 100, byParty: { blue: 55, red: 45 } }], members: [] },
    outlets: { paper: { id: 'paper', name: 'The Ledger', lean: 0, reach: 0.6, relation: 0, banned: false } },
    companies: {},
    powerBases: { ...DEFAULT_POWER_BASES },
    regime: defaultRegime(),
    campaign: {
      funds: { red: 30, blue: 30 },
      raised: {},
      spent: {},
      groups: {},
      effort: {},
      nominees: {},
      primary: null,
      polls: [],
      results: [],
      nextElection: { date: '2028-11-07', kind: 'presidential' },
      senate: {},
    },
    facts: {},
    scandals: {},
    crises: {},
    bills: {},
    nations: {},
    budget: null,
    agencies: {},
    orders: {},
    removals: [],
    defense: { readiness: 60, munitions: 50, border: 50 },
    programmes: {},
    wars: {},
    electorate: null,
    pending: [],
    queue: [],
    promises: [],
    lastFired: {},
    flags: {},
    history: [],
  };
}
