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
    { id: 'shout', name: 'Shout', lean: 0.3, reach: 0.8, relation: 0 },
  ],
  companies: [
    { id: 'co-halcyon', name: 'Halcyon Motors', sector: 'tech', ownerId: 'ty-varn', value: 900, lean: 0.3, outletIds: [] },
    { id: 'co-apex', name: 'Apex Orbital', sector: 'defence', ownerId: 'ty-varn', value: 350, lean: 0.3, outletIds: [] },
    { id: 'co-shout', name: 'Shout Inc.', sector: 'media', ownerId: 'ty-varn', value: 40, lean: 0.4, outletIds: ['shout'] },
    { id: 'co-meridian', name: 'Meridian Silicon', sector: 'chips', ownerId: 'ty-tan', value: 3800, lean: 0, outletIds: [] },
    { id: 'co-everstore', name: 'Everstore', sector: 'retail', ownerId: 'ty-ostrow', value: 2200, lean: -0.1, outletIds: ['ledger'] },
    { id: 'co-facet', name: 'Facet', sector: 'tech', ownerId: 'ty-reiss', value: 1700, lean: 0.1, outletIds: [] },
    { id: 'co-mallory', name: 'Mallory Broadcasting', sector: 'media', ownerId: 'ty-mallory', value: 90, lean: 0.6, outletIds: ['courier'] },
    { id: 'co-lumen', name: 'Lumen Labs', sector: 'ai', ownerId: 'ty-rourke', value: 500, lean: -0.1, outletIds: [] },
    { id: 'co-panoptic', name: 'Panoptic Systems', sector: 'defence', ownerId: 'ty-halloran', value: 300, lean: 0.6, outletIds: [] },
    { id: 'co-kroft', name: 'Kroft Industries', sector: 'energy', ownerId: 'ty-kroft', value: 130, lean: 0.7, outletIds: [] },
    { id: 'co-linden', name: 'Linden Capital', sector: 'finance', ownerId: 'ty-linden', value: 60, lean: -0.6, outletIds: ['review'] },
    { id: 'co-chainvault', name: 'ChainVault', sector: 'crypto', ownerId: 'ty-calloway', value: 45, lean: 0.2, outletIds: [] },
  ],
  powerBases: { army: 70, police: 65, elites: 55, street: 20, foreign: 70 },
  institutions: { pressFreedom: 85, judicialIndependence: 85 },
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

    // Tycoons: fictional analogues, recognisable by role and bio, never by name.
    { id: 'ty-varn', name: 'Silas Varn', kind: 'tycoon', ideology: 0.4, title: 'Founder, Halcyon Motors and Apex Orbital', traits: { vanity: 0.95, temper: 0.8, ambition: 0.95 },
      bio: 'The richest man alive. Builds rockets and electric cars, owns the social network everyone argues on, and posts at three in the morning.' },
    { id: 'ty-tan', name: 'Lucas Tan', kind: 'tycoon', ideology: 0, title: 'Chief Executive, Meridian Silicon', traits: { pragmatism: 0.9, competence: 0.95 },
      bio: 'Leather jacket, keynote stages, and the chips every AI on earth runs on. His company moves the stock index by itself.' },
    { id: 'ty-ostrow', name: 'Nathan Ostrow', kind: 'tycoon', ideology: -0.1, title: 'Founder, Everstore', traits: { pragmatism: 0.85 },
      bio: 'Built the everything store, then the cloud it runs on, then bought a famous newspaper he insists he never reads.' },
    { id: 'ty-reiss', name: 'Adam Reiss', kind: 'tycoon', ideology: 0.1, title: 'Chief Executive, Facet', traits: { pragmatism: 0.9, integrity: 0.3 },
      bio: 'Runs the platform three billion people use to see their cousins and their news. Has testified before Congress four times and changed nothing.' },
    { id: 'ty-mallory', name: 'Conrad Mallory', kind: 'tycoon', ideology: 0.6, title: 'Chairman, Mallory Broadcasting', traits: { ambition: 0.9, loyalty: 0.2 },
      bio: 'Ninety, thrice divorced, and still reads every front page before it runs. Presidents call him; he rarely calls back.' },
    { id: 'ty-rourke', name: 'Julian Rourke', kind: 'tycoon', ideology: -0.1, title: 'Chief Executive, Lumen Labs', traits: { ambition: 0.9, integrity: 0.45 },
      bio: 'Says his lab will build a mind smarter than all of us, and asks for regulation in a tone that suggests he would like to write it.' },
    { id: 'ty-halloran', name: 'Pieter Halloran', kind: 'tycoon', ideology: 0.6, title: 'Chairman, Panoptic Systems', traits: { hawkishness: 0.9, integrity: 0.25 },
      bio: 'A contrarian investor whose data firm knows where everyone is. Funds candidates the way other men buy paintings.' },
    { id: 'ty-kroft', name: 'Hollis Kroft', kind: 'tycoon', ideology: 0.7, title: 'Chairman, Kroft Industries', traits: { pragmatism: 0.6 },
      bio: 'Third-generation oil money. For forty years it has quietly paid for think tanks, primary challenges and lawsuits.' },
    { id: 'ty-linden', name: 'Ada Linden', kind: 'tycoon', ideology: -0.6, title: 'Founder, Linden Capital', traits: { integrity: 0.6 },
      bio: 'A hedge-fund founder turned progressive megadonor. Her foundation writes cheques to causes, candidates and a struggling magazine.' },
    { id: 'ty-calloway', name: 'Dex Calloway', kind: 'tycoon', ideology: 0.2, title: 'Founder, ChainVault', traits: { integrity: 0.15, temper: 0.7 },
      bio: 'Twenty-nine, runs the largest crypto exchange in the world, and has never been photographed in socks.' },

    { id: 'off-chiefs', name: 'Ruth Ambler', kind: 'officer', title: 'General, Chairman of the Joint Chiefs', traits: { loyalty: 0.7, integrity: 0.8 },
      bio: 'Thirty-eight years in uniform. Believes the oath is to the Constitution, and says so a little too often for some.' },
    { id: 'off-colonel', name: 'Wade Hennessey', kind: 'officer', title: 'Colonel, Military District of Washington', traits: { ambition: 0.85, loyalty: 0.4 },
      bio: 'Commands the troops nearest the capital. Passed over for general twice and has not forgotten either time.' },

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
