/**
 * Every type that lives in GameState. State is plain JSON: no classes,
 * functions, Maps, Sets or Dates. Authored content (packs, storylets) may hold
 * functions; it never enters state.
 */
import type { Agency } from './agencies';
import type { Budget } from './finance';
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
  | 'athlete'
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
  /** What the papers call them. */
  nickname: string;
  /** The kind of figure they are, in a phrase. */
  archetype?: string;
  /** What they are after right now. */
  agenda?: string;
  /** Years; only tracked for people whose age matters (judges). */
  age?: number;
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

/** One seat in the legislature: lightweight, not a full character. */
export interface Member {
  id: string;
  name: string;
  chamber: string;
  state: string;
  /** House district number, or Senate class. */
  seat: number;
  party: string;
  faction: string | null;
  ideology: number;
  loyalty: number;
  rebel: number;
  seniority: number;
  /** −1 … 1: how this member feels about the player. */
  grudge: number;
  /** Seat lean in points, positive toward the right party. */
  lean: number;
  /** Company or group ids that fund them. */
  donors: string[];
  /** Linked full character, for notable members. */
  characterId: string | null;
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

export type Sector = 'tech' | 'chips' | 'ai' | 'energy' | 'finance' | 'media' | 'defence' | 'retail' | 'crypto' | 'pharma' | 'autos' | 'airlines' | 'agriculture' | 'telecom' | 'sports' | 'prisons';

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
  /** Headquarters state, where closures and layoffs land. */
  hqState?: string;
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
  /** Day a state of emergency lapses unless extended. */
  until?: number | null;
  extensions?: number;
  /** Press freedom before the emergency, to restore toward when it ends. */
  pressBefore?: number;
}

/** Static pack data: one unit that awards electoral votes. */
export interface ElectoralUnit {
  id: string;
  name: string;
  state: string;
  ev: number;
  /** Partisan lean in points, positive = the first (right) party. */
  lean: number;
  /** Votes cast, millions. Districts carry 0 here (their voters count in the statewide unit). */
  votes: number;
  close: number;
  x: number;
  y: number;
  senateClasses: (1 | 2 | 3)[];
  districtTurnout?: number;
}

export type GroupKind = 'committee' | 'superPac' | 'interest' | 'stateNetwork';

export interface FundingGroup {
  id: string;
  name: string;
  kind: GroupKind;
  /** −1 left … +1 right */
  lean: number;
  issue: string;
  /** $M a month in an ordinary month; election years multiply it. */
  capacity: number;
  /** −1 … 1, toward the player */
  relation: number;
  tycoonId: string | null;
  stateId: string | null;
  /** Party this group backs this cycle, once it decides. */
  backing: string | null;
}

export interface UnitEffort {
  ads: Record<string, number>;
  offices: Record<string, number>;
  rallies: Record<string, number>;
}

export interface Primary {
  partyId: string;
  candidates: string[];
  delegates: Record<string, number>;
  /** Contest dates with the share of all delegates awarded that day. */
  schedule: { date: string; label: string; share: number }[];
  next: number;
  winner: string | null;
}

export interface Poll {
  date: string;
  pollster: string;
  /** Two-party share for each party, national. */
  national: Record<string, number>;
  states: Record<string, Record<string, number>>;
  /** Two-party share for the right party within each voter bloc. */
  blocs?: Record<string, number>;
}

export interface UnitResult {
  share: Record<string, number>;
  winner: string;
  /** Hour (Eastern) the race is called on election night. */
  calledAt: number;
}

export interface ElectionResult {
  date: string;
  kind: 'presidential' | 'midterm';
  nominees: Record<string, string>;
  winner: string | null;
  ev: Record<string, number>;
  popular: Record<string, number>;
  units: Record<string, UnitResult>;
  houseBefore: Record<string, number>;
  houseAfter: Record<string, number>;
  senateBefore: Record<string, number>;
  senateAfter: Record<string, number>;
}

/** A temporary lift in the national vote (a convention, a debate win) that fades to nothing over `days`. */
export interface Bounce {
  partyId: string;
  points: number;
  day: number;
  days: number;
  source: string;
}

export type DebateApproach = 'record' | 'attack' | 'pivot' | 'zinger';

export interface DebateRound {
  issue: string;
  question: string;
  approach: DebateApproach | null;
  mine: number;
  theirs: number;
  text: string;
}

export interface Debate {
  label: string;
  date: string;
  /** Character ids on stage, the player's side first. */
  speakers: [string, string];
  rounds: DebateRound[];
  /** Index of the round waiting for an answer. */
  round: number;
  /** Margin for the player's side, and the share of viewers who said the player's side won. */
  result: null | { margin: number; snap: number };
}

export type ManagerStyle = 'data' | 'field' | 'message';

export interface Campaign {
  /** $M in each party's war chest. */
  funds: Record<string, number>;
  raised: Record<string, number>;
  spent: Record<string, number>;
  groups: Record<string, FundingGroup>;
  effort: Record<string, UnitEffort>;
  nominees: Record<string, string>;
  primary: Primary | null;
  polls: Poll[];
  results: ElectionResult[];
  nextElection: { date: string; kind: 'presidential' | 'midterm' };
  /** Senate holder by "STATE:class". */
  senate: Record<string, string>;
  /** Each nominee's running mate this cycle. */
  runningMates: Record<string, string>;
  bounces: Bounce[];
  /** The debate on stage now, waiting for the player's answers. */
  debate: Debate | null;
  /** Debates finished this cycle. */
  debates: Debate[];
  /** Each party's campaign manager this cycle. */
  managers: Record<string, ManagerStyle>;
}

export interface Crisis {
  id: string;
  kind: string;
  title: string;
  /** 0–1 */
  severity: number;
  startedDay: number;
  /** Day it resolves on its own; null runs until something ends it. */
  endsDay: number | null;
  /** 0–1: how well the response is going. */
  response: number;
  /** Stat change per day at full severity and no response. */
  daily: Partial<Record<keyof Stats, number>>;
  ministerId: string | null;
  checkInEvery: number;
  checkInStorylet: string | null;
  nextCheckIn: number;
  outcome: null | 'handled' | 'botched' | 'ended';
}

export interface CrisisSpec {
  kind: string;
  title: string;
  severity: number;
  days: [number, number] | null;
  daily: Partial<Record<keyof Stats, number>>;
  minister?: Ref;
  checkInEvery?: number;
  checkInStorylet?: string;
  /** Growth points lost while it lasts. */
  growthHit?: number;
  response?: number;
}

export type BillStage = 'house' | 'senate' | 'president' | 'law' | 'dead' | 'vetoed' | 'struck';

export interface VoteRecord {
  chamber: string;
  day: number;
  yes: number;
  no: number;
  needed: number;
  passed: boolean;
  byParty: Record<string, [yes: number, no: number]>;
  /** One character per member in legislature order: '1' yes, '0' no, '-' not in this chamber. */
  roll?: string;
}

export interface BillState {
  id: string;
  billId: string;
  sponsorParty: string;
  stage: BillStage;
  introducedDay: number;
  nextVoteDay: number;
  whip: number;
  deals: number;
  /** Members personally whipped or bought for this bill. */
  memberWhip: string[];
  memberDeals: string[];
  votes: VoteRecord[];
  enactedDay: number | null;
}

export type Stance = 'ally' | 'partner' | 'neutral' | 'rival' | 'adversary';

export interface Nation {
  id: string;
  name: string;
  leaderId: string;
  stance: Stance;
  /** 0–100 */
  tension: number;
  trade: boolean;
  sanctioned: boolean;
  atWar: boolean;
  crisisId: string | null;
  /** A mutual-defence treaty with the player's country. */
  treaty?: boolean;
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
  | { crisis: CrisisSpec; bindAs?: string }
  | { crisisResponse: Ref; delta: number }
  | { endCrisis: Ref; outcome: 'handled' | 'botched' | 'ended' }
  | { group: string; relation: number }
  | { budget: string; delta: number }
  | { funds: number }
  | { review: string }
  | { counsel: 'independent' | 'loyal' | 'fire' }
  | { justice: 'ideologue' | 'moderate' | 'loyalist' }
  | { finance: 'raiseCeiling' | 'pressureFed' }
  | { world: 'backDown' | 'hold' | 'escalate' | 'ceasefire'; about: Ref }
  | { fiscal: 'fundYear' | 'fundShort' | 'deal' | 'refuse' | 'block' | 'holdFirm' | 'giveIn' }
  | { regime: RegimeType }
  | { removal: RemovalChoice }
  | { issue: string; salience: number }
  | { convention: 'unity' | 'base' | 'middle' }
  | { log: string; tags?: string[] };

export type RemovalKind = 'impeachment' | 'twentyFifth';
export type RemovalStage = 'inquiry' | 'house' | 'trial' | 'contest' | 'closed';
export type RemovalOutcome = 'dropped' | 'failedInHouse' | 'acquitted' | 'convicted' | 'restored' | 'removed' | 'resigned' | 'stoodAside';
export type RemovalChoice = 'cooperate' | 'stonewall' | 'counter' | 'resign' | 'open' | 'holdBack' | 'contest' | 'purge' | 'stepAside';

/** An attempt to remove a head of government: impeachment and trial, or a declaration of inability. */
export interface Removal {
  id: string;
  kind: RemovalKind;
  targetId: string;
  /** Which side the player is on. */
  side: 'defend' | 'prosecute' | 'none';
  stage: RemovalStage;
  articles: string[];
  startedDay: number;
  /** Day the next stage happens (committee report, floor vote, verdict). */
  nextDay: number;
  /** The player's whip operation: party-wide pressure toward their side. */
  whip: number;
  /** Members the player has personally worked. */
  memberWhip: string[];
  stonewalled: boolean;
  votes: VoteRecord[];
  outcome: RemovalOutcome | null;
}

/**
 * What voters care about and how each bloc is moving. Every number points
 * toward the more right-wing of the two big parties, like a seat's lean.
 */
export interface Electorate {
  /** 0–100: how much each issue matters right now. */
  salience: Record<string, number>;
  /** −1…+1: what each party has delivered on an issue lately (positive = the right). */
  record: Record<string, number>;
  /** Points of swing inside each bloc, from the issues. */
  mood: Record<string, number>;
  /** Points of swing inside each bloc from outreach and laws; fades month by month. */
  favour: Record<string, number>;
}

/** The armed forces and the border, 0–100 each. */
export interface Defense {
  /** Trained, equipped, deployable forces. */
  readiness: number;
  /** Stockpiled munitions; a war burns through them. */
  munitions: number;
  /** Border enforcement capacity. */
  border: number;
}

export type FundingRoute = 'congress' | 'treasury' | 'emergency';

/** A spending programme under way: money out, something built at the end. */
export interface Programme {
  id: string;
  defId: string;
  status: 'building' | 'complete' | 'cancelled' | 'frozen';
  funding: FundingRoute;
  startedDay: number;
  months: number;
  monthsDone: number;
  /** $bn, after overruns. */
  cost: number;
  spent: number;
  overruns: number;
  /** Day a court rules on reprogrammed money, if one will. */
  challengeDay: number | null;
}

export type WarLevel = 1 | 2 | 3 | 4;

/** A shooting war with one country. */
export interface War {
  id: string;
  nationId: string;
  startedDay: number;
  level: WarLevel;
  /** −100 (losing) … +100 (winning). */
  momentum: number;
  /** American dead. */
  casualties: number;
  /** 0–100: how tired the country is of it. */
  weariness: number;
  /** Has Congress authorised it? */
  authorized: boolean;
  /** 0–100: progress toward a negotiated end. */
  talks: number;
  blockade: boolean;
  /** Nations fighting alongside. */
  coalition: string[];
  /** $bn spent so far. */
  spent: number;
  /** Day Congress forces a withdrawal, if it has. */
  withdrawBy: number | null;
  outcome: null | 'victory' | 'ceasefire' | 'withdrawal' | 'stalemate';
  endedDay: number | null;
}

export interface Governor {
  state: string;
  name: string;
  party: string;
  /** −1 … 1: how they get on with the player. */
  relation: number;
  since: number;
}

export interface AidRequest {
  id: string;
  state: string;
  crisisId: string;
  day: number;
  status: 'open' | 'granted' | 'refused';
}

/** Numbers people feel. */
export interface Metrics {
  /** Dollars a gallon. */
  petrol: number;
  /** Violent crimes per 100,000 people a year. */
  crime: number;
  /** Border encounters a month, thousands. */
  crossings: number;
  /** Per cent without health insurance. */
  uninsured: number;
  /** Million tonnes of CO2 a year. */
  emissions: number;
}

/** The player as a person. */
export interface Personal {
  /** 0–100. */
  health: number;
  /** 0–100. */
  stress: number;
  spouse: string;
  /** Health records released to the public. */
  recordsPublic: boolean;
}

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
  /** When the player's current term as head of government began, if they hold it. */
  termStart: string | null;
  ended: null | { reason: string; day: number };
}

export interface GameState {
  meta: Meta;
  stats: Stats;
  economy: Economy;
  characters: Record<string, Character>;
  parties: Record<string, Party>;
  factions: Record<string, Faction>;
  legislature: { chambers: Chamber[]; members: Member[] };
  outlets: Record<string, Outlet>;
  companies: Record<string, Company>;
  powerBases: PowerBases;
  regime: Regime;
  campaign: Campaign;
  facts: Record<string, Fact>;
  scandals: Record<string, Scandal>;
  crises: Record<string, Crisis>;
  bills: Record<string, BillState>;
  nations: Record<string, Nation>;
  /** Public finances; absent for packs that do not model them. */
  budget: Budget | null;
  agencies: Record<string, Agency>;
  defense: Defense;
  governors: Record<string, Governor>;
  aidRequests: AidRequest[];
  metrics: Metrics;
  personal: Personal;
  programmes: Record<string, Programme>;
  wars: Record<string, War>;
  /** Issues and voter blocs; absent for packs that do not model them. */
  electorate: Electorate | null;
  /** Impeachments and 25th Amendment declarations, oldest first; the last may be open. */
  removals: Removal[];
  /** Executive orders signed, by id, with the day signed. */
  orders: Record<string, number>;
  pending: PendingDecision[];
  queue: ScheduledItem[];
  promises: PromiseRecord[];
  /** storylet id → last day fired */
  lastFired: Record<string, number>;
  flags: Record<string, number | boolean | string>;
  history: LogEntry[];
}
