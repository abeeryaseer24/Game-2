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

    // Former presidents, the vice-president and party heavyweights (fictional analogues).
    { id: 'ex-hale', name: 'Franklin Hale', kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', title: 'Former President', traits: { ambition: 0.3, vanity: 0.7, competence: 0.85 },
      bio: 'Two terms, a famous smile, and a presidential library still under construction. His endorsement can still decide a primary.' },
    { id: 'ex-cormack', name: 'Gil Cormack', kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', title: 'Former President', traits: { ambition: 0.4, integrity: 0.3, vanity: 0.8 },
      bio: 'A charismatic two-termer from the South whose scandals are remembered almost as fondly as his economy.' },
    { id: 'ex-kerrigan', name: 'Thomas Kerrigan', kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', title: 'Former President', traits: { ambition: 0.2, loyalty: 0.8 },
      bio: 'One term, fifty years in Washington, and a memoir that settles scores politely.' },
    { id: 'ex-brandt', name: 'Walter Brandt', kind: 'partyFigure', partyId: 'rep', factionId: 'rep-establishment', title: 'Former President', traits: { ambition: 0.2, hawkishness: 0.8 },
      bio: 'A wartime two-term president who now paints portraits of veterans and stays out of politics, until he does not.' },
    { id: 'rep-vp', name: 'Caleb Rhyne', kind: 'minister', partyId: 'rep', factionId: 'rep-populist', post: 'Vice President', traits: { ambition: 0.95, loyalty: 0.45 },
      bio: 'Young, sharp and a heartbeat away. Has already been to Iowa twice "for family reasons".' },
    { id: 'rep-gov', name: 'Rory Delgado', kind: 'partyFigure', partyId: 'rep', factionId: 'rep-populist', title: 'Governor of a large southern state', traits: { ambition: 0.9, temper: 0.75 },
      bio: 'Fights the press, the teachers and the theme park, and wins re-election by twenty points every time.' },
    { id: 'dem-gov', name: 'Julian Hart', kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', title: 'Governor of the largest state', traits: { ambition: 0.95, vanity: 0.85 },
      bio: 'Telegenic, relentless, and very obviously running for president. Has a podcast, and a stylist on the state payroll.' },
    { id: 'dem-firebrand', name: 'Inez Calderon', kind: 'legislator', partyId: 'dem', factionId: 'dem-progressive', title: 'Member of Congress', traits: { ambition: 0.85, integrity: 0.75 },
      bio: 'Thirty-six, a former bartender, and the most-followed politician under fifty. Her livestreams move the party left by the week.' },
    { id: 'dem-elder', name: 'Saul Brennerman', kind: 'legislator', partyId: 'dem', factionId: 'dem-progressive', title: 'Senator', traits: { integrity: 0.9, ambition: 0.4 },
      bio: 'Eighty-five, the same speech for forty years, and a small-donor army that would walk through fire for him.' },

    // Media, culture and civil society (fictional analogues).
    { id: 'pod-carver', name: 'Mick Carver', kind: 'personality', ideology: 0.2, title: 'Host, The Carver Hour', traits: { vanity: 0.6, temper: 0.5 },
      bio: 'A former fight commentator whose three-hour podcast reaches more young men than every network combined. Asks guests about aliens, elk meat and the election.' },
    { id: 'host-lowery', name: 'Brent Lowery', kind: 'personality', ideology: 0.7, title: 'Independent broadcaster', traits: { vanity: 0.8, ambition: 0.8 },
      bio: 'Fired from prime-time cable, now streams to more people than ever from a barn. Interviews dictators and calls it journalism.' },
    { id: 'host-ostrander', name: 'Claire Ostrander', kind: 'personality', ideology: -0.6, title: 'Host, cable news nightly', traits: { competence: 0.85 },
      bio: 'Twenty-minute monologues with footnotes. Her viewers are older, richer and vote in every primary.' },
    { id: 'comic-pell', name: 'Danny Pell', kind: 'personality', ideology: -0.3, title: 'Late-night host', traits: { temper: 0.4 },
      bio: 'Late-night monologues watched mostly as clips the next morning. One good joke at your expense can define you for a decade.' },
    { id: 'star-lune', name: 'Ava Lune', kind: 'personality', ideology: -0.2, title: 'Singer-songwriter', traits: { integrity: 0.7, ambition: 0.6 },
      bio: 'The biggest pop star on earth. One post about voter registration crashed the government website for an afternoon.' },
    { id: 'pastor-corliss', name: 'Wade Corliss', kind: 'personality', ideology: 0.75, title: 'Senior Pastor, Covenant Rock Church', traits: { integrity: 0.4 },
      bio: 'Forty thousand in the pews each Sunday and four million online. Candidates queue for his blessing in primary season.' },
    { id: 'union-donnelly', name: 'Frank Donnelly', kind: 'activist', ideology: -0.2, title: 'President, United Auto and Steel Workers', traits: { pragmatism: 0.8 },
      bio: 'Can shut half the Midwest down with a phone call, and has endorsed candidates of both parties when it suited his members.' },

    // The Supreme Court.
    { id: 'judge-hargrove', name: 'Edmund Hargrove', kind: 'judge', ideology: 0.5, title: 'Chief Justice of the United States', traits: { integrity: 0.8, pragmatism: 0.7 },
      bio: 'Guards the reputation of the Court more jealously than any doctrine. Has been the deciding vote more often than he would like.' },
    { id: 'judge-castellane', name: 'Miriam Castellane', kind: 'judge', ideology: -0.5, title: 'Associate Justice', traits: { integrity: 0.85, temper: 0.6 },
      bio: 'Writes the dissents law students memorise. Eighty-one, and not retiring, whatever anyone suggests.' },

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
