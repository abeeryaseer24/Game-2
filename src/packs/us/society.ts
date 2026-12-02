/**
 * Business, sport and the culture wars: more companies and their chiefs,
 * fictional leagues and athlete analogues, lobbying stakes on bills, and
 * the decisions they bring to the desk. Everyone here is fictional.
 */
import type { PersonSeed } from '../../engine/pack';
import { opinion } from '../../engine/memory';
import { sel, type Storylet } from '../../engine/storylets';
import type { Company, GameState } from '../../engine/types';

type Co = Omit<Company, 'status'>;

/** Headquarters for the companies already in the pack. */
export const US_HQ: Record<string, string> = {
  'co-halcyon': 'TX', 'co-apex': 'TX', 'co-shout': 'CA', 'co-meridian': 'CA', 'co-everstore': 'WA', 'co-facet': 'CA',
  'co-mallory': 'NY', 'co-lumen': 'CA', 'co-panoptic': 'CO', 'co-kroft': 'KS', 'co-linden': 'NY', 'co-chainvault': 'FL',
};

export const US_MORE_COMPANIES: Co[] = [
  { id: 'co-atlas', name: 'Atlas & Crane', sector: 'finance', ownerId: 'ty-crane', value: 650, lean: 0.2, outletIds: [], hqState: 'NY' },
  { id: 'co-veridia', name: 'Veridia Pharmaceuticals', sector: 'pharma', ownerId: 'ty-sato', value: 420, lean: 0, outletIds: [], hqState: 'NJ' },
  { id: 'co-ironclad', name: 'Ironclad Defense Systems', sector: 'defence', ownerId: 'ty-garvey', value: 180, lean: 0.5, outletIds: [], hqState: 'VA' },
  { id: 'co-motorworks', name: 'United Motorworks', sector: 'autos', ownerId: 'ty-dunleavy', value: 90, lean: -0.1, outletIds: [], hqState: 'MI' },
  { id: 'co-skyline', name: 'Skyline Airways', sector: 'airlines', ownerId: 'ty-reyes', value: 40, lean: 0.1, outletIds: [], hqState: 'GA' },
  { id: 'co-gulfstar', name: 'Gulfstar Petroleum', sector: 'energy', ownerId: 'ty-boudreaux', value: 480, lean: 0.6, outletIds: [], hqState: 'TX' },
  { id: 'co-harvest', name: 'Harvest Plains Agriculture', sector: 'agriculture', ownerId: 'ty-lindgren', value: 60, lean: 0.4, outletIds: [], hqState: 'IA' },
  { id: 'co-bellwave', name: 'Bellwave Communications', sector: 'telecom', ownerId: 'ty-osei', value: 210, lean: 0, outletIds: [], hqState: 'PA' },
  { id: 'co-marquee', name: 'Marquee Sports & Entertainment', sector: 'sports', ownerId: 'ty-hollister', value: 70, lean: 0.2, outletIds: [], hqState: 'NV' },
  { id: 'co-sentinel', name: 'Sentinel Corrections', sector: 'prisons', ownerId: 'ty-merriman', value: 15, lean: 0.6, outletIds: [], hqState: 'TN' },
];

export const US_SOCIETY_PEOPLE: PersonSeed[] = [
  // Chief executives
  { id: 'ty-crane', name: 'Jamison Crane', kind: 'tycoon', ideology: 0.2, title: 'Chairman, Atlas & Crane', traits: { ambition: 0.8, integrity: 0.4 },
    bio: 'The last of the Wall Street lions. Every Treasury Secretary for twenty years has taken his calls, and two have worked for him.' },
  { id: 'ty-sato', name: 'Helen Sato-Brandt', kind: 'tycoon', ideology: 0, title: 'Chief Executive, Veridia Pharmaceuticals', traits: { pragmatism: 0.9 },
    bio: 'Brought a vaccine to market in record time, then raised the price of insulin by forty percent.' },
  { id: 'ty-garvey', name: 'Thomas Garvey', kind: 'tycoon', ideology: 0.5, title: 'Chief Executive, Ironclad Defense Systems', traits: { hawkishness: 0.85 },
    bio: 'A retired general who now sells the missiles he used to order. His company has a factory in forty states, by design.' },
  { id: 'ty-dunleavy', name: 'Patricia Dunleavy', kind: 'tycoon', ideology: -0.1, title: 'Chief Executive, United Motorworks', traits: { pragmatism: 0.8 },
    bio: 'Third-generation autoworker turned chief executive. Speaks union and Wall Street with the same accent.' },
  { id: 'ty-reyes', name: 'Arturo Reyes-Quinn', kind: 'tycoon', ideology: 0.1, title: 'Chief Executive, Skyline Airways', traits: { integrity: 0.4 },
    bio: 'Has taken two federal bailouts and spent both decades lobbying against federal regulation.' },
  { id: 'ty-boudreaux', name: 'Lyle Boudreaux', kind: 'tycoon', ideology: 0.6, title: 'Chairman, Gulfstar Petroleum', traits: { temper: 0.7 },
    bio: 'Louisiana-born oilman who calls climate scientists "the weather people" and funds half the Gulf Coast delegation.' },
  { id: 'ty-lindgren', name: 'Karl Lindgren', kind: 'tycoon', ideology: 0.4, title: 'Chief Executive, Harvest Plains Agriculture', traits: { pragmatism: 0.7 },
    bio: 'Feeds a fifth of the country and knows exactly which senators that makes him owed.' },
  { id: 'ty-osei', name: 'Kwame Osei', kind: 'tycoon', ideology: 0, title: 'Chief Executive, Bellwave Communications', traits: { competence: 0.85 },
    bio: 'Owns the wires half the country\'s internet runs through, and a cable news channel he swears he never watches.' },
  { id: 'ty-hollister', name: 'Barry Hollister', kind: 'tycoon', ideology: 0.2, title: 'Owner, Las Vegas Aces of the Pro Football League', traits: { vanity: 0.85, integrity: 0.35 },
    bio: 'Moved his team twice for a new stadium and will do it again. Owns casinos, a betting app and a lot of politicians.' },
  { id: 'ty-merriman', name: 'Douglas Merriman', kind: 'tycoon', ideology: 0.6, title: 'Chief Executive, Sentinel Corrections', traits: { integrity: 0.2 },
    bio: 'Runs private prisons and immigration detention centres on federal contracts. Prefers not to be photographed.' },

  // Athletes and the sporting world (fictional analogues)
  { id: 'ath-brannigan', name: 'Cole Brannigan', kind: 'athlete', ideology: 0.3, title: 'Quarterback, Boston Minutemen', nickname: 'the Ringmaster', traits: { vanity: 0.7, competence: 0.95 },
    bio: 'Seven championship rings, a diet book, and a refusal to retire that has outlasted three head coaches.' },
  { id: 'ath-kessler', name: 'Trent Kessler', kind: 'athlete', ideology: -0.1, title: 'Tight end, Kansas City Stampede', nickname: 'Mr. Lune', traits: { vanity: 0.6 },
    bio: 'Dating Ava Lune, which has made a tight end the second most famous person in every stadium. His podcast with his brother outdraws the evening news.' },
  { id: 'ath-dorsey', name: 'Marcus Dorsey', kind: 'athlete', ideology: -0.5, title: 'Forward, Los Angeles Comets', nickname: 'the King', traits: { ambition: 0.85, integrity: 0.75 },
    bio: 'Twenty-two seasons, four titles, and a school he built in the hometown that made him. Tells presidents what he thinks of them.' },
  { id: 'ath-moran', name: 'Declan Moran', kind: 'athlete', ideology: 0.5, title: 'Lightweight champion', nickname: 'the Dublin Hurricane', traits: { temper: 0.95, vanity: 0.95, integrity: 0.25 },
    bio: 'A two-weight champion with a whiskey brand, a lawsuit for every year in the sport, and a habit of turning up at political rallies.' },
  { id: 'ath-whitlow', name: 'Jada Whitlow', kind: 'athlete', ideology: -0.2, title: 'Gymnast, seven-time Olympic medallist', nickname: 'the Greatest', traits: { integrity: 0.9 },
    bio: 'Walked away mid-Games to protect her mind, came back to win, and made it acceptable for an athlete to say no.' },
  { id: 'ath-rinaldi', name: 'Mateo Rinaldi', kind: 'athlete', ideology: 0, title: 'Captain, United States national soccer team', traits: { competence: 0.8 },
    bio: 'The best American footballer of his generation, which he is constantly told is not saying much.' },
  { id: 'ath-ruiz', name: 'Elena Ruiz', kind: 'athlete', ideology: -0.7, title: 'Forward, United States women\'s national team', nickname: 'Pink Hair', traits: { temper: 0.6, integrity: 0.85 },
    bio: 'Two World Cups, an equal-pay lawsuit she won, and a standing refusal to visit the White House under a president she dislikes.' },
  { id: 'ath-delaney', name: 'Bryce Delaney', kind: 'athlete', ideology: 0.4, title: 'Golfer, three-time major winner', traits: { integrity: 0.3 },
    bio: 'Took a sovereign wealth fund\'s money to join a breakaway tour and says the human rights questions are above his pay grade.' },
  { id: 'ath-hayward', name: 'Danielle Hayward', kind: 'athlete', ideology: -0.3, title: 'Tennis champion turned investor', traits: { competence: 0.9, ambition: 0.8 },
    bio: 'Twenty-three major titles, then a venture fund that backs founders nobody else would meet.' },
  { id: 'comm-hastings', name: 'Gerald Hastings', kind: 'personality', ideology: 0.1, title: 'Commissioner, Pro Football League', traits: { pragmatism: 0.9, integrity: 0.4 },
    bio: 'Runs the most valuable league on earth on behalf of thirty-two billionaires, and earns every cent of their gratitude.' },
];

/** Who wants each bill, and who will spend money to stop it. */
export const US_LOBBY: Record<string, Record<string, number>> = {
  'tax-cut': { 'co-atlas': 1, 'co-everstore': 1, 'grp-business': 1, 'grp-labor': -1 },
  healthcare: { 'co-veridia': -1, 'grp-retirees': 1, 'grp-business': -1 },
  climate: { 'co-gulfstar': -1, 'co-kroft': -1, 'grp-climate': 1, 'co-halcyon': 1 },
  energy: { 'co-gulfstar': 1, 'co-kroft': 1, 'grp-climate': -1 },
  tariffs: { 'co-motorworks': 1, 'co-harvest': -1, 'grp-farm': -1, 'grp-labor': 1 },
  'minimum-wage': { 'grp-labor': 1, 'grp-business': -1, 'co-everstore': -1 },
  'ai-safety': { 'co-lumen': 1, 'co-halcyon': -1, 'co-facet': -1 },
  crypto: { 'co-chainvault': 1, 'co-atlas': -1 },
  chips: { 'co-meridian': 1 },
  'social-media': { 'co-facet': -1, 'co-shout': -1 },
  'gun-safety': { 'grp-guns': -1 },
  border: { 'grp-police': 1, 'co-sentinel': 1, 'grp-liberties': -1 },
  infrastructure: { 'grp-labor': 1, 'co-bellwave': 1 },
  deregulation: { 'grp-business': 1, 'co-atlas': 1, 'co-gulfstar': 1 },
  'balanced-budget': { 'co-ironclad': -1 },
  'sports-betting': { 'co-marquee': 1, 'grp-faith': -1 },
};

const tycoonWith = (sectors: string[]) => (s: GameState) =>
  sel.kind('tycoon')(s).filter((t) => Object.values(s.companies).some((c) => c.ownerId === t.id && c.status === 'private' && sectors.includes(c.sector)));
const head = (s: GameState) => s.meta.role === 'head';

export const US_SOCIETY_STORYLETS: Storylet[] = [
  // ── Business ─────────────────────────────────────────────────────
  {
    id: 'merger-review', countries: ['us'], roles: ['head'], cooldownDays: 120,
    cast: { buyer: { from: tycoonWith(['tech', 'finance', 'pharma', 'telecom', 'media', 'retail']) } },
    title: '{buyer.name} wants to buy a rival',
    text: 'A forty-billion-dollar takeover that would leave one company owning most of its market. The regulators want to know which way the White House leans before they rule.',
    choices: [
      { label: 'Wave it through', effects: [{ memory: 'favour', who: '@buyer', about: '$player' }, { policy: { label: 'Merger', growth: 0.05, inflation: 0.05, deficit: 0, lagDays: 90, durationDays: 730 } }, { stat: 'approval', delta: -0.3 }] },
      { label: 'Block it', effects: [{ memory: 'insulted', who: '@buyer', about: '$player' }, { stat: 'approval', delta: 0.6 }, { group: 'grp-business', relation: -0.1 }] },
      { label: 'Approve it with conditions', cost: { pc: 2 }, effects: [{ memory: 'complimented', who: '@buyer', about: '$player' }] },
    ],
  },
  {
    id: 'plant-closure', countries: ['us'], roles: '*', cooldownDays: 90,
    cast: { ceo: { from: tycoonWith(['autos', 'agriculture', 'telecom', 'airlines', 'pharma', 'defence']) } },
    title: '{ceo.name} is closing a plant',
    text: 'Four thousand jobs in a town that has nothing else. The local paper has a photograph of the last shift on its front page, and both parties want that town in November.',
    choices: [
      { label: 'Put together a federal rescue package', cost: { pc: 3 }, requires: head, effects: [{ stat: 'treasury', delta: -8 }, { stat: 'approval', delta: 1 }, { memory: 'favour', who: '@ceo', about: '$player' }] },
      { label: 'Threaten their federal contracts', requires: head, effects: [{ memory: 'threatened', who: '@ceo', about: '$player' }, { stat: 'approval', delta: 0.8 }, { stat: 'leadershipSecurity', delta: 1 }] },
      { label: 'Stand with the workers at the gate', cost: { ap: 2 }, effects: [{ stat: 'approval', delta: 0.8 }, { group: 'grp-labor', relation: 0.15 }, { memory: 'insulted', who: '@ceo', about: '$player', scale: 0.5 }] },
      { label: 'Let the market decide', effects: [{ stat: 'approval', delta: -0.6 }, { group: 'grp-business', relation: 0.05 }] },
    ],
    defaultChoice: 3,
  },
  {
    id: 'lobbyist-envelope', countries: ['us'], roles: '*', cooldownDays: 75,
    cast: { tycoon: { from: sel.kind('tycoon') } },
    title: 'A lobbyist with a proposal',
    text: 'A lobbyist for {tycoon.name} has a small change to a regulation in mind, and a very large contribution to your leadership PAC to go with it. The paperwork would be perfectly legal. Mostly.',
    choices: [
      {
        label: 'Take the meeting, and the money',
        effects: [
          { stat: 'politicalCapital', delta: 6 },
          { funds: 15 },
          { memory: 'favour', who: '@tycoon', about: '$player' },
          { fact: { subjectId: '$player', kind: 'donation', summary: "the regulation rewritten after {tycoon.name}'s contribution", severity: 0.5, evidence: 0.5, knownBy: ['@tycoon'], implicates: ['$player', '@tycoon'] } },
        ],
      },
      { label: 'Decline politely', effects: [{ memory: 'insulted', who: '@tycoon', about: '$player', scale: 0.3 }] },
      { label: 'Report the approach', effects: [{ stat: 'approval', delta: 0.6 }, { memory: 'betrayed', who: '@tycoon', about: '$player' }] },
    ],
    defaultChoice: 1,
  },
  {
    id: 'dark-money', rare: true, countries: ['us'], roles: '*', cooldownDays: 150,
    when: (s) => s.meta.date.slice(0, 4) === s.campaign.nextElection.date.slice(0, 4),
    title: 'Thirty million dollars, no names',
    text: 'A nonprofit nobody has heard of wants to spend thirty million dollars on your behalf. Its donors will never be disclosed. Your lawyers say it is legal. Your lawyers always say that.',
    choices: [
      { label: 'Accept', effects: [{ funds: 30 }, { fact: { subjectId: '$player', kind: 'darkMoney', summary: 'the thirty million dollars of untraceable money behind your campaign', severity: 0.45, evidence: 0.4, knownBy: [], implicates: ['$player'] } }] },
      { label: 'Refuse, and say so', effects: [{ stat: 'approval', delta: 0.8 }] },
    ],
  },
  {
    // Needs a recession, which the idle test run may not reach.
    id: 'bailout-request', rare: true, countries: ['us'], roles: ['head'], cooldownDays: 180,
    when: (s) => s.economy.gdpGrowth < 1.2,
    cast: { ceo: { from: tycoonWith(['airlines', 'finance', 'autos']) } },
    title: '{ceo.name} needs a bailout',
    text: 'Thirty days of cash left, a hundred thousand jobs, and a list of every member of Congress who represents one of them.',
    choices: [
      { label: 'Bail them out', effects: [{ stat: 'treasury', delta: -25 }, { memory: 'favour', who: '@ceo', about: '$player' }, { stat: 'approval', delta: -0.5 }] },
      { label: 'Bail them out with strings: no bonuses, no buybacks', cost: { pc: 3 }, effects: [{ stat: 'treasury', delta: -20 }, { stat: 'approval', delta: 0.5 }, { memory: 'insulted', who: '@ceo', about: '$player', scale: 0.3 }] },
      { label: 'Let them fail', effects: [{ policy: { label: 'Bankruptcy', growth: -0.15, inflation: 0, deficit: 0, lagDays: 30, durationDays: 365 } }, { stat: 'approval', delta: -0.3 }] },
    ],
  },

  // ── Sport ────────────────────────────────────────────────────────
  {
    id: 'athlete-endorsement', countries: ['us'], roles: '*', cooldownDays: 90,
    cast: { athlete: { from: sel.kind('athlete'), where: (c, s) => opinion(s, c.id, s.meta.playerId) > 0.05 } },
    title: '{athlete.name} wants to endorse you',
    text: '{athlete.name} ({athlete.title}) has forty million followers and has decided you deserve them.',
    choices: [
      { label: 'Campaign together', cost: { ap: 2 }, effects: [{ stat: 'approval', delta: 1.5 }, { funds: 4 }, { base: 'street', delta: 2 }, { memory: 'complimented', who: '@athlete', about: '$player' }] },
      { label: 'Thank them, quietly', effects: [{ stat: 'approval', delta: 0.5 }] },
      { label: 'Keep sport out of politics', effects: [{ memory: 'insulted', who: '@athlete', about: '$player', scale: 0.3 }] },
    ],
  },
  {
    id: 'anthem-protest', countries: ['us'], roles: '*', cooldownDays: 120,
    cast: { athlete: { from: sel.kind('athlete'), where: (c) => c.ideology < -0.15 } },
    title: '{athlete.name} kneels during the anthem',
    text: 'Eighty million people were watching. Half of them are furious, and the other half are furious about the fury. Every reporter wants to know what you think.',
    choices: [
      { label: 'Defend their right to protest', effects: [{ stat: 'approval', delta: 0.3 }, { stat: 'leadershipSecurity', delta: -1 }, { memory: 'complimented', who: '@athlete', about: '$player' }, { group: 'grp-liberties', relation: 0.1 }] },
      { label: 'Condemn it', effects: [{ stat: 'leadershipSecurity', delta: 2 }, { stat: 'approval', delta: -0.3 }, { memory: 'humiliated', who: '@athlete', about: '$player' }, { group: 'grp-police', relation: 0.1 }] },
      { label: 'Say nothing', effects: [] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'champions-visit', countries: ['us'], roles: ['head'], cooldownDays: 180,
    cast: { athlete: { from: sel.kind('athlete'), where: (c, s) => opinion(s, c.id, s.meta.playerId) < 0.1 } },
    title: '{athlete.name} will not come to the White House',
    text: 'The champions have been invited, as champions always are. {athlete.name} says they would rather not, and says why.',
    choices: [
      { label: 'Disinvite the whole team', effects: [{ stat: 'leadershipSecurity', delta: 1 }, { stat: 'approval', delta: -0.5 }, { memory: 'humiliated', who: '@athlete', about: '$player' }] },
      { label: 'Call {athlete.name} personally', cost: { ap: 1 }, effects: [{ memory: 'complimented', who: '@athlete', about: '$player' }, { stat: 'approval', delta: 0.5 }] },
      { label: 'Host whoever comes', effects: [] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'olympics-opening', rare: true, countries: ['us'], roles: '*', once: true,
    when: (s) => s.meta.date >= '2028-07-14' && s.meta.date <= '2028-08-10',
    weight: () => 40,
    title: 'The Los Angeles Olympics open',
    text: 'The Games are home for the first time in forty-four years. A billion people are watching the Coliseum, and the security services have been awake for a week.',
    choices: [
      { label: 'Open the Games yourself', cost: { ap: 2 }, requires: head, effects: [{ stat: 'approval', delta: 2 }, { stat: 'stability', delta: 1 }] },
      { label: 'Use the moment for a political message', requires: head, effects: [{ stat: 'leadershipSecurity', delta: 1 }, { stat: 'approval', delta: -0.5 }] },
      { label: 'Cheer from the stands with the athletes’ families', cost: { ap: 1 }, effects: [{ stat: 'approval', delta: 1 }] },
      { label: 'Watch on television like everyone else', effects: [{ stat: 'approval', delta: 0.2 }] },
    ],
    defaultChoice: 3,
  },
  {
    id: 'stadium-deal', countries: ['us'], roles: ['head'], cooldownDays: 365,
    cast: { owner: { from: tycoonWith(['sports']) } },
    title: '{owner.name} wants a stadium',
    text: 'One point two billion dollars of federal infrastructure money for a new stadium, or the team moves to a city that will pay. The fans are in your inbox either way.',
    choices: [
      { label: 'Find the money', effects: [{ stat: 'treasury', delta: -12 }, { memory: 'favour', who: '@owner', about: '$player' }, { stat: 'approval', delta: -0.4 }] },
      { label: 'Refuse: billionaires can build their own stadiums', effects: [{ memory: 'insulted', who: '@owner', about: '$player' }, { stat: 'approval', delta: 0.6 }] },
    ],
  },
  {
    id: 'fighter-walkout', countries: ['us'], roles: '*', cooldownDays: 200,
    cast: { fighter: { from: (s) => sel.kind('athlete')(s).filter((c) => c.traits.temper > 0.8) } },
    title: '{fighter.name} offers to walk you out at a rally',
    text: 'Pyrotechnics, walk-out music, a champion at your side. Young men who have never voted are already sharing the clip that does not exist yet.',
    choices: [
      { label: 'Do it', effects: [{ stat: 'approval', delta: 0.6 }, { stat: 'leadershipSecurity', delta: 1 }, { memory: 'complimented', who: '@fighter', about: '$player' }, { schedule: { inDays: [30, 120], effects: [{ stat: 'approval', delta: -1 }, { log: '{fighter.name} is arrested after a bar fight. Every photograph of the two of you is reprinted.' }] } }] },
      { label: 'Decline', effects: [{ memory: 'insulted', who: '@fighter', about: '$player', scale: 0.4 }] },
    ],
  },

  // ── The culture wars ─────────────────────────────────────────────
  {
    id: 'book-bans', countries: ['us'], roles: '*', cooldownDays: 150,
    title: 'Two hundred books pulled from school libraries',
    text: 'A county school board has removed two hundred titles after complaints from a parents\' group. The librarians have gone to court and the cameras have gone to the board meeting.',
    choices: [
      { label: 'Side with the parents', effects: [{ group: 'grp-faith', relation: 0.15 }, { group: 'grp-teachers', relation: -0.15 }, { stat: 'leadershipSecurity', delta: 1 }] },
      { label: 'Side with the librarians', effects: [{ group: 'grp-teachers', relation: 0.15 }, { group: 'grp-faith', relation: -0.15 }, { group: 'grp-liberties', relation: 0.1 }] },
      { label: 'Say it is a local matter', effects: [] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'police-video', countries: ['us'], roles: '*', cooldownDays: 150,
    title: 'A video of a police killing goes viral',
    text: 'Nine minutes of footage from a phone. By nightfall there are crowds in three cities, and the police union has issued a statement nobody can quite believe.',
    choices: [
      { label: 'Call for a federal civil-rights investigation', effects: [{ group: 'grp-liberties', relation: 0.2 }, { group: 'grp-police', relation: -0.2 }, { base: 'street', delta: 3 }, { stat: 'stability', delta: -1 }] },
      { label: 'Back the police and call for order', effects: [{ group: 'grp-police', relation: 0.2 }, { group: 'grp-liberties', relation: -0.2 }, { stat: 'stability', delta: 1 }, { stat: 'approval', delta: -0.3 }] },
      { label: 'Call the family, and call for calm', cost: { ap: 1 }, effects: [{ stat: 'approval', delta: 0.6 }, { stat: 'stability', delta: 1 }] },
    ],
  },
  {
    id: 'campus-protests', countries: ['us'], roles: '*', cooldownDays: 150,
    title: 'Encampments spread across campuses',
    text: 'Tents on the lawns of forty universities, arrests at six, and a university president resigning on live television after a disastrous hearing.',
    choices: [
      { label: 'Defend free speech on campus', effects: [{ group: 'grp-liberties', relation: 0.15 }, { stat: 'leadershipSecurity', delta: -1 }] },
      { label: 'Threaten their federal funding', requires: head, effects: [{ stat: 'leadershipSecurity', delta: 2 }, { group: 'grp-teachers', relation: -0.2 }, { stat: 'approval', delta: 0.2 }] },
      { label: 'Stay out of it', effects: [] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'flag-burning', countries: ['us'], roles: '*', cooldownDays: 365,
    title: 'The Court upholds a flag burner’s rights',
    text: 'A five-to-four ruling, a famous dissent, and a protester who has never been more famous. Your party wants to know whether you will back a constitutional amendment.',
    choices: [
      { label: 'Back a constitutional amendment', effects: [{ stat: 'leadershipSecurity', delta: 2 }, { stat: 'approval', delta: -0.3 }] },
      { label: 'Defend the ruling', effects: [{ stat: 'approval', delta: 0.2 }, { stat: 'leadershipSecurity', delta: -1 }, { group: 'grp-liberties', relation: 0.1 }] },
      { label: 'Change the subject', effects: [] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'corporate-boycott', countries: ['us'], roles: '*', cooldownDays: 150,
    cast: { tycoon: { from: sel.kind('tycoon') } },
    title: "A boycott of {tycoon.name}'s company",
    text: 'One advert, one campaign, and half the country has decided the company is now the enemy. Its shares are down nine percent and its chief executive wants a word.',
    choices: [
      { label: 'Join the boycott', effects: [{ memory: 'humiliated', who: '@tycoon', about: '$player' }, { stat: 'leadershipSecurity', delta: 1 }] },
      { label: 'Defend the company', effects: [{ memory: 'favour', who: '@tycoon', about: '$player' }, { stat: 'approval', delta: -0.2 }] },
      { label: 'Say people can buy what they like', effects: [] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'statue-row', countries: ['us'], roles: '*', cooldownDays: 365,
    title: 'A city votes to take down a statue',
    text: 'A Confederate general who has stood in the town square for a hundred and ten years. Both sides are bussing people in for the removal.',
    choices: [
      { label: 'Back the city', effects: [{ group: 'grp-liberties', relation: 0.1 }, { stat: 'leadershipSecurity', delta: -1 }, { stat: 'approval', delta: 0.2 }] },
      { label: 'Call it erasing history', effects: [{ stat: 'leadershipSecurity', delta: 1 }, { stat: 'approval', delta: -0.2 }] },
      { label: 'Send federal mediators', cost: { ap: 1 }, requires: head, effects: [{ stat: 'stability', delta: 1 }] },
    ],
  },
];
