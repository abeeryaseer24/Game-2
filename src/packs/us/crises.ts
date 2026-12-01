/**
 * US disasters, sudden failures and the funding fight. Disasters are system
 * storylets fired by the hazard roll; each opens a crisis the moment it fires.
 */
import { sel, type Choice, type Storylet } from '../../engine/storylets';
import type { GameState, Stats } from '../../engine/types';

const head = (s: GameState) => s.meta.role === 'head';
const notHead = (s: GameState) => s.meta.role !== 'head';

/** Cabinet members of whichever party governs, preferring one whose post matches. */
function governingMinister(post: string) {
  return {
    from: (s: GameState) => {
      const gov = sel.all(s).filter((c) => c.kind === 'minister' && c.post && s.parties[c.partyId ?? '']?.inGovernment);
      const match = gov.filter((c) => c.post!.includes(post));
      return match.length ? match : gov;
    },
  };
}

interface DisasterSpec {
  id: string;
  title: string;
  text: string;
  kind: string;
  severity: number;
  days: [number, number];
  daily: Partial<Record<keyof Stats, number>>;
  growthHit?: number;
  post: string;
  checkIn?: boolean;
  leadLabel: string;
  oppLabel: string;
}

function disaster(d: DisasterSpec): Storylet {
  const choices: Choice[] = [
    {
      label: d.leadLabel,
      cost: { ap: 2 },
      requires: head,
      effects: [{ crisisResponse: '@crisis', delta: 0.25 }, { stat: 'approval', delta: 1 }],
      outcome: 'You are there by nightfall, in a borrowed jacket, and the cameras see you working.',
    },
    {
      label: 'Declare a federal emergency and open the Treasury',
      cost: { pc: 4 },
      requires: head,
      effects: [{ crisisResponse: '@crisis', delta: 0.35 }, { stat: 'treasury', delta: -40 * d.severity }],
      outcome: 'The money moves faster than anyone in the building can remember it moving.',
    },
    {
      label: 'Leave it to {minister.name}',
      requires: head,
      effects: [],
      outcome: '{minister.name} is in charge. Everything now depends on how good {minister.name} really is.',
    },
    {
      label: "Blame the state's governor",
      requires: head,
      effects: [{ crisisResponse: '@crisis', delta: -0.1 }, { stat: 'leadershipSecurity', delta: 1 }, { stat: 'approval', delta: -0.5 }],
      outcome: 'Your base cheers. The governor calls it the most shameful thing a president has ever said.',
    },
    {
      label: d.oppLabel,
      cost: { ap: 2 },
      requires: notHead,
      effects: [{ stat: 'approval', delta: 1 }],
      outcome: 'You fill sandbags for an hour. Nobody can say you were not there.',
    },
    {
      label: "Hammer the government's response",
      requires: notHead,
      effects: [{ stat: 'approval', delta: 0.6 }, { stat: 'leadershipSecurity', delta: 1 }],
      outcome: 'Your statement lands hard. Some say too hard, too soon.',
    },
    {
      label: 'Stand with the President for now',
      requires: notHead,
      effects: [{ stat: 'approval', delta: 0.3 }],
      outcome: 'A rare moment of unity. Your own side grumbles.',
    },
  ];
  return {
    id: d.id,
    countries: ['us'],
    roles: '*',
    system: true,
    cast: { minister: governingMinister(d.post) },
    onFire: [
      {
        crisis: {
          kind: d.kind,
          title: d.title,
          severity: d.severity,
          days: d.days,
          daily: d.daily,
          minister: '@minister',
          ...(d.growthHit ? { growthHit: d.growthHit } : {}),
          ...(d.checkIn ? { checkInEvery: 10, checkInStorylet: 'crisis-checkin' } : {}),
        },
        bindAs: 'crisis',
      },
    ],
    title: d.title,
    text: d.text,
    choices,
    defaultChoice: 2,
  };
}

const DISASTERS: DisasterSpec[] = [
  {
    id: 'hurricane', kind: 'hurricane', severity: 0.7, days: [20, 45], daily: { approval: -0.05, stability: -0.08 }, growthHit: 0.2, post: 'Homeland',
    title: 'A Category 4 hurricane makes landfall on the Gulf Coast',
    text: 'Storm surge has topped the levees in two parishes. Half a million homes are without power and the death toll is climbing. {minister.name} is on the phone asking what you want done.',
    leadLabel: 'Fly down and take charge on the ground', oppLabel: 'Go to the shelters and help',
  },
  {
    id: 'wildfire', kind: 'wildfire', severity: 0.5, days: [15, 30], daily: { approval: -0.04, stability: -0.05 }, post: 'Homeland',
    title: 'Wildfires race through the hills of the West',
    text: 'Three towns have been evacuated overnight and the smoke has closed schools four states away. The fire chiefs say they need aircraft they do not have.',
    leadLabel: 'Visit the fire line', oppLabel: 'Visit the evacuation centres',
  },
  {
    id: 'winter-grid', kind: 'grid', severity: 0.6, days: [7, 14], daily: { approval: -0.08, stability: -0.08 }, growthHit: 0.1, post: 'Homeland',
    title: 'A winter storm takes down the power grid across the South',
    text: 'Pipes are bursting, hospitals are on generators, and the grid operator says the outage could last a week. People are burning furniture to keep warm.',
    leadLabel: 'Go to the hardest-hit city', oppLabel: 'Open your offices as warming centres',
  },
  {
    id: 'heat-dome', kind: 'heat', severity: 0.4, days: [7, 15], daily: { approval: -0.03, stability: -0.04 }, post: 'Homeland',
    title: 'A heat dome settles over the Southwest',
    text: 'Phoenix has broken a hundred and fifteen degrees for six days running. The morgues are filling with people who had no air conditioning.',
    leadLabel: 'Visit the cooling centres', oppLabel: 'Visit the cooling centres',
  },
  {
    id: 'tornadoes', kind: 'tornado', severity: 0.45, days: [7, 20], daily: { approval: -0.03, stability: -0.05 }, post: 'Homeland',
    title: 'A tornado outbreak flattens towns across the Plains',
    text: 'Forty tornadoes in a single night. One small town is simply gone. The governor is asking for federal help before the bodies are counted.',
    leadLabel: 'Walk through what is left of the town', oppLabel: 'Walk through what is left of the town',
  },
  {
    id: 'floods', kind: 'flood', severity: 0.5, days: [14, 30], daily: { approval: -0.04, stability: -0.05 }, growthHit: 0.1, post: 'Homeland',
    title: 'The Mississippi breaks its banks',
    text: 'Farmland the size of a small state is under water and the barge traffic that feeds half the country has stopped.',
    leadLabel: 'Tour the levees by helicopter', oppLabel: 'Help with the sandbagging',
  },
  {
    id: 'earthquake', kind: 'earthquake', severity: 0.9, days: [30, 60], daily: { approval: -0.06, stability: -0.12 }, growthHit: 0.3, post: 'Homeland', checkIn: true,
    title: 'A major earthquake strikes California',
    text: 'A magnitude 7.4. Freeways have collapsed, the water mains are broken and the fires are starting. This is the one they always said was coming.',
    leadLabel: 'Fly to Los Angeles tonight', oppLabel: 'Fly to Los Angeles and help',
  },
  {
    id: 'cyberattack', kind: 'cyber', severity: 0.6, days: [10, 25], daily: { approval: -0.04, stability: -0.06 }, growthHit: 0.15, post: 'Homeland', checkIn: true,
    title: 'A cyberattack shuts down hospitals and a fuel pipeline',
    text: 'Ransomware has locked the systems of two hundred hospitals and the pipeline that supplies the East Coast. Petrol queues are forming. Intelligence suspects a foreign state.',
    leadLabel: 'Address the nation from the Situation Room', oppLabel: 'Demand a classified briefing',
  },
  {
    id: 'bank-run', kind: 'finance', severity: 0.7, days: [20, 40], daily: { approval: -0.05, stability: -0.06 }, growthHit: 0.5, post: 'Treasury', checkIn: true,
    title: 'A run on the banks begins',
    text: 'A large regional bank has frozen withdrawals and depositors are queueing outside three others. The markets open in nine hours.',
    leadLabel: 'Go on television and guarantee every deposit', oppLabel: 'Call for calm, and for answers',
  },
  {
    id: 'derailment', kind: 'accident', severity: 0.4, days: [20, 40], daily: { approval: -0.03, stability: -0.03 }, post: 'Homeland',
    title: 'A train carrying toxic chemicals derails in Ohio',
    text: 'The railway wants to burn off the vinyl chloride. The town wants to know if their water is safe. Nobody can give them a straight answer.',
    leadLabel: 'Visit the town and drink the water', oppLabel: 'Visit the town and listen',
  },
  {
    id: 'outbreak', kind: 'outbreak', severity: 0.8, days: [40, 90], daily: { approval: -0.05, stability: -0.07 }, growthHit: 0.4, post: 'Homeland', checkIn: true,
    title: 'A new respiratory virus is spreading',
    text: 'Clusters in four cities, hospitals filling, and the scientists cannot yet say how dangerous it is. Everyone remembers the last time.',
    leadLabel: 'Lead the daily briefings yourself', oppLabel: 'Call for a bipartisan response',
  },
  {
    id: 'blackout', kind: 'grid', severity: 0.5, days: [3, 7], daily: { approval: -0.06, stability: -0.08 }, post: 'Homeland',
    title: 'A blackout plunges the Northeast into darkness',
    text: 'Fifty million people without power. The subways are stopped between stations and the cause is not yet known.',
    leadLabel: 'Speak to the nation by radio', oppLabel: 'Speak to your city by radio',
  },
  {
    id: 'market-crash', kind: 'finance', severity: 0.7, days: [30, 60], daily: { approval: -0.06, stability: -0.04 }, growthHit: 0.6, post: 'Treasury', checkIn: true,
    title: 'The stock market crashes',
    text: 'Down eleven percent in a day, the worst since 1987. Retirement accounts that took decades to build have lost a fifth of their value since breakfast.',
    leadLabel: 'Meet the Federal Reserve chair and the bank chiefs', oppLabel: 'Blame the government’s economic record',
  },
  {
    id: 'port-strike', kind: 'strike', severity: 0.4, days: [10, 30], daily: { approval: -0.03, stability: -0.03 }, growthHit: 0.2, post: 'Treasury',
    title: 'Dockworkers strike at every East and Gulf Coast port',
    text: 'Forty-five thousand workers have walked out. Container ships are anchored in rows off the coast and the shelves will start emptying within a fortnight.',
    leadLabel: 'Bring both sides to the White House', oppLabel: 'Walk the picket line',
  },
];

export const US_HAZARDS = [
  { storylet: 'hurricane', months: [6, 7, 8, 9, 10, 11], dailyChance: 0.003, cooldownDays: 45 },
  { storylet: 'wildfire', months: [7, 8, 9, 10], dailyChance: 0.0024, cooldownDays: 45 },
  { storylet: 'winter-grid', months: [12, 1, 2], dailyChance: 0.0018, cooldownDays: 60 },
  { storylet: 'heat-dome', months: [6, 7, 8], dailyChance: 0.0018, cooldownDays: 60 },
  { storylet: 'tornadoes', months: [3, 4, 5, 6], dailyChance: 0.0024, cooldownDays: 45 },
  { storylet: 'floods', months: [3, 4, 5, 6, 7], dailyChance: 0.0018, cooldownDays: 60 },
  { storylet: 'earthquake', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dailyChance: 0.0003, cooldownDays: 365 },
  { storylet: 'cyberattack', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dailyChance: 0.00072, cooldownDays: 120 },
  { storylet: 'bank-run', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dailyChance: 0.00048, cooldownDays: 365 },
  { storylet: 'derailment', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dailyChance: 0.0006, cooldownDays: 180 },
  { storylet: 'outbreak', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dailyChance: 0.00036, cooldownDays: 365 },
  { storylet: 'blackout', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dailyChance: 0.00048, cooldownDays: 180 },
  { storylet: 'market-crash', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dailyChance: 0.00036, cooldownDays: 365 },
  { storylet: 'port-strike', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dailyChance: 0.00048, cooldownDays: 365 },
];

const opponentLeader = { from: (s: GameState) => sel.all(s).filter((c) => c.id === (s.meta.playerPartyId === 'rep' ? 'dem-leader' : 'rep-leader')) };

export const US_CRISIS_STORYLETS: Storylet[] = [
  ...DISASTERS.map(disaster),
  {
    id: 'crisis-checkin',
    countries: ['us'],
    roles: '*',
    system: true,
    provides: ['crisis', 'minister'],
    title: 'Situation report: {crisis.name}',
    text: 'The crisis is not over. {minister.name} has the latest figures, and none of them are good enough.',
    choices: [
      { label: 'Surge federal resources', cost: { pc: 3 }, requires: head, effects: [{ crisisResponse: '@crisis', delta: 0.2 }, { stat: 'treasury', delta: -15 }] },
      { label: 'Hold a press conference', cost: { ap: 1 }, effects: [{ crisisResponse: '@crisis', delta: 0.05 }, { stat: 'approval', delta: 0.5 }] },
      {
        label: 'Replace {minister.name}',
        cost: { pc: 5 },
        requires: head,
        effects: [{ status: '@minister', to: 'retired' }, { memory: 'sacked', who: '@minister', about: '$player' }, { crisisResponse: '@crisis', delta: 0.1 }],
        outcome: '{minister.name} is out by the evening news. Somebody had to be.',
      },
      { label: 'Stay the course', effects: [] },
    ],
  },
  {
    id: 'funding-showdown',
    countries: ['us'],
    roles: ['head'],
    system: true,
    cast: { opponent: opponentLeader },
    title: 'The government runs out of money in three weeks',
    text: '{opponent.name} has the votes to block the funding bill and says so on every channel. The price for their votes is a long list, and your own side will hate every item on it.',
    choices: [
      { label: 'Offer {opponent.name} a deal', cost: { pc: 8 }, effects: [{ fiscal: 'deal' }], outcome: 'A deal, of sorts. Your own hardliners call it a surrender.' },
      { label: 'Push through a short-term extension', cost: { pc: 3 }, effects: [{ fiscal: 'fundShort' }], outcome: 'You buy two and a half months. The fight is only postponed.' },
      { label: 'Refuse to negotiate', effects: [{ fiscal: 'refuse' }, { stat: 'leadershipSecurity', delta: 2 }], outcome: 'You tell the cameras you will not be held hostage. The clock keeps running.' },
    ],
    defaultChoice: 1,
  },
  {
    id: 'funding-leverage',
    countries: ['us'],
    roles: ['opposition', 'minorOpposition', 'extraParliamentary'],
    system: true,
    title: 'The government needs your votes to stay open',
    text: 'Funding runs out in three weeks and the White House cannot pass a bill without you. Your caucus wants a fight. The country, mostly, wants the parks open.',
    choices: [
      { label: 'Block it unless they meet your demands', effects: [{ fiscal: 'block' }, { stat: 'leadershipSecurity', delta: 3 }], outcome: 'You publish the list of demands. The White House calls it ransom.' },
      { label: 'Extract a concession and let it pass', effects: [{ stat: 'politicalCapital', delta: 5 }], outcome: 'One concession, quietly given. The bill passes.' },
      { label: 'Let it pass cleanly', effects: [{ stat: 'approval', delta: 0.5 }, { stat: 'leadershipSecurity', delta: -1 }] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'shutdown-week-gov',
    countries: ['us'],
    roles: ['head'],
    system: true,
    provides: ['crisis'],
    title: 'The shutdown drags on',
    text: 'Another week with the government shut. Air traffic controllers are working without pay, the national parks are closed and the polls say most people blame you.',
    choices: [
      { label: 'Hold firm', effects: [{ fiscal: 'holdFirm' }], outcome: 'You hold. The question is whether they will.' },
      { label: 'Give in and reopen the government', effects: [{ fiscal: 'giveIn' }] },
    ],
    defaultChoice: 0,
  },
  {
    id: 'shutdown-week-opp',
    countries: ['us'],
    roles: ['opposition', 'minorOpposition', 'extraParliamentary'],
    system: true,
    provides: ['crisis'],
    title: 'The shutdown drags on',
    text: 'Another week. Federal workers are visiting food banks on television and your phones are ringing with people asking how long you mean to keep this up.',
    choices: [
      { label: 'Keep it shut until they give way', effects: [{ fiscal: 'holdFirm' }] },
      { label: 'Reopen the government', effects: [{ fiscal: 'giveIn' }] },
    ],
    defaultChoice: 0,
  },
];

export const US_WORLD_STORYLETS: Storylet[] = [
  {
    id: 'standoff-checkin', countries: ['us'], roles: ['head'], system: true, provides: ['crisis'],
    title: '{crisis.name}', text: 'Ships and aircraft are closer than anyone is comfortable with. The Joint Chiefs want instructions.',
    choices: [
      { label: 'Back down quietly', effects: [{ world: 'backDown', about: '@crisis' }] },
      { label: 'Hold the line', effects: [{ world: 'hold', about: '@crisis' }] },
      { label: 'Order a strike', cost: { pc: 10 }, effects: [{ world: 'escalate', about: '@crisis' }] },
    ],
    defaultChoice: 1,
  },
  {
    id: 'war-checkin', countries: ['us'], roles: ['head'], system: true, provides: ['crisis'],
    title: 'The war: {crisis.name}', text: 'Two more weeks of fighting. The rally around the flag is fading and the casualty lists are not.',
    choices: [
      { label: 'Seek a ceasefire', cost: { pc: 5 }, effects: [{ world: 'ceasefire', about: '@crisis' }] },
      { label: 'Press on', effects: [{ stat: 'approval', delta: -0.5 }] },
    ],
    defaultChoice: 1,
  },
];
