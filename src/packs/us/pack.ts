/**
 * United States data pack. Real parties and offices, fictional people.
 * Present Day seat counts and economic figures are first-pass values and are
 * verified during the content pass (presentDay.verified = false).
 */
import type { CountryPack, PersonSeed } from '../../engine/pack';
import { US_NAMES } from './names';
import { US_STORYLETS } from './storylets';

const rep = (id: string, name: string, post: string, factionId: string, extra: Partial<PersonSeed> = {}): PersonSeed => ({
  id, name, post, kind: 'minister', partyId: 'rep', factionId, ...extra,
});
const dem = (id: string, name: string, post: string, factionId: string, extra: Partial<PersonSeed> = {}): PersonSeed => ({
  id, name, post, kind: 'minister', partyId: 'dem', factionId, ...extra,
});

export const US_PACK: CountryPack = {
  id: 'us',
  name: 'United States',
  victory: 'legacy',
  startDate: '2026-12-01',
  termCapDays: 2922,
  parties: [
    { id: 'rep', name: 'Republican Party', shortName: 'Republican', colour: '#B5121B', ideology: 0.45, inGovernment: false },
    { id: 'dem', name: 'Democratic Party', shortName: 'Democrat', colour: '#1F3F8C', ideology: -0.35, inGovernment: false },
  ],
  factions: [
    { id: 'rep-populist', partyId: 'rep', name: 'Populist wing', ideology: 0.6, strength: 0.6, mood: 0.1 },
    { id: 'rep-establishment', partyId: 'rep', name: 'Establishment wing', ideology: 0.35, strength: 0.4, mood: 0 },
    { id: 'dem-progressive', partyId: 'dem', name: 'Progressive wing', ideology: -0.6, strength: 0.4, mood: 0 },
    { id: 'dem-moderate', partyId: 'dem', name: 'Moderate wing', ideology: -0.2, strength: 0.6, mood: 0 },
  ],
  chambers: [
    { id: 'house', name: 'House of Representatives', seats: 435, byParty: { rep: 220, dem: 215 } },
    { id: 'senate', name: 'Senate', seats: 100, byParty: { rep: 53, dem: 47 } },
  ],
  outlets: [
    { id: 'ledger', name: 'The Federal Ledger', lean: 0, reach: 0.7, relation: 0 },
    { id: 'wire', name: 'Capitol Wire Service', lean: -0.1, reach: 0.6, relation: 0 },
    { id: 'courier', name: 'The Heartland Courier', lean: 0.6, reach: 0.5, relation: 0 },
    { id: 'review', name: 'The Atlantic Seaboard Review', lean: -0.6, reach: 0.45, relation: 0 },
  ],
  people: [
    // Party leaders. The player takes the chosen party's slot.
    { id: 'rep-leader', name: 'Harlan Whitlock', kind: 'partyFigure', partyId: 'rep', factionId: 'rep-populist', leaderOf: 'rep' },
    { id: 'dem-leader', name: 'Margaret Ellery', kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', leaderOf: 'dem' },

    rep('rep-state', 'Corinne Ashby', 'Secretary of State', 'rep-establishment'),
    rep('rep-treasury', 'Dale Pruett', 'Secretary of the Treasury', 'rep-establishment'),
    rep('rep-defense', 'Marcus Hollins', 'Secretary of Defense', 'rep-populist', { traits: { hawkishness: 0.85 } }),
    rep('rep-ag', 'Teresa Valdane', 'Attorney General', 'rep-populist', { traits: { ambition: 0.8 } }),
    rep('rep-chief', 'Grant Sowell', 'White House Chief of Staff', 'rep-populist', { traits: { loyalty: 0.85 } }),
    rep('rep-homeland', 'Lyle Brannock', 'Secretary of Homeland Security', 'rep-populist'),

    dem('dem-whip', 'Naomi Feldt', 'Senate Minority Whip', 'dem-moderate'),
    dem('dem-house', 'Curtis Okafor', 'House Minority Leader', 'dem-progressive', { traits: { ambition: 0.85 } }),
    dem('dem-judiciary', 'Renata Solis', 'Ranking Member, Judiciary', 'dem-progressive'),
    dem('dem-finance', 'Jonah Breckman', 'Ranking Member, Finance', 'dem-moderate'),
    dem('dem-armed', 'Evelyn Tarrow', 'Ranking Member, Armed Services', 'dem-moderate', { traits: { hawkishness: 0.7 } }),
    dem('dem-intel', 'Simon Achterberg', 'Ranking Member, Intelligence', 'dem-moderate'),

    { id: 'j-ledger', name: 'Iris Kenwood', kind: 'journalist', outletId: 'ledger', title: 'Washington correspondent, The Federal Ledger', traits: { competence: 0.8 } },
    { id: 'j-wire', name: 'Theo Marchbank', kind: 'journalist', outletId: 'wire', title: 'Political editor, Capitol Wire Service' },
    { id: 'j-courier', name: 'Bonnie Strickland', kind: 'journalist', outletId: 'courier', title: 'Columnist, The Heartland Courier' },

    { id: 'off-intel', name: 'Alan Reece', kind: 'official', title: 'Director of National Intelligence', traits: { integrity: 0.4 } },
    { id: 'off-fbi', name: 'Patricia Kolbe', kind: 'official', title: 'Director, Federal Bureau of Investigation', traits: { integrity: 0.75 } },

    { id: 'donor-1', name: 'Victor Lasalle', kind: 'donor', title: 'Chairman, Lasalle Logistics', traits: { integrity: 0.2 } },
    { id: 'donor-2', name: 'Imogen Strand', kind: 'donor', title: 'Founder, Strand Capital' },

    { id: 'activist-1', name: 'Dana Ruiz-Holt', kind: 'activist', title: 'Organiser, Fair Wages Coalition' },
  ],
  benchPerFaction: 3,
  economy: {
    gdpGrowth: 2.0,
    inflation: 2.8,
    unemployment: 4.3,
    debtToGdp: 122,
    trendGrowth: 1.9,
    naturalUnemployment: 4.3,
    targetInflation: 2,
    baseDeficit: 1800,
    gdp: 30000,
  },
  stats: { approval: 44, stability: 58, treasury: 750, politicalCapital: 20, leadershipSecurity: 70 },
  presentDay: { accurateTo: '2025-01-03', verified: false, governingPartyId: 'rep', termStart: '2025-01-20' },
  offices: { head: 'President of the United States', opposition: 'Senate Minority Leader', minorOpposition: 'Party Chair' },
  names: US_NAMES,
  storylets: US_STORYLETS,
};
