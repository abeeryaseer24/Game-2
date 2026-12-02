/**
 * A country is a data pack. The engine stays generic; packs register
 * themselves and are looked up by GameState.meta.countryId.
 */
import type { Storylet } from './storylets';
import type { Effect } from './types';
import type { Stance } from './types';
import type { Chamber, Character, Company, Economy, ElectoralUnit, Faction, FundingGroup, Outlet, Party, PowerBases, Stats, Traits } from './types';

export interface PersonSeed {
  id: string;
  kind: Character['kind'];
  name?: string;
  title?: string;
  partyId?: string | null;
  factionId?: string | null;
  outletId?: string | null;
  post?: string | null;
  bio?: string;
  nickname?: string;
  archetype?: string;
  agenda?: string;
  age?: number;
  traits?: Partial<Traits>;
  ideology?: number;
  /** Party leaders: the player takes the chosen party's leader slot. */
  leaderOf?: string;
}

export interface CountryPack {
  id: string;
  name: string;
  victory: 'legacy' | 'survival';
  startDate: string;
  /** Days a head of government may serve before the run ends, from presentDay.termStart. */
  termCapDays: number | null;
  parties: Party[];
  factions: Faction[];
  chambers: Chamber[];
  outlets: Omit<Outlet, 'banned'>[];
  companies: Omit<Company, 'status'>[];
  powerBases: PowerBases;
  /** Starting press freedom and judicial independence, 0–100. */
  institutions: { pressFreedom: number; judicialIndependence: number };
  people: PersonSeed[];
  /** Generated backbenchers per faction, named from `names`. */
  benchPerFaction: number;
  economy: Omit<Economy, 'pipeline'>;
  stats: Omit<Stats, 'ap'>;
  presentDay: { accurateTo: string; verified: boolean; governingPartyId: string; termStart: string };
  offices: { head: string; opposition: string; minorOpposition: string };
  /** Posts in the order they succeed the head of government; the first is the deputy. */
  succession?: string[];
  names: { first: string[]; last: string[] };
  units: ElectoralUnit[];
  groups: Omit<FundingGroup, 'relation' | 'backing'>[];
  /** Every general election in the run, in order. */
  electionCalendar: { date: string; kind: 'presidential' | 'midterm' }[];
  /** Primary contests as month-day with the share of delegates each awards. */
  primaryCalendar: { monthDay: string; label: string; share: number }[];
  /** Month-day power changes hands after a presidential election. */
  inauguration: string;
  senateClassUp: (year: number) => 1 | 2 | 3;
  /** Disasters and sudden failures: a storylet that may fire on any day in its months. */
  hazards: { storylet: string; months: number[]; dailyChance: number; cooldownDays: number }[];
  /** Government funding: when the fiscal year starts and who can block it. */
  bills: BillDef[];
  orders: OrderDef[];
  nations: NationSeed[];
  agencies: { id: string; name: string; post: string; independence: number }[];
  courtSeats: number | null;
  budget: { revenue: Record<string, number>; spending: Record<string, number>; debt: number; debtLimit: number; rate: number; index: number } | null;
  congress: { lowerChamber: string; filibusterChamber: string; cloture: number };
  fiscal: { yearStart: string; firstDeadline: string; blockingChamber: string; blockingSeats: number; majorityChamber: string } | null;
  storylets: Storylet[];
  programmes?: ProgrammeDef[];
  /** Starting values of the numbers people feel. */
  metrics?: import('./types').Metrics;
  /** States each kind of disaster tends to hit. */
  hazardStates?: Record<string, string[]>;
  /** Governors' signature laws by side (the right party first). */
  stateLaws?: { right: { text: string; issue: string }[]; left: { text: string; issue: string }[] };
  /** Conventions, debates and running mates for presidential years. */
  trail?: TrailDef;
  /** Starting readiness, munitions and border capacity. */
  defense?: { readiness: number; munitions: number; border: number };
  issues?: IssueDef[];
  blocs?: BlocDef[];
  /** Which issue each crisis kind makes people care about. */
  crisisIssues?: Record<string, string>;
}

export interface TrailDef {
  /** Month-days: the party out of power holds its convention first. */
  conventions: { outParty: string; inParty: string };
  debates: { monthDay: string; label: string; deputies?: boolean }[];
  /** Moderator questions by issue. */
  questions: Record<string, string[]>;
  /** What a possible running mate brings: a home state and the blocs that like them. */
  mates: Record<string, { state?: string; blocs?: Record<string, number> }>;
}

export type ProgrammeCategory = 'border' | 'defense' | 'infrastructure' | 'energy' | 'industry' | 'relief';

export interface ProgrammeDef {
  id: string;
  title: string;
  category: ProgrammeCategory;
  summary: string;
  /** $bn in total. */
  cost: number;
  months: number;
  /** $bn a year once built, added to the budget. */
  upkeep: number;
  /** −1 left … +1 right: how Congress reads it when asked to appropriate. */
  ideology: number;
  /** Only while at war, or under a state of emergency. */
  requires?: 'war';
  defense?: Partial<Record<'readiness' | 'munitions' | 'border', number>>;
  /** Growth and inflation while the money flows, in points. */
  stimulus?: { growth: number; inflation: number };
  /** Lasting effect on the economy once built. */
  lasting?: { growth: number; inflation: number; years: number };
  issues?: Record<string, number>;
  blocs?: Record<string, number>;
  /** States where the work is: field offices for your party there. */
  states?: string[];
  /** Run when it is finished. */
  effects?: Effect[];
}

export interface IssueDef {
  id: string;
  label: string;
  /** Salience in an ordinary year, 0–100. */
  baseline: number;
  /** −1…+1: which party voters trust on it by default (positive = the right). */
  owner: number;
}

export interface BlocDef {
  id: string;
  label: string;
  /** Share of the national electorate, 0–1. */
  share: number;
  /** Share in particular states where it differs from the national figure. */
  states: Record<string, number>;
  /** Two-party share for the right party in an even year, for crosstabs. */
  baseRight: number;
  /** How much this bloc weighs each issue (1 = average). */
  care: Record<string, number>;
  /** Where this bloc trusts a party differently from the country on an issue. */
  owner?: Record<string, number>;
}

const packs = new Map<string, CountryPack>();

export function registerPack(p: CountryPack): void {
  packs.set(p.id, p);
}

export function getPack(id: string): CountryPack {
  const p = packs.get(id);
  if (!p) throw new Error(`No country pack "${id}" is registered.`);
  return p;
}

export function hasPack(id: string): boolean {
  return packs.has(id);
}

export interface BillDef {
  id: string;
  title: string;
  summary: string;
  /** −1 left … +1 right */
  ideology: number;
  /** 1–5: how much history will remember it. */
  significance: number;
  effects: Effect[];
  /** Companies or groups that want it (+1) or fight it (−1); their members vote accordingly. */
  lobby?: Record<string, number>;
  /** Credit (or blame) the sponsoring party earns on each issue when it becomes law. */
  issues?: Record<string, number>;
  /** Points of goodwill the sponsoring party gains with each bloc. */
  blocs?: Record<string, number>;
}

export interface OrderDef {
  id: string;
  title: string;
  summary: string;
  ideology: number;
  significance: number;
  effects: Effect[];
  issues?: Record<string, number>;
  blocs?: Record<string, number>;
}

export interface NationProfile {
  /** Military strength, 0–100 (the United States is about 95). */
  power: number;
  nuclear: boolean;
  /** Annual two-way trade with the player's country, $bn. */
  trade: number;
  government: string;
  /** What they want. */
  interests: string;
  /** What they can do to you, and what you can do to them. */
  leverage: string;
}

export interface NationSeed {
  id: string;
  name: string;
  stance: Stance;
  tension: number;
  profile?: NationProfile;
  leader: PersonSeed;
  /** Fictional successors if the leader falls. */
  successors: string[];
}
