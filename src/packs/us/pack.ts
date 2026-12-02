/**
 * United States data pack. Real parties and offices, fictional people.
 * Present Day seat counts and economic figures are first-pass values and are
 * verified during the content pass (presentDay.verified = false).
 */
import type { CountryPack, PersonSeed } from '../../engine/pack';
import { US_CRISIS_STORYLETS, US_HAZARDS, US_WORLD_STORYLETS } from './crises';
import { US_BUDGET, US_FINANCE_STORYLETS, US_LAW_STORYLETS } from './finance';
import { SPORTS_BETTING, US_BILLS, US_ORDERS } from './legislation';
import { US_NAMES } from './names';
import { US_HQ, US_LOBBY, US_MORE_COMPANIES, US_SOCIETY_PEOPLE, US_SOCIETY_STORYLETS } from './society';
import { US_NATIONS } from './world';
import { US_REMOVAL_STORYLETS } from './removal';
import { US_BLOCS, US_CRISIS_ISSUES, US_ISSUES } from './electorate';
import { US_PROGRAMMES } from './programmes';
import { US_IDENTITIES } from './identities';
import { US_TRAIL, US_TRAIL_STORYLETS } from './trail';
import { US_HAZARD_STATES, US_METRICS, US_STATE_LAWS } from './homefront';
import { US_CONTENT_STORYLETS } from './content';
import { senateClassUp, US_UNITS } from './states';
import { US_STORYLETS } from './storylets';

const rep = (id: string, name: string, post: string, factionId: string, extra: Partial<PersonSeed> = {}): PersonSeed => ({
  id, name, post, kind: 'minister', partyId: 'rep', factionId, ...extra,
});
const dem = (id: string, name: string, post: string, factionId: string, extra: Partial<PersonSeed> = {}): PersonSeed => ({
  id, name, post, kind: 'minister', partyId: 'dem', factionId, ...extra,
});

const withIdentities = (xs: PersonSeed[]): PersonSeed[] => xs.map((p) => ({ ...p, ...US_IDENTITIES[p.id] }));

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
    ...US_MORE_COMPANIES,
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
  people: withIdentities([
    // Party leaders. The player takes the chosen party's slot.
    { id: 'rep-leader', nickname: 'the Showman', name: 'Harlan Whitlock', age: 80, kind: 'partyFigure', partyId: 'rep', factionId: 'rep-populist', leaderOf: 'rep' },
    { id: 'dem-leader', nickname: 'the Schoolteacher', name: 'Margaret Ellery', age: 70, kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', leaderOf: 'dem' },

    rep('rep-state', 'Corinne Ashby', 'Secretary of State', 'rep-establishment'),
    rep('rep-treasury', 'Dale Pruett', 'Secretary of the Treasury', 'rep-establishment'),
    rep('rep-defense', 'Marcus Hollins', 'Secretary of Defense', 'rep-populist', { traits: { hawkishness: 0.85 } }),
    rep('rep-ag', 'Teresa Valdane', 'Attorney General', 'rep-populist', { traits: { ambition: 0.8 } }),
    rep('rep-chief', 'Grant Sowell', 'White House Chief of Staff', 'rep-populist', { traits: { loyalty: 0.85 } }),
    rep('rep-homeland', 'Lyle Brannock', 'Secretary of Homeland Security', 'rep-populist'),
    rep('rep-press', 'Tessa Varga', 'White House Press Secretary', 'rep-populist', { traits: { loyalty: 0.8, competence: 0.7 }, nickname: 'the Podium',
      bio: 'Thirty-one, a former campaign spokeswoman who has never once said \'no comment\'. Briefs the press like she is cross-examining it.' }),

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
    { id: 'fed-chair', name: 'Lionel Shawcross', kind: 'official', title: 'Chair of the Federal Reserve', post: 'Chair of the Federal Reserve', traits: { integrity: 0.8, competence: 0.85 },
      bio: 'Speaks in sentences engineered to move markets by exactly nothing. Has outlasted two presidents who wanted him gone.' },
    { id: 'off-fbi', name: 'Patricia Kolbe', kind: 'official', title: 'Director, Federal Bureau of Investigation', traits: { integrity: 0.75 } },

    { id: 'donor-1', name: 'Victor Lasalle', kind: 'donor', title: 'Chairman, Lasalle Logistics', traits: { integrity: 0.2 } },
    { id: 'donor-2', name: 'Imogen Strand', kind: 'donor', title: 'Founder, Strand Capital' },

    // Tycoons: fictional analogues, recognisable by role and bio, never by name.
    { id: 'ty-varn', nickname: 'the Martian', name: 'Silas Varn', kind: 'tycoon', ideology: 0.4, title: 'Founder, Halcyon Motors and Apex Orbital', traits: { vanity: 0.95, temper: 0.8, ambition: 0.95 },
      bio: 'The richest man alive. Builds rockets and electric cars, owns the social network everyone argues on, and posts at three in the morning.' },
    { id: 'ty-tan', nickname: 'the Leather Jacket', name: 'Lucas Tan', kind: 'tycoon', ideology: 0, title: 'Chief Executive, Meridian Silicon', traits: { pragmatism: 0.9, competence: 0.95 },
      bio: 'Leather jacket, keynote stages, and the chips every AI on earth runs on. His company moves the stock index by itself.' },
    { id: 'ty-ostrow', nickname: 'the Everything Man', name: 'Nathan Ostrow', kind: 'tycoon', ideology: -0.1, title: 'Founder, Everstore', traits: { pragmatism: 0.85 },
      bio: 'Built the everything store, then the cloud it runs on, then bought a famous newspaper he insists he never reads.' },
    { id: 'ty-reiss', nickname: 'the Kid in the Hoodie', name: 'Adam Reiss', kind: 'tycoon', ideology: 0.1, title: 'Chief Executive, Facet', traits: { pragmatism: 0.9, integrity: 0.3 },
      bio: 'Runs the platform three billion people use to see their cousins and their news. Has testified before Congress four times and changed nothing.' },
    { id: 'ty-mallory', nickname: 'the Kingmaker', name: 'Conrad Mallory', kind: 'tycoon', ideology: 0.6, title: 'Chairman, Mallory Broadcasting', traits: { ambition: 0.9, loyalty: 0.2 },
      bio: 'Ninety, thrice divorced, and still reads every front page before it runs. Presidents call him; he rarely calls back.' },
    { id: 'ty-rourke', nickname: 'the Prophet of the Machine', name: 'Julian Rourke', kind: 'tycoon', ideology: -0.1, title: 'Chief Executive, Lumen Labs', traits: { ambition: 0.9, integrity: 0.45 },
      bio: 'Says his lab will build a mind smarter than all of us, and asks for regulation in a tone that suggests he would like to write it.' },
    { id: 'ty-halloran', nickname: 'the Contrarian', name: 'Pieter Halloran', kind: 'tycoon', ideology: 0.6, title: 'Chairman, Panoptic Systems', traits: { hawkishness: 0.9, integrity: 0.25 },
      bio: 'A contrarian investor whose data firm knows where everyone is. Funds candidates the way other men buy paintings.' },
    { id: 'ty-kroft', nickname: 'the Quiet Billion', name: 'Hollis Kroft', kind: 'tycoon', ideology: 0.7, title: 'Chairman, Kroft Industries', traits: { pragmatism: 0.6 },
      bio: 'Third-generation oil money. For forty years it has quietly paid for think tanks, primary challenges and lawsuits.' },
    { id: 'ty-linden', nickname: 'the Philanthropist', name: 'Ada Linden', kind: 'tycoon', ideology: -0.6, title: 'Founder, Linden Capital', traits: { integrity: 0.6 },
      bio: 'A hedge-fund founder turned progressive megadonor. Her foundation writes cheques to causes, candidates and a struggling magazine.' },
    { id: 'ty-calloway', nickname: 'the Crypto Kid', name: 'Dex Calloway', kind: 'tycoon', ideology: 0.2, title: 'Founder, ChainVault', traits: { integrity: 0.15, temper: 0.7 },
      bio: 'Twenty-nine, runs the largest crypto exchange in the world, and has never been photographed in socks.' },

    { id: 'off-chiefs', nickname: 'the Oath Keeper', name: 'Ruth Ambler', kind: 'officer', title: 'General, Chairman of the Joint Chiefs', traits: { loyalty: 0.7, integrity: 0.8 },
      bio: 'Thirty-eight years in uniform. Believes the oath is to the Constitution, and says so a little too often for some.' },
    { id: 'off-colonel', nickname: 'Two-Times-Passed-Over', name: 'Wade Hennessey', kind: 'officer', title: 'Colonel, Military District of Washington', traits: { ambition: 0.85, loyalty: 0.4 },
      bio: 'Commands the troops nearest the capital. Passed over for general twice and has not forgotten either time.' },

    // Former presidents, the vice-president and party heavyweights (fictional analogues).
    { id: 'ex-hale', nickname: 'No Drama Frank', name: 'Franklin Hale', kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', title: 'Former President', traits: { ambition: 0.3, vanity: 0.7, competence: 0.85 },
      bio: 'Two terms, a famous smile, and a presidential library still under construction. His endorsement can still decide a primary.' },
    { id: 'ex-cormack', nickname: 'the Comeback Kid', name: 'Gil Cormack', kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', title: 'Former President', traits: { ambition: 0.4, integrity: 0.3, vanity: 0.8 },
      bio: 'A charismatic two-termer from the South whose scandals are remembered almost as fondly as his economy.' },
    { id: 'ex-kerrigan', nickname: 'Lunch-Bucket Tom', name: 'Thomas Kerrigan', kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', title: 'Former President', traits: { ambition: 0.2, loyalty: 0.8 },
      bio: 'One term, fifty years in Washington, and a memoir that settles scores politely.' },
    { id: 'ex-brandt', nickname: 'the Decider', name: 'Walter Brandt', kind: 'partyFigure', partyId: 'rep', factionId: 'rep-establishment', title: 'Former President', traits: { ambition: 0.2, hawkishness: 0.8 },
      bio: 'A wartime two-term president who now paints portraits of veterans and stays out of politics, until he does not.' },
    { id: 'rep-vp', nickname: 'the Elegist', name: 'Caleb Rhyne', age: 42, kind: 'minister', partyId: 'rep', factionId: 'rep-populist', post: 'Vice President', traits: { ambition: 0.95, loyalty: 0.45 },
      bio: 'Young, sharp and a heartbeat away. Has already been to Iowa twice "for family reasons".' },
    { id: 'rep-speaker', nickname: 'the Quiet Gavel', name: 'Duane Kessling', age: 54, kind: 'legislator', partyId: 'rep', factionId: 'rep-populist', post: 'Speaker of the House', traits: { loyalty: 0.85, ambition: 0.4 },
      bio: 'A soft-spoken constitutional lawyer who won the gavel on the fifteenth ballot because nobody else wanted it. Second in line, and visibly uneasy about it.' },
    { id: 'rep-protem', nickname: 'the Oldest Man in the Room', name: 'Thaddeus Grier', age: 89, kind: 'legislator', partyId: 'rep', factionId: 'rep-establishment', post: 'President pro tempore of the Senate', title: 'Senator', traits: { integrity: 0.6, ambition: 0.15 },
      bio: 'First elected when the Senate still had ashtrays. Tweets about his morning walks and has not missed a vote since 1993.' },
    { id: 'rep-gov', nickname: 'the Governor of the Swamp', name: 'Rory Delgado', kind: 'partyFigure', partyId: 'rep', factionId: 'rep-populist', title: 'Governor of a large southern state', traits: { ambition: 0.9, temper: 0.75 },
      bio: 'Fights the press, the teachers and the theme park, and wins re-election by twenty points every time.' },
    { id: 'dem-gov', nickname: 'Hair Force One', name: 'Julian Hart', kind: 'partyFigure', partyId: 'dem', factionId: 'dem-moderate', title: 'Governor of the largest state', traits: { ambition: 0.95, vanity: 0.85 },
      bio: 'Telegenic, relentless, and very obviously running for president. Has a podcast, and a stylist on the state payroll.' },
    { id: 'dem-firebrand', nickname: 'the Bartender', name: 'Inez Calderon', kind: 'legislator', partyId: 'dem', factionId: 'dem-progressive', title: 'Member of Congress', traits: { ambition: 0.85, integrity: 0.75 },
      bio: 'Thirty-six, a former bartender, and the most-followed politician under fifty. Her livestreams move the party left by the week.' },
    { id: 'dem-elder', nickname: 'the Brooklyn Socialist', name: 'Saul Brennerman', kind: 'legislator', partyId: 'dem', factionId: 'dem-progressive', title: 'Senator', traits: { integrity: 0.9, ambition: 0.4 },
      bio: 'Eighty-five, the same speech for forty years, and a small-donor army that would walk through fire for him.' },

    // Media, culture and civil society (fictional analogues).
    { id: 'pod-carver', nickname: 'the Podfather', name: 'Mick Carver', kind: 'personality', ideology: 0.2, title: 'Host, The Carver Hour', traits: { vanity: 0.6, temper: 0.5 },
      bio: 'A former fight commentator whose three-hour podcast reaches more young men than every network combined. Asks guests about aliens, elk meat and the election.' },
    { id: 'host-lowery', nickname: 'the Man in the Barn', name: 'Brent Lowery', kind: 'personality', ideology: 0.7, title: 'Independent broadcaster', traits: { vanity: 0.8, ambition: 0.8 },
      bio: 'Fired from prime-time cable, now streams to more people than ever from a barn. Interviews dictators and calls it journalism.' },
    { id: 'host-ostrander', nickname: 'the Professor', name: 'Claire Ostrander', kind: 'personality', ideology: -0.6, title: 'Host, cable news nightly', traits: { competence: 0.85 },
      bio: 'Twenty-minute monologues with footnotes. Her viewers are older, richer and vote in every primary.' },
    { id: 'comic-pell', nickname: 'the Monologue', name: 'Danny Pell', kind: 'personality', ideology: -0.3, title: 'Late-night host', traits: { temper: 0.4 },
      bio: 'Late-night monologues watched mostly as clips the next morning. One good joke at your expense can define you for a decade.' },
    { id: 'star-lune', nickname: 'Mother Lune', name: 'Ava Lune', kind: 'personality', ideology: -0.2, title: 'Singer-songwriter', traits: { integrity: 0.7, ambition: 0.6 },
      bio: 'The biggest pop star on earth. One post about voter registration crashed the government website for an afternoon.' },
    { id: 'pastor-corliss', nickname: 'the Nation\'s Pastor', name: 'Wade Corliss', kind: 'personality', ideology: 0.75, title: 'Senior Pastor, Covenant Rock Church', traits: { integrity: 0.4 },
      bio: 'Forty thousand in the pews each Sunday and four million online. Candidates queue for his blessing in primary season.' },
    { id: 'union-donnelly', nickname: 'Big Frank', name: 'Frank Donnelly', kind: 'activist', ideology: -0.2, title: 'President, United Auto and Steel Workers', traits: { pragmatism: 0.8 },
      bio: 'Can shut half the Midwest down with a phone call, and has endorsed candidates of both parties when it suited his members.' },

    // The Supreme Court.
    { id: 'judge-hargrove', nickname: 'the Umpire', age: 71, name: 'Edmund Hargrove', kind: 'judge', ideology: 0.5, title: 'Chief Justice of the United States', traits: { integrity: 0.8, pragmatism: 0.7 },
      bio: 'Guards the reputation of the Court more jealously than any doctrine. Has been the deciding vote more often than he would like.' },
    { id: 'judge-kincaid', name: 'Walter Kincaid', age: 76, kind: 'judge', ideology: 0.75, title: 'Associate Justice', traits: { integrity: 0.6, temper: 0.7 },
      bio: 'The Court\'s most senior conservative. His concurrences read like sermons and his questions like cross-examinations.' },
    { id: 'judge-ashgrove', name: 'Daniel Ashgrove', age: 61, kind: 'judge', ideology: 0.6, title: 'Associate Justice', traits: { integrity: 0.75 },
      bio: 'A former solicitor general who counts votes better than anyone on the bench.' },
    { id: 'judge-moorfield', name: 'Catherine Moorfield', age: 59, kind: 'judge', ideology: 0.55, title: 'Associate Justice', traits: { integrity: 0.8, pragmatism: 0.7 },
      bio: 'Seven children, two clerkships, and a habit of voting against the side that appointed her just often enough.' },
    { id: 'judge-halvard', name: 'Gregory Halvard', age: 58, kind: 'judge', ideology: 0.8, title: 'Associate Justice', traits: { integrity: 0.55 },
      bio: 'An originalist who believes the original meaning is clear, and that he alone can see it.' },
    { id: 'judge-tolliver', name: 'Brendan Tolliver', age: 60, kind: 'judge', ideology: 0.65, title: 'Associate Justice', traits: { integrity: 0.5, vanity: 0.7 },
      bio: 'Confirmed by a single vote after hearings nobody involved will discuss.' },
    { id: 'judge-ellington', name: 'Maya Ellington-Ross', age: 55, kind: 'judge', ideology: -0.6, title: 'Associate Justice', traits: { integrity: 0.85 },
      bio: 'The youngest liberal on the bench, playing a very long game.' },
    { id: 'judge-venkataraman', name: 'Priya Venkataraman', age: 54, kind: 'judge', ideology: -0.55, title: 'Associate Justice', traits: { integrity: 0.85, competence: 0.9 },
      bio: 'A former public defender whose dissents are increasingly cited by the majority.' },
    { id: 'off-cia', name: 'Marguerite Dellacorte', kind: 'official', title: 'Director of the CIA', traits: { integrity: 0.5, competence: 0.8 },
      bio: 'Thirty years in the clandestine service. Says less in an hour than most people say in a sentence.' },
    { id: 'off-irs', name: 'Howard Pemberley', kind: 'official', title: 'Commissioner of Internal Revenue', traits: { integrity: 0.75 },
      bio: 'A career tax lawyer with a reputation for treating every taxpayer equally, which some find inconvenient.' },
    { id: 'off-epa', name: 'Nadia Farrow', kind: 'official', title: 'EPA Administrator', traits: { competence: 0.6 },
      bio: 'An industry lawyer turned regulator, trusted by nobody and therefore occasionally effective.' },
    { id: 'judge-castellane', nickname: 'the Great Dissenter', age: 81, name: 'Miriam Castellane', kind: 'judge', ideology: -0.5, title: 'Associate Justice', traits: { integrity: 0.85, temper: 0.6 },
      bio: 'Writes the dissents law students memorise. Eighty-one, and not retiring, whatever anyone suggests.' },

    ...US_SOCIETY_PEOPLE,

    { id: 'activist-1', name: 'Dana Ruiz-Holt', kind: 'activist', title: 'Organiser, Fair Wages Coalition' },
  ]),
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
  stats: { approval: 44, stability: 58, treasury: 750, politicalCapital: 30, leadershipSecurity: 70 },
  presentDay: { accurateTo: '2025-12-31', verified: true, governingPartyId: 'rep', termStart: '2025-01-20' },
  offices: { head: 'President of the United States', opposition: 'Senate Minority Leader', minorOpposition: 'Party Chair' },
  succession: ['Vice President', 'Speaker of the House', 'President pro tempore of the Senate', 'Secretary of State', 'Secretary of the Treasury', 'Secretary of Defense', 'Attorney General', 'Secretary of Homeland Security'],
  names: US_NAMES,
  groups: [
    { id: 'rep-committee', name: 'Republican National Committee', kind: 'committee', lean: 1, issue: 'party', capacity: 6, tycoonId: null, stateId: null },
    { id: 'dem-committee', name: 'Democratic National Committee', kind: 'committee', lean: -1, issue: 'party', capacity: 6, tycoonId: null, stateId: null },
    { id: 'pac-varn', name: 'America Ascending PAC', kind: 'superPac', lean: 0.4, issue: 'tech and deregulation', capacity: 12, tycoonId: 'ty-varn', stateId: null },
    { id: 'pac-kroft', name: 'Prosperity Forward', kind: 'superPac', lean: 0.7, issue: 'energy and low taxes', capacity: 8, tycoonId: 'ty-kroft', stateId: null },
    { id: 'pac-halloran', name: 'Frontier Liberty PAC', kind: 'superPac', lean: 0.6, issue: 'defence and data', capacity: 5, tycoonId: 'ty-halloran', stateId: null },
    { id: 'pac-linden', name: 'Future Majority Fund', kind: 'superPac', lean: -0.6, issue: 'progressive causes', capacity: 7, tycoonId: 'ty-linden', stateId: null },
    { id: 'grp-smalldollar', name: 'Grassroots Majority', kind: 'interest', lean: -0.8, issue: 'small-dollar donors', capacity: 11, tycoonId: null, stateId: null },
    { id: 'pac-calloway', name: 'Digital Freedom Fund', kind: 'superPac', lean: 0.2, issue: 'crypto', capacity: 6, tycoonId: 'ty-calloway', stateId: null },
    { id: 'pac-rourke', name: 'Safe Future Coalition', kind: 'superPac', lean: -0.1, issue: 'artificial intelligence', capacity: 4, tycoonId: 'ty-rourke', stateId: null },
    { id: 'grp-labor', name: 'Federation of Working Americans', kind: 'interest', lean: -0.5, issue: 'labour', capacity: 6, tycoonId: null, stateId: null },
    { id: 'grp-business', name: 'National Enterprise Council', kind: 'interest', lean: 0.5, issue: 'business', capacity: 5, tycoonId: null, stateId: null },
    { id: 'grp-guns', name: "Citizens' Right to Bear Arms League", kind: 'interest', lean: 0.85, issue: 'guns', capacity: 3, tycoonId: null, stateId: null },
    { id: 'grp-climate', name: 'Climate Voters Alliance', kind: 'interest', lean: -0.7, issue: 'climate', capacity: 2.5, tycoonId: null, stateId: null },
    { id: 'grp-faith', name: 'Faith and Family Coalition', kind: 'interest', lean: 0.8, issue: 'faith', capacity: 2.5, tycoonId: null, stateId: null },
    { id: 'grp-retirees', name: 'American Retirees Association', kind: 'interest', lean: 0, issue: 'pensions and healthcare', capacity: 3, tycoonId: null, stateId: null },
    { id: 'grp-teachers', name: 'Teachers United', kind: 'interest', lean: -0.6, issue: 'education', capacity: 2.5, tycoonId: null, stateId: null },
    { id: 'grp-police', name: 'Fraternal Order of Officers', kind: 'interest', lean: 0.5, issue: 'policing', capacity: 1.5, tycoonId: null, stateId: null },
    { id: 'grp-liberties', name: 'Civil Liberties Fund', kind: 'interest', lean: -0.5, issue: 'civil rights', capacity: 1.5, tycoonId: null, stateId: null },
    { id: 'grp-farm', name: 'Heartland Farm Bureau', kind: 'interest', lean: 0.5, issue: 'agriculture', capacity: 2, tycoonId: null, stateId: null },
    { id: 'net-tx', name: 'Texas Leadership Network', kind: 'stateNetwork', lean: 0.6, issue: 'Texas', capacity: 1.5, tycoonId: null, stateId: 'TX' },
    { id: 'net-ca', name: 'Golden State Progress', kind: 'stateNetwork', lean: -0.6, issue: 'California', capacity: 2, tycoonId: null, stateId: 'CA' },
    { id: 'net-fl', name: 'Sunshine Freedom Fund', kind: 'stateNetwork', lean: 0.5, issue: 'Florida', capacity: 1.2, tycoonId: null, stateId: 'FL' },
    { id: 'net-pa', name: 'Keystone Common Sense', kind: 'stateNetwork', lean: 0.1, issue: 'Pennsylvania', capacity: 1, tycoonId: null, stateId: 'PA' },
    { id: 'net-mi', name: 'Great Lakes Forward', kind: 'stateNetwork', lean: -0.2, issue: 'Michigan', capacity: 1, tycoonId: null, stateId: 'MI' },
    { id: 'net-wi', name: 'Badger Common Ground', kind: 'stateNetwork', lean: -0.1, issue: 'Wisconsin', capacity: 0.8, tycoonId: null, stateId: 'WI' },
    { id: 'net-ga', name: 'Peach State Votes', kind: 'stateNetwork', lean: -0.1, issue: 'Georgia', capacity: 1, tycoonId: null, stateId: 'GA' },
    { id: 'net-az', name: 'Desert Liberty Project', kind: 'stateNetwork', lean: 0.3, issue: 'Arizona', capacity: 0.8, tycoonId: null, stateId: 'AZ' },
    { id: 'net-nv', name: 'Silver State Action', kind: 'stateNetwork', lean: 0, issue: 'Nevada', capacity: 0.6, tycoonId: null, stateId: 'NV' },
    { id: 'net-nc', name: 'Carolina Promise', kind: 'stateNetwork', lean: 0.1, issue: 'North Carolina', capacity: 0.8, tycoonId: null, stateId: 'NC' },
    { id: 'net-oh', name: 'Buckeye Prosperity', kind: 'stateNetwork', lean: 0.4, issue: 'Ohio', capacity: 0.8, tycoonId: null, stateId: 'OH' },
    { id: 'net-ny', name: 'Empire Majority', kind: 'stateNetwork', lean: -0.6, issue: 'New York', capacity: 1.5, tycoonId: null, stateId: 'NY' },
  ],
  units: US_UNITS,
  electionCalendar: [
    { date: '2028-11-07', kind: 'presidential' },
    { date: '2030-11-05', kind: 'midterm' },
    { date: '2032-11-02', kind: 'presidential' },
    { date: '2034-11-07', kind: 'midterm' },
    { date: '2036-11-04', kind: 'presidential' },
  ],
  primaryCalendar: [
    { monthDay: '02-01', label: 'Iowa caucuses', share: 0.02 },
    { monthDay: '02-08', label: 'New Hampshire primary', share: 0.02 },
    { monthDay: '02-24', label: 'South Carolina primary', share: 0.03 },
    { monthDay: '03-07', label: 'Super Tuesday', share: 0.35 },
    { monthDay: '03-14', label: 'Mid-March primaries', share: 0.08 },
    { monthDay: '03-21', label: 'Illinois, Ohio and Florida', share: 0.1 },
    { monthDay: '04-04', label: 'Wisconsin and others', share: 0.1 },
    { monthDay: '04-25', label: 'Pennsylvania and the Northeast', share: 0.1 },
    { monthDay: '05-16', label: 'May primaries', share: 0.1 },
    { monthDay: '06-06', label: 'California and the final primaries', share: 0.1 },
  ],
  inauguration: '01-20',
  senateClassUp,
  hazards: US_HAZARDS,
  bills: [...US_BILLS, SPORTS_BETTING].map((b) => ({ ...b, ...(US_LOBBY[b.id] ? { lobby: US_LOBBY[b.id] } : {}) })),
  agencies: [
    { id: 'doj', name: 'Department of Justice', post: 'Attorney General', independence: 0.55 },
    { id: 'fbi', name: 'Federal Bureau of Investigation', post: 'Director, Federal Bureau of Investigation', independence: 0.8 },
    { id: 'cia', name: 'Central Intelligence Agency', post: 'Director of the CIA', independence: 0.55 },
    { id: 'odni', name: 'Office of the Director of National Intelligence', post: 'Director of National Intelligence', independence: 0.5 },
    { id: 'irs', name: 'Internal Revenue Service', post: 'Commissioner of Internal Revenue', independence: 0.7 },
    { id: 'dhs', name: 'Department of Homeland Security', post: 'Secretary of Homeland Security', independence: 0.3 },
    { id: 'dod', name: 'Department of Defense', post: 'Secretary of Defense', independence: 0.3 },
    { id: 'state', name: 'Department of State', post: 'Secretary of State', independence: 0.2 },
    { id: 'treasury', name: 'Department of the Treasury', post: 'Secretary of the Treasury', independence: 0.25 },
    { id: 'fed', name: 'Federal Reserve', post: 'Chair of the Federal Reserve', independence: 0.95 },
    { id: 'epa', name: 'Environmental Protection Agency', post: 'EPA Administrator', independence: 0.3 },
  ],
  courtSeats: 9,
  budget: US_BUDGET,
  nations: US_NATIONS.map((n) => ({ ...n, leader: { ...n.leader, ...US_IDENTITIES[n.leader.id] } })),
  orders: US_ORDERS,
  congress: { lowerChamber: 'house', filibusterChamber: 'senate', cloture: 60 },
  fiscal: { yearStart: '10-01', firstDeadline: '2027-01-30', blockingChamber: 'senate', blockingSeats: 41, majorityChamber: 'house' },
  storylets: [...US_STORYLETS, ...US_CRISIS_STORYLETS, ...US_WORLD_STORYLETS, ...US_FINANCE_STORYLETS, ...US_LAW_STORYLETS, ...US_SOCIETY_STORYLETS, ...US_REMOVAL_STORYLETS, ...US_TRAIL_STORYLETS, ...US_CONTENT_STORYLETS],
  trail: US_TRAIL,
  metrics: US_METRICS,
  hazardStates: US_HAZARD_STATES,
  stateLaws: US_STATE_LAWS,
  programmes: US_PROGRAMMES,
  defense: { readiness: 62, munitions: 45, border: 48 },
  issues: US_ISSUES,
  blocs: US_BLOCS,
  crisisIssues: US_CRISIS_ISSUES,
};

// Headquarters for the original companies.
for (const c of US_PACK.companies) if (!c.hqState && US_HQ[c.id]) c.hqState = US_HQ[c.id];
