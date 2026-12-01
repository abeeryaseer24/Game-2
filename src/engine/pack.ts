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
}

export interface OrderDef {
  id: string;
  title: string;
  summary: string;
  ideology: number;
  significance: number;
  effects: Effect[];
}

export interface NationSeed {
  id: string;
  name: string;
  stance: Stance;
  tension: number;
  leader: PersonSeed;
  /** Fictional successors if the leader falls. */
  successors: string[];
}
