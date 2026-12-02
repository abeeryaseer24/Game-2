/** Events driven by the newer systems: the numbers people feel, governors, wars, allies, health and staff. */
import { sel, type Storylet } from '../../engine/storylets';
import type { GameState } from '../../engine/types';

const openWar = (s: GameState) => Object.values(s.wars ?? {}).find((w) => w.outcome === null);
const head = ['head'] as const;

export const US_CONTENT_STORYLETS: Storylet[] = [
  {
    id: 'petrol-spike',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: [...head],
    cooldownDays: 150,
    when: (s) => s.metrics.petrol > 3.8,
    title: 'Petrol passes four dollars in half the country',
    text: 'Every evening bulletin opens on a price sign. Your energy secretary has three options on one page.',
    choices: [
      { label: 'Release oil from the strategic reserve', effects: [{ policy: { label: 'Reserve release', growth: 0, inflation: -0.15, deficit: 5, lagDays: 14, durationDays: 120 } }, { stat: 'approval', delta: 1 }, { log: 'Tankers leave the salt caverns in Texas and Louisiana. Prices ease a few cents.' }] },
      { label: 'Blame the oil companies for gouging', effects: [{ stat: 'approval', delta: 0.5 }, { group: 'grp-business', relation: -0.15 }, { log: 'You name the five largest oil companies from the Rose Garden. Their share prices dip for an afternoon.' }] },
      { label: 'Say prices are set by world markets', effects: [{ stat: 'approval', delta: -1 }, { issue: 'prices', salience: 4 }] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'border-surge',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: [...head],
    cooldownDays: 150,
    when: (s) => s.metrics.crossings > 90,
    title: 'Border crossings hit a record',
    text: 'The shelters in El Paso are full and the mayor is on every channel. Homeland Security wants a decision today.',
    choices: [
      { label: 'Surge agents and judges to the border', effects: [{ stat: 'treasury', delta: -4 }, { stat: 'approval', delta: 0.5 }, { issue: 'immigration', salience: 5 }, { log: 'Two thousand agents and forty judges are on their way south by the weekend.' }] },
      { label: 'Close the busiest crossings for a week', effects: [{ policy: { label: 'Border closure', growth: -0.05, inflation: 0.05, deficit: 0, lagDays: 3, durationDays: 30 } }, { stat: 'approval', delta: 1 }, { log: 'Trucks back up for thirty miles at Laredo. Factories in Michigan run short of parts.' }] },
      { label: 'Ask Mexico to hold people on its side', effects: [{ memory: 'favour', who: 'mx-leader', about: '$player', scale: -0.3 }, { stat: 'approval', delta: 0.3 }] },
    ],
    defaultChoice: 0,
  },
  {
    id: 'crime-wave',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: '*',
    cooldownDays: 180,
    when: (s) => s.metrics.crime > 420,
    title: 'A summer of shootings',
    text: 'Three cities have had their worst month in a decade. Your pollster says crime has overtaken prices among suburban voters.',
    choices: [
      { label: 'Fund police and violence-interruption programmes', effects: [{ stat: 'treasury', delta: -3 }, { stat: 'approval', delta: 1 }, { issue: 'crime', salience: 3 }] },
      { label: 'Blame the mayors and the prosecutors', effects: [{ stat: 'approval', delta: 0.5 }, { stat: 'stability', delta: -1 }, { issue: 'crime', salience: 6 }] },
      { label: 'Talk about guns', effects: [{ issue: 'crime', salience: 4 }, { group: 'grp-guns', relation: -0.2 }] },
    ],
    defaultChoice: 1,
  },
  {
    id: 'uninsured-story',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: '*',
    cooldownDays: 200,
    when: (s) => s.metrics.uninsured > 9.5,
    title: 'Hospitals start closing in farm country',
    text: 'More people are going without insurance, and rural hospitals are the first to fold. A county in Kansas has lost its last emergency room.',
    choices: [
      { label: 'Promise emergency grants to rural hospitals', effects: [{ stat: 'treasury', delta: -5 }, { stat: 'approval', delta: 0.8 }, { issue: 'healthcare', salience: 4 }] },
      { label: 'Make it the case for a national health plan', effects: [{ issue: 'healthcare', salience: 8 }, { stat: 'leadershipSecurity', delta: 1 }] },
      { label: 'Leave it to the states', effects: [{ stat: 'approval', delta: -0.5 }] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'governor-defiance',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: [...head],
    cooldownDays: 200,
    when: (s) => Object.keys(s.orders).length > 0 && Object.values(s.governors).filter((g) => g.party !== s.meta.playerPartyId).length >= 15,
    title: 'A governor refuses to carry out your order',
    text: 'A governor from the other party has told state agencies to ignore your executive order and dared you to do something about it.',
    choices: [
      { label: 'Sue the state in federal court', effects: [{ stat: 'approval', delta: -0.3 }, { stat: 'stability', delta: 1 }, { log: 'The Justice Department files suit. The governor fundraises off it within the hour.' }] },
      { label: 'Freeze the state’s federal grants', cost: { pc: 5 }, effects: [{ stat: 'stability', delta: -2 }, { stat: 'leadershipSecurity', delta: 2 }, { log: 'Highway and school money to the state is put on hold. Both senators from the state, one of them yours, call you within minutes.' }] },
      { label: 'Let it go', effects: [{ stat: 'leadershipSecurity', delta: -2 }] },
    ],
    defaultChoice: 0,
  },
  {
    id: 'war-funeral',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: [...head],
    cooldownDays: 120,
    when: (s) => (openWar(s)?.casualties ?? 0) > 100,
    title: 'The coffins come home to Dover',
    text: 'A transport plane lands tonight with nineteen flag-draped coffins. The families have been told you might come.',
    choices: [
      { label: 'Stand on the tarmac at midnight', effects: [{ stat: 'approval', delta: 1 }, { log: 'You salute every coffin. One mother will not shake your hand, and the cameras catch it.' }] },
      { label: 'Write to each family, privately', effects: [{ stat: 'approval', delta: 0.3 }] },
      { label: 'Keep your schedule', effects: [{ stat: 'approval', delta: -1.5 }, { log: 'You are at a fundraiser in Palm Beach when the plane lands. The photographs are side by side by morning.' }] },
    ],
    defaultChoice: 1,
  },
  {
    id: 'war-protests',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: [...head],
    cooldownDays: 150,
    when: (s) => (openWar(s)?.weariness ?? 0) > 50,
    title: 'A hundred thousand march on the Mall',
    text: 'The largest anti-war protest in twenty years is outside your window. Some of the marchers are veterans of this war.',
    choices: [
      { label: 'Invite the veterans in to talk', effects: [{ stat: 'approval', delta: 0.5 }, { stat: 'stability', delta: 1 }] },
      { label: 'Say they are helping the enemy', effects: [{ stat: 'leadershipSecurity', delta: 2 }, { stat: 'stability', delta: -3 }, { stat: 'approval', delta: -1 }] },
      { label: 'Have the Park Police clear the Mall', cost: { pc: 4 }, effects: [{ stat: 'stability', delta: -4 }, { fact: { subjectId: '$player', kind: 'crackdown', summary: 'the order to clear the anti-war march', severity: 0.6, evidence: 0.8, knownBy: [], implicates: ['$player'] } }] },
    ],
    defaultChoice: 0,
  },
  {
    id: 'ally-asks-arms',
    countries: ['us'],
    roles: [...head],
    cooldownDays: 180,
    cast: { leader: { from: sel.kind('foreignLeader'), where: (c, s) => Object.values(s.nations).some((n) => n.leaderId === c.id && (n.treaty || n.stance === 'partner')) } },
    when: (s) => Object.values(s.nations).some((n) => n.stance === 'adversary' && n.tension > 70),
    title: '{leader.name} asks for air defences',
    text: '{leader.name} says the threat on their border is real and the interceptors cannot wait for next year’s budget.',
    choices: [
      { label: 'Send them from American stocks now', effects: [{ memory: 'favour', who: '@leader', about: '$player' }, { stat: 'treasury', delta: -3 }, { log: 'Patriot batteries leave Germany by rail within the week.' }] },
      { label: 'Promise them in next year’s budget', effects: [{ memory: 'favour', who: '@leader', about: '$player', scale: 0.3 }] },
      { label: 'Tell them to spend more on their own defence', effects: [{ memory: 'insulted', who: '@leader', about: '$player' }, { stat: 'leadershipSecurity', delta: 1 }] },
    ],
    defaultChoice: 1,
  },
  {
    id: 'doctor-visit',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: '*',
    cooldownDays: 180,
    when: (s) => s.personal.health < 50,
    title: 'Your physician wants more tests',
    text: 'The results came back wrong. Your physician wants you at Walter Reed for two days, and the press office wants to know what to say.',
    choices: [
      { label: 'Go, and tell the country exactly why', effects: [{ stat: 'approval', delta: -0.5 }, { flag: 'health:candid', set: true }, { log: 'The bulletin is frank. The coverage is kinder than your staff feared.' }] },
      { label: 'Call it a routine physical', effects: [{ fact: { subjectId: '$player', kind: 'coverup', summary: 'the truth about the tests at Walter Reed', severity: 0.4, evidence: 0.4, knownBy: [], implicates: ['$player'] } }] },
      { label: 'Postpone the tests', effects: [{ flag: 'health:postponed', add: 1 }] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'spouse-cause',
    countries: ['us'],
    roles: '*',
    cooldownDays: 365,
    when: (s) => Boolean(s.personal.spouse),
    title: 'Your spouse wants a cause',
    text: 'Your spouse has been offered the chairmanship of a national campaign on childhood literacy, and would like your blessing in public.',
    choices: [
      { label: 'Back it from the podium', effects: [{ stat: 'approval', delta: 0.5 }] },
      { label: 'Keep a polite distance', effects: [] },
      { label: 'Ask them to wait until after the election', effects: [{ stat: 'stability', delta: 0 }, { log: 'Dinner that night is very quiet.' }] },
    ],
    defaultChoice: 1,
  },
  {
    id: 'press-sec-gaffe',
    countries: ['us'],
    roles: [...head],
    cooldownDays: 240,
    cast: { sec: { from: sel.party, where: (c) => c.post === 'White House Press Secretary' } },
    title: '{sec.name} says the wrong thing from the podium',
    text: 'Asked about the casualty figures, {sec.name} said "these things happen". The clip has twenty million views.',
    choices: [
      { label: 'Stand by {sec.name}', effects: [{ memory: 'favour', who: '@sec', about: '$player' }, { stat: 'approval', delta: -0.5 }] },
      { label: 'Make {sec.name} apologise on camera', effects: [{ memory: 'humiliated', who: '@sec', about: '$player' }] },
      { label: 'Fire {sec.name}', effects: [{ memory: 'sacked', who: '@sec', about: '$player' }, { status: '@sec', to: 'retired' }, { stat: 'approval', delta: 0.3 }] },
    ],
    defaultChoice: 1,
  },
  {
    id: 'chief-burnout',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: [...head],
    cooldownDays: 240,
    when: (s) => s.personal.stress > 55,
    cast: { chief: { from: sel.party, where: (c) => c.post === 'White House Chief of Staff' } },
    title: '{chief.name} has not slept in a week',
    text: '{chief.name} is running the West Wing on coffee and fury. Two deputies have quit and a third is talking to reporters.',
    choices: [
      { label: 'Order {chief.name} to take a week off', effects: [{ memory: 'favour', who: '@chief', about: '$player' }, { stat: 'stability', delta: -0.5 }] },
      { label: 'Bring in a deputy to share the load', effects: [{ stat: 'treasury', delta: 0 }, { memory: 'insulted', who: '@chief', about: '$player', scale: 0.4 }] },
      { label: 'Tell {chief.name} the job is the job', effects: [{ memory: 'insulted', who: '@chief', about: '$player' }] },
    ],
    defaultChoice: 0,
  },
  {
    id: 'ribbon-cutting',
    // Needs a state the idle test run never reaches.
    rare: true,
    countries: ['us'],
    roles: [...head],
    cooldownDays: 200,
    when: (s) => Object.values(s.programmes ?? {}).some((p) => p.status === 'complete'),
    title: 'An invitation to cut the ribbon',
    text: 'One of your programmes is finished and the local congressman, from the other party, has booked the photo opportunity.',
    choices: [
      { label: 'Go, and take the credit', effects: [{ stat: 'approval', delta: 0.6 }] },
      { label: 'Send the Vice President', effects: [{ stat: 'approval', delta: 0.2 }] },
      { label: 'Let the congressman have it', effects: [{ stat: 'leadershipSecurity', delta: -0.5 }] },
    ],
    defaultChoice: 1,
  },
];
