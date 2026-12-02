/**
 * Versioned save format. A save is a JSON envelope around GameState;
 * migrations upgrade older envelopes one version at a time.
 */
import { initCampaign } from './elections';
import { initElectorate } from './electorate';
import { getPack, hasPack } from './pack';
import { defaultRegime, DEFAULT_POWER_BASES } from './regime';
import type { GameState } from './types';

export const SAVE_VERSION = 14;
export const SAVE_FORMAT = 'mandate-save';

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  version: number;
  savedAt: string;
  state: GameState;
}

export class SaveError extends Error {
  override name = 'SaveError';
}

type Migration = (env: { version: number; state: Record<string, unknown> }) => void;

/** MIGRATIONS[v] upgrades a version-v save to v+1. */
export const MIGRATIONS: Record<number, Migration> = {
  // v0 saves (pre-release) had no promise list.
  0: (env) => {
    env.state.promises ??= [];
  },
  // v2 added companies, power bases, regime, outlet bans and character bios.
  1: (env) => {
    const st = env.state as Record<string, any>;
    st.companies ??= {};
    st.powerBases ??= { ...DEFAULT_POWER_BASES };
    st.regime ??= defaultRegime(st.meta?.day ?? 0);
    for (const o of Object.values(st.outlets ?? {}) as Record<string, unknown>[]) o.banned ??= false;
    for (const c of Object.values(st.characters ?? {}) as Record<string, unknown>[]) c.bio ??= '';
  },
  // v3 added the campaign, the player's term start and press nicknames.
  2: (env) => {
    const st = env.state as Record<string, any>;
    for (const c of Object.values(st.characters ?? {}) as Record<string, unknown>[]) c.nickname ??= '';
    st.meta.termStart ??= st.meta.role === 'head' && hasPack(st.meta.countryId) ? getPack(st.meta.countryId).presentDay.termStart : null;
    if (!st.campaign && hasPack(st.meta.countryId)) st.campaign = initCampaign(st as GameState, getPack(st.meta.countryId));
  },
  // v4 added crises.
  3: (env) => {
    (env.state as Record<string, any>).crises ??= {};
  },
  // v5 added bills and executive orders.
  4: (env) => {
    const st = env.state as Record<string, any>;
    st.bills ??= {};
    st.orders ??= {};
  },
  // v6 added nations.
  5: (env) => {
    (env.state as Record<string, any>).nations ??= {};
  },
  // v7 added the 535 (older saves keep bloc voting) and per-member whipping.
  6: (env) => {
    const st = env.state as Record<string, any>;
    st.legislature.members ??= [];
    for (const b of Object.values(st.bills ?? {}) as Record<string, any>[]) {
      b.memberWhip ??= [];
      b.memberDeals ??= [];
    }
  },
  // v8 added public finances.
  7: (env) => {
    const st = env.state as Record<string, any>;
    if (st.budget === undefined) {
      const pb = hasPack(st.meta.countryId) ? getPack(st.meta.countryId).budget : null;
      st.budget = pb ? { ...pb, revenue: { ...pb.revenue }, spending: { ...pb.spending }, effectiveRate: 3.3, yield10: 4.2, confidence: 95, pressure: 0, defaultCrisisId: null } : null;
    }
  },
  // v9 added agencies.
  8: (env) => {
    const st = env.state as Record<string, any>;
    if (!st.agencies) {
      const pack = hasPack(st.meta.countryId) ? getPack(st.meta.countryId) : null;
      st.agencies = pack ? Object.fromEntries(pack.agencies.map((a) => [a.id, { ...a, headId: null, morale: 70 }])) : {};
    }
  },
  // v10 added impeachment and the 25th Amendment.
  9: (env) => {
    (env.state as Record<string, any>).removals ??= [];
  },
  // v11 added voter blocs and issue salience.
  10: (env) => {
    const st = env.state as Record<string, any>;
    if (st.electorate === undefined) st.electorate = hasPack(st.meta.countryId) ? initElectorate(getPack(st.meta.countryId)) : null;
  },
  // v12 added defence, spending programmes, wars as campaigns and emergency expiry.
  11: (env) => {
    const st = env.state as Record<string, any>;
    const pack = hasPack(st.meta.countryId) ? getPack(st.meta.countryId) : null;
    st.defense ??= { ...(pack?.defense ?? { readiness: 60, munitions: 50, border: 50 }) };
    st.programmes ??= {};
    if (!st.wars) {
      st.wars = {};
      for (const n of Object.values(st.nations ?? {}) as Record<string, any>[]) {
        if (!n.atWar) continue;
        const id = `war-${n.id}`;
        st.wars[id] = { id, nationId: n.id, startedDay: st.meta.day, level: 1, momentum: 0, casualties: 0, weariness: 10, authorized: false, talks: 0, blockade: false, coalition: [], spent: 0, withdrawBy: null, outcome: null, endedDay: null };
      }
    }
    if (pack) {
      const seeds = [...pack.people, ...pack.nations.map((n) => n.leader)];
      for (const sd of seeds) {
        const c = st.characters?.[sd.id];
        if (!c) continue;
        if (sd.archetype) c.archetype ??= sd.archetype;
        if (sd.agenda) c.agenda ??= sd.agenda;
      }
    }
    if (st.regime?.type === 'emergency' && st.regime.until == null) {
      st.regime.until = st.meta.day + 90;
      st.regime.extensions = 0;
    }
  },
  // v13 added running mates, conventions, debates and campaign managers.
  12: (env) => {
    const c = (env.state as Record<string, any>).campaign;
    if (c) {
      c.runningMates ??= {};
      c.bounces ??= [];
      c.debate ??= null;
      c.debates ??= [];
      c.managers ??= {};
    }
  },
  // v14 added governors, disaster aid, national metrics, treaties and the player's health.
  13: (env) => {
    const st = env.state as Record<string, any>;
    const pack = hasPack(st.meta.countryId) ? getPack(st.meta.countryId) : null;
    st.governors ??= {};
    st.aidRequests ??= [];
    st.metrics ??= { ...(pack?.metrics ?? { petrol: 3.1, crime: 380, crossings: 60, uninsured: 8, emissions: 4800 }) };
    st.personal ??= { health: 70, stress: 20, spouse: '', recordsPublic: false };
  },
};

export function serialize(s: GameState): string {
  const env: SaveEnvelope = { format: SAVE_FORMAT, version: SAVE_VERSION, savedAt: s.meta.date, state: s };
  return JSON.stringify(env);
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

export function deserialize(text: string): GameState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SaveError('This file is not a save: it is not valid JSON.');
  }
  if (!isObject(raw) || raw.format !== SAVE_FORMAT) throw new SaveError('This file is not a Mandate save.');
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 0) {
    throw new SaveError('This save has no readable version number.');
  }
  if (raw.version > SAVE_VERSION) {
    throw new SaveError(`This save comes from a newer version of the game (v${raw.version}); this build reads up to v${SAVE_VERSION}.`);
  }
  if (!isObject(raw.state) || !isObject(raw.state.meta) || !isObject(raw.state.stats)) {
    throw new SaveError('This save is damaged: the game state is missing.');
  }
  const env = { version: raw.version, state: raw.state };
  while (env.version < SAVE_VERSION) {
    const m = MIGRATIONS[env.version];
    if (!m) throw new SaveError(`No upgrade path from save version ${env.version}.`);
    m(env);
    env.version += 1;
  }
  (env.state.meta as Record<string, unknown>).version = SAVE_VERSION;
  return env.state as unknown as GameState;
}
