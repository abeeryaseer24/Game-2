/**
 * A country is a data pack. The engine stays generic; packs register
 * themselves and are looked up by GameState.meta.countryId.
 */
import type { Storylet } from './storylets';
import type { Chamber, Character, Economy, Faction, Outlet, Party, Stats, Traits } from './types';

export interface PersonSeed {
  id: string;
  kind: Character['kind'];
  name?: string;
  title?: string;
  partyId?: string | null;
  factionId?: string | null;
  outletId?: string | null;
  post?: string | null;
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
  outlets: Outlet[];
  people: PersonSeed[];
  /** Generated backbenchers per faction, named from `names`. */
  benchPerFaction: number;
  economy: Omit<Economy, 'pipeline'>;
  stats: Omit<Stats, 'ap'>;
  presentDay: { accurateTo: string; verified: boolean; governingPartyId: string; termStart: string };
  offices: { head: string; opposition: string; minorOpposition: string };
  names: { first: string[]; last: string[] };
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
