/**
 * Every type that lives in GameState. State is plain JSON: no classes,
 * functions, Maps, Sets or Dates. Authored content (packs, storylets) may hold
 * functions; it never enters state.
 */
import type { RngState } from './rng';

export type Role = 'head' | 'juniorPartner' | 'opposition' | 'minorOpposition' | 'extraParliamentary';
export const ROLES: readonly Role[] = ['head', 'juniorPartner', 'opposition', 'minorOpposition', 'extraParliamentary'];

export interface Traits {
  ambition: number;
  loyalty: number;
  integrity: number;
  competence: number;
  temper: number;
  vanity: number;
  pragmatism: number;
  hawkishness: number;
}

export type MemoryKind =
  | 'complimented'
  | 'favour'
  | 'promoted'
  | 'promiseKept'
  | 'insulted'
  | 'threatened'
  | 'humiliated'
  | 'promiseBroken'
  | 'sacked'
  | 'betrayed';

export interface MemoryEntry {
  about: string;
  kind: MemoryKind;
  weight: number;
  day: number;
  halfLife: number;
}

export type CharacterKind =
  | 'player'
  | 'minister'
  | 'legislator'
  | 'partyFigure'
  | 'journalist'
  | 'official'
  | 'donor'
  | 'activist'
  | 'tycoon'
  | 'officer'
  | 'personality'
  | 'judge'
  | 'foreignLeader';

export type CharacterStatus = 'active' | 'detained' | 'exiled' | 'dead' | 'retired';

export interface Goal {
  kind: 'loyal' | 'getPost' | 'protectSeat' | 'becomeLeader' | 'expose' | 'profit' | 'influence';
  target: string | null;
}

export interface Character {
  id: string;
  name: string;
  title: string;
  kind: CharacterKind;
  partyId: string | null;
  factionId: string | null;
  outletId: string | null;
  traits: Traits;
  /** −1 (left) … +1 (right) */
  ideology: number;
  status: CharacterStatus;
  post: string | null;
  /** One line of in-world background, shown on the dossier. */
  bio: string;
  goal: Goal;
  memory: MemoryEntry[];
}

export interface Party {
  id: string;
  name: string;
  shortName: string;
  colour: string;
  ideology: number;
  inGovernment: boolean;
}

export interface Faction {
  id: string;
  partyId: string;
  name: string;
  ideology: number;
  strength: number;
  mood: number;
}

export interface Chamber {
  id: string;
  name: string;
  seats: number;
  byParty: Record<string, number>;
}

export interface Outlet {
  id: string;
  name: string;
  lean: number;
  reach: number;
  relation: number;
  banned: boolean;
}

export type Sector = 'tech' | 'chips' | 'ai' | 'energy' | 'finance' | 'media' | 'defence' | 'retail' | 'crypto';

export interface Company {
  id: string;
  name: string;
  sector: Sector;
  ownerId: string;
  /** $bn */
  value: number;
  lean: number;
  status: 'private' | 'nationalised';
  outletIds: string[];
}

/** Each base's disposition toward the player, 0–100. */
export interface PowerBases {
  army: number;
  police: number;
  elites: number;
  street: number;
  foreign: number;
}

export type RegimeType = 'democracy' | 'emergency' | 'dictatorship' | 'junta' | 'revolutionary';

export interface Regime {
  type: RegimeType;
  since: number;
  pressFreedom: number;
  judicialIndependence: number;
  electionsSuspended: boolean;
}

export interface Fact {
  id: string;
  subjectId: string;
  kind: string;
  summary: string;
  severity: number;
  evidence: number;
  knownBy: string[];
  implicates: string[];
  public: boolean;
  createdDay: number;
  linkedScandalId: string | null;
}

/** Authoring shape: ids may be refs ('$player', '@role'). */
export interface FactSpec {
  subjectId: string;
  kind: string;
  summary: string;
  severity: number;
  evidence: number;
  knownBy: string[];
  implicates: string[];
  linkedScandalId?: string | null;
}

export type ScandalStage = 'rumour' | 'story' | 'investigation' | 'hearings' | 'resolved';

export interface Scandal {
  id: string;
  factId: string;
  subjectId: string;
  title: string;
  stage: ScandalStage;
  heat: number;
  evidence: number;
  severity: number;
  startedDay: number;
  stageDay: number;
  coverUps: number;
  outcome: null | 'fizzled' | 'cleared' | 'charged';
}

export interface Stats {
  approval: number;
  stability: number;
  treasury: number;
  politicalCapital: number;
  ap: number;
  leadershipSecurity: number;
}

export interface PolicySpec {
  label: string;
  growth: number;
  inflation: number;
  deficit: number;
  lagDays: number;
  durationDays: number;
}

export interface PolicyEffect extends PolicySpec {
  startDay: number;
}

export interface Economy {
  gdpGrowth: number;
  inflation: number;
  unemployment: number;
  debtToGdp: number;
  trendGrowth: number;
  naturalUnemployment: number;
  targetInflation: number;
  /** $bn per year */
  baseDeficit: number;
  /** $bn */
  gdp: number;
  pipeline: PolicyEffect[];
}

/** Ref: '$player', '@role' (cast binding) or a literal id. */
export type Ref = string;

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { flag: string; eq?: number | boolean; gte?: number }
  | { stat: keyof Stats; lt?: number; gt?: number }
  | { alive: Ref }
  | { opinion: { from: Ref; about: Ref }; lt?: number; gt?: number }
  | { factPublic: Ref; eq: boolean }
  | { role: Role[] }
  | { regime: RegimeType[] };

export type Effect =
  | { stat: keyof Stats; delta: number }
  | { memory: MemoryKind; who: Ref; about: Ref; scale?: number }
  | { flag: string; set?: number | boolean; add?: number }
  | { fact: FactSpec; bindAs?: string }
  | { schedule: { inDays: [number, number]; storylet?: string; effects?: Effect[]; when?: Condition } }
  | { policy: PolicySpec }
  | { faction: string; mood?: number; strength?: number }
  | { status: Ref; to: CharacterStatus }
  | { base: keyof PowerBases; delta: number }
  | { regime: RegimeType }
  | { log: string; tags?: string[] };

export interface PendingDecision {
  id: string;
  storyletId: string;
  cast: Record<string, string>;
  title: string;
  text: string;
  firedDay: number;
  expiresDay: number;
  interrupt: boolean;
}

export interface ScheduledItem {
  id: string;
  fireDay: number;
  cast: Record<string, string>;
  when?: Condition;
  storylet?: string;
  effects?: Effect[];
}

export interface PromiseRecord {
  id: string;
  to: string;
  key: string;
  dueDay: number;
  fulfilled: boolean;
}

export interface LogEntry {
  day: number;
  date: string;
  kind: string;
  text: string;
  tags: string[];
  refs: string[];
}

export interface Meta {
  version: number;
  seed: string;
  rng: RngState;
  nextId: number;
  day: number;
  startDate: string;
  date: string;
  countryId: string;
  mode: 'presentDay' | 'newElection';
  role: Role;
  playerId: string;
  playerPartyId: string;
  ended: null | { reason: string; day: number };
}

export interface GameState {
  meta: Meta;
  stats: Stats;
  economy: Economy;
  characters: Record<string, Character>;
  parties: Record<string, Party>;
  factions: Record<string, Faction>;
  legislature: { chambers: Chamber[] };
  outlets: Record<string, Outlet>;
  companies: Record<string, Company>;
  powerBases: PowerBases;
  regime: Regime;
  facts: Record<string, Fact>;
  scandals: Record<string, Scandal>;
  pending: PendingDecision[];
  queue: ScheduledItem[];
  promises: PromiseRecord[];
  /** storylet id → last day fired */
  lastFired: Record<string, number>;
  flags: Record<string, number | boolean>;
  history: LogEntry[];
}
