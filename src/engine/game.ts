/**
 * Public entry points: create a run, take an action. Both return new state
 * and never mutate their input.
 */
import { ensureActions, performAction, type PlayerAction } from './actions';
import { reviewGoals } from './ai';
import { initCampaign, twoParties } from './elections';
import { initElectorate } from './electorate';
import { initGovernors } from './governors';
import { initPersonal } from './personal';
import { assignDonors, generateMembers, seatNotables } from './members';
import { linkHeads } from './agencies';
import { applyNameOverrides } from './names';
import { getPack, type CountryPack, type PersonSeed } from './pack';
import { AP_PER_WEEK, newEntries } from './pipeline';
import { defaultRegime } from './regime';
import { SAVE_VERSION } from './save';
import { rng, seedRng, type Rng } from './rng';
import { resolveChoice } from './storylets';
import type { Character, GameState, LogEntry, Role, Traits } from './types';

export const STATE_VERSION = SAVE_VERSION;

export interface NewGameOptions {
  countryId: string;
  partyId: string;
  mode: 'presentDay' | 'newElection';
  seed: string;
  /** A player's private name file: display-name overrides by id. */
  nameOverrides?: Record<string, string>;
}

/** Two-decimal rounding that never yields -0 (JSON would turn it into 0). */
const round2 = (x: number) => Math.round(x * 100) / 100 + 0;

const TRAIT_KEYS: (keyof Traits)[] = ['ambition', 'loyalty', 'integrity', 'competence', 'temper', 'vanity', 'pragmatism', 'hawkishness'];

function rollTraits(r: Rng, over: Partial<Traits> = {}): Traits {
  const t = {} as Traits;
  for (const k of TRAIT_KEYS) t[k] = over[k] ?? round2(r.range(0.1, 0.9));
  return t;
}

function nameMaker(pack: CountryPack, r: Rng) {
  const taken = new Set(pack.people.map((p) => p.name).filter(Boolean));
  return () => {
    for (let i = 0; i < 200; i++) {
      const n = `${r.pick(pack.names.first)} ${r.pick(pack.names.last)}`;
      if (!taken.has(n)) {
        taken.add(n);
        return n;
      }
    }
    throw new Error('name pool exhausted');
  };
}

export function deriveRole(s: GameState): Role {
  const mine = s.parties[s.meta.playerPartyId];
  if (!mine) throw new Error('player has no party');
  if (mine.inGovernment) return 'head';
  const seats = (id: string) => s.legislature.chambers.reduce((a, ch) => a + (ch.byParty[id] ?? 0), 0);
  const largestOpposition = Object.values(s.parties)
    .filter((p) => !p.inGovernment)
    .sort((a, b) => seats(b.id) - seats(a.id) || a.id.localeCompare(b.id))[0];
  return largestOpposition?.id === mine.id ? 'opposition' : 'minorOpposition';
}

function officeFor(pack: CountryPack, role: Role): string {
  if (role === 'head') return pack.offices.head;
  if (role === 'opposition') return pack.offices.opposition;
  return pack.offices.minorOpposition;
}

function makeCharacter(seed: PersonSeed, pack: CountryPack, r: Rng, name: () => string): Character {
  const party = pack.parties.find((p) => p.id === seed.partyId);
  const faction = pack.factions.find((f) => f.id === seed.factionId);
  const base = faction?.ideology ?? party?.ideology ?? 0;
  return {
    id: seed.id,
    name: seed.name ?? name(),
    title: seed.title ?? seed.post ?? '',
    kind: seed.kind,
    partyId: seed.partyId ?? null,
    factionId: seed.factionId ?? null,
    outletId: seed.outletId ?? null,
    traits: rollTraits(r, seed.traits),
    ideology: seed.ideology ?? round2(Math.max(-1, Math.min(1, base + r.normal(0, 0.12)))),
    status: 'active',
    post: seed.post ?? null,
    bio: seed.bio ?? '',
    nickname: seed.nickname ?? '',
    ...(seed.age ? { age: seed.age } : {}),
    ...(seed.archetype ? { archetype: seed.archetype } : {}),
    ...(seed.agenda ? { agenda: seed.agenda } : {}),
    goal: { kind: 'loyal', target: null },
    memory: [],
  };
}

export function createGame(opts: NewGameOptions): GameState {
  ensureActions();
  const pack = getPack(opts.countryId);
  if (!pack.parties.some((p) => p.id === opts.partyId)) throw new Error(`Party "${opts.partyId}" is not in ${pack.name}.`);
  const rngState = seedRng(opts.seed);
  const r = rng(rngState);
  const name = nameMaker(pack, r);

  const seeds: PersonSeed[] = [...pack.people, ...pack.nations.map((n) => n.leader)];
  for (const f of pack.factions) {
    for (let i = 0; i < pack.benchPerFaction; i++) {
      seeds.push({ id: `${f.id}-mp-${i + 1}`, kind: 'legislator', partyId: f.partyId, factionId: f.id, title: 'Member of Congress' });
    }
  }
  const characters: Record<string, Character> = {};
  for (const seed of seeds) characters[seed.id] = makeCharacter(seed, pack, r, name);

  const leaderSeed = pack.people.find((p) => p.leaderOf === opts.partyId);
  if (!leaderSeed) throw new Error(`${pack.name} pack has no leader for ${opts.partyId}.`);

  const s: GameState = {
    meta: {
      version: STATE_VERSION,
      seed: opts.seed,
      rng: rngState,
      nextId: 1,
      day: 0,
      startDate: pack.startDate,
      date: pack.startDate,
      countryId: pack.id,
      mode: opts.mode,
      role: 'opposition',
      playerId: leaderSeed.id,
      playerPartyId: opts.partyId,
      termStart: null,
      ended: null,
    },
    stats: { ...pack.stats, ap: AP_PER_WEEK },
    economy: { ...pack.economy, pipeline: [] },
    characters,
    parties: Object.fromEntries(pack.parties.map((p) => [p.id, { ...p, inGovernment: p.id === pack.presentDay.governingPartyId }])),
    factions: Object.fromEntries(pack.factions.map((f) => [f.id, { ...f }])),
    legislature: { chambers: pack.chambers.map((c) => ({ ...c, byParty: { ...c.byParty } })), members: [] },
    outlets: Object.fromEntries(pack.outlets.map((o) => [o.id, { ...o, banned: false }])),
    companies: Object.fromEntries(pack.companies.map((c) => [c.id, { ...c, outletIds: [...c.outletIds], status: 'private' as const }])),
    powerBases: { ...pack.powerBases },
    regime: defaultRegime(0, pack.institutions.pressFreedom, pack.institutions.judicialIndependence),
    campaign: undefined as unknown as GameState['campaign'],
    facts: {},
    scandals: {},
    crises: {},
    bills: {},
    nations: Object.fromEntries(
      pack.nations.map((n) => [n.id, { id: n.id, name: n.name, leaderId: n.leader.id, stance: n.stance, tension: n.tension, trade: false, sanctioned: false, atWar: false, crisisId: null, treaty: n.stance === 'ally' }]),
    ),
    orders: {},
    removals: [],
    defense: { ...(pack.defense ?? { readiness: 60, munitions: 50, border: 50 }) },
    programmes: {},
    governors: {},
    aidRequests: [],
    metrics: { ...(pack.metrics ?? { petrol: 3.1, crime: 380, crossings: 60, uninsured: 8, emissions: 4800 }) },
    personal: initPersonal(undefined, ''),
    wars: {},
    electorate: initElectorate(pack),
    agencies: Object.fromEntries(pack.agencies.map((a) => [a.id, { ...a, headId: null, morale: 70 }])),
    budget: pack.budget
      ? { ...pack.budget, revenue: { ...pack.budget.revenue }, spending: { ...pack.budget.spending }, effectiveRate: 3.3, yield10: 4.2, confidence: 95, pressure: 0, defaultCrisisId: null }
      : null,
    pending: [],
    queue: [],
    promises: [],
    lastFired: {},
    flags: {
      ...(opts.mode === 'newElection' ? { openingElectionPending: true } : {}),
      ...(pack.fiscal ? { 'fiscal:fundedUntil': pack.fiscal.firstDeadline } : {}),
    },
    history: [],
  };

  s.meta.role = deriveRole(s);
  const [rightParty, leftParty] = twoParties(s);
  s.legislature.members = generateMembers(s, pack, r, name, rightParty, leftParty);
  seatNotables(
    s,
    Object.values(s.characters).filter((c) => c.kind === 'legislator' || /Senate|House Minority|Senator/.test(c.post ?? c.title)),
  );
  s.campaign = initCampaign(s, pack);
  s.governors = initGovernors(s, pack, r, name);
  assignDonors(s, r);
  linkHeads(s);
  if (s.meta.role === 'head') s.meta.termStart = pack.presentDay.termStart;
  // Every party leader holds the office their party's position gives them.
  for (const p of pack.people.filter((x) => x.leaderOf)) {
    const c = s.characters[p.id]!;
    const party = s.parties[p.leaderOf!]!;
    const role: Role = party.inGovernment ? 'head' : roleOfParty(s, party.id);
    c.post = officeFor(pack, role);
    c.title = c.post;
  }
  const player = s.characters[s.meta.playerId]!;
  player.kind = 'player';
  s.personal = initPersonal(player.age, name());
  reviewGoals(s);
  return opts.nameOverrides ? applyNameOverrides(s, opts.nameOverrides).state : s;
}

function roleOfParty(s: GameState, partyId: string): Role {
  const saved = s.meta.playerPartyId;
  s.meta.playerPartyId = partyId;
  const role = deriveRole(s);
  s.meta.playerPartyId = saved;
  return role;
}

export interface StepResult {
  state: GameState;
  log: LogEntry[];
  error: string | null;
}

/**
 * Apply one player action. `{ type: 'choose', params: { pendingId, choice } }`
 * answers a pending decision. On refusal the input state is returned as-is.
 */
export function step(state: GameState, action: PlayerAction): StepResult {
  ensureActions();
  if (state.meta.ended) return { state, log: [], error: 'The run has ended.' };
  const s = structuredClone(state);
  const marker = s.history.at(-1);
  const r = rng(s.meta.rng);
  let error: string | null;
  if (action.type === 'choose') {
    const { pendingId, choice } = (action.params ?? {}) as { pendingId?: string; choice?: number };
    const res = resolveChoice(s, String(pendingId), Number(choice), r, getPack(s.meta.countryId).storylets);
    error = res.ok ? null : res.reason;
  } else {
    error = performAction(s, action, r);
  }
  if (error) return { state, log: [], error };
  return { state: s, log: newEntries(s, marker), error: null };
}
