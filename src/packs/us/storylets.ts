/**
 * US starter storylets: a small set that exercises every system (casting,
 * memory, facts, cover-ups, the queue, dark choices). The content pass
 * (phase 6) replaces and expands these.
 */
import { opinion } from '../../engine/memory';
import { sel, type Storylet } from '../../engine/storylets';
import type { GameState } from '../../engine/types';

const playerSecretWithEvidence = (s: GameState) =>
  Object.values(s.facts).some((f) => f.subjectId === s.meta.playerId && !f.public && f.evidence >= 0.4);

export const US_STORYLETS: Storylet[] = [
  {
    id: 'leaky-cabinet',
    countries: ['us'],
    roles: '*',
    cooldownDays: 60,
    cast: {
      minister: {
        from: sel.cabinet,
        where: (c, s) => c.traits.ambition > 0.55 && opinion(s, c.id, s.meta.playerId) < 0.25,
      },
    },
    title: 'Somebody close is talking',
    text:
      'Three stories in nine days have carried lines only a handful of people could have known. Every trail ends near {minister.name}, who meets your eye across the table and says nothing.',
    choices: [
      {
        label: 'Have it out with {minister.name}, privately',
        cost: { ap: 1 },
        effects: [{ memory: 'insulted', who: '@minister', about: '$player' }],
        outcome: 'Voices are raised behind a closed door. {minister.name} leaves without a word to the staff outside.',
      },
      {
        label: 'Sack {minister.name}',
        cost: { ap: 2, pc: 5 },
        effects: [
          { memory: 'sacked', who: '@minister', about: '$player' },
          { status: '@minister', to: 'retired' },
          { stat: 'leadershipSecurity', delta: 2 },
          { log: '{minister.name} clears a desk by evening. Friends of the former {minister.post} are already calling reporters.' },
        ],
      },
      {
        label: 'Feed {minister.name} a false line and watch where it surfaces',
        cost: { ap: 2 },
        effects: [
          {
            schedule: {
              inDays: [7, 21],
              when: { alive: '@minister' },
              effects: [
                { memory: 'humiliated', who: '@minister', about: '$player' },
                { stat: 'approval', delta: 1 },
                { log: 'A story sourced to "a senior official" collapses on contact with the facts. Everyone in the building knows whose story it was.' },
              ],
            },
          },
        ],
        outcome: 'A carefully wrong figure goes into one folder and nowhere else.',
      },
      {
        label: 'Let it run',
        effects: [
          {
            schedule: {
              inDays: [14, 40],
              effects: [{ stat: 'leadershipSecurity', delta: -3 }, { log: 'Another week, another inside account of your meetings.' }],
            },
          },
        ],
      },
    ],
  },

  {
    id: 'donor-favour',
    countries: ['us'],
    roles: '*',
    cooldownDays: 120,
    cast: { donor: { from: sel.kind('donor') } },
    title: 'An offer over dinner',
    text:
      '{donor.name} has a suggestion. A great deal of money, routed through people you have never met, for a campaign you will need. Nothing is asked for. Not yet.',
    choices: [
      {
        label: 'Accept',
        effects: [
          { stat: 'politicalCapital', delta: 8 },
          { memory: 'favour', who: '@donor', about: '$player' },
          {
            fact: {
              subjectId: '$player',
              kind: 'donation',
              summary: "{donor.name}'s off-the-books money",
              severity: 0.6,
              evidence: 0.5,
              knownBy: ['@donor'],
              implicates: ['$player', '@donor'],
            },
            bindAs: 'money',
          },
          { schedule: { inDays: [60, 150], storylet: 'donor-calls-in', when: { factPublic: '@money', eq: false } } },
        ],
        outcome: 'You shake hands. Nothing is written down.',
      },
      {
        label: 'Decline, politely',
        effects: [{ memory: 'insulted', who: '@donor', about: '$player', scale: 0.5 }],
        outcome: '{donor.name} smiles, pays for dinner and does not call again for some time.',
      },
    ],
  },

  {
    id: 'donor-calls-in',
    countries: ['us'],
    roles: '*',
    queuedOnly: true,
    cast: { donor: { from: sel.kind('donor') } },
    title: '{donor.name} calls',
    text:
      'There is a regulator, it turns out, who has been unreasonable about a merger. {donor.name} would be grateful if that could change. The tone is friendly. It does not need to be anything else.',
    choices: [
      {
        label: 'See that it changes',
        cost: { pc: 5 },
        effects: [
          { memory: 'favour', who: '@donor', about: '$player' },
          {
            fact: {
              subjectId: '$player',
              kind: 'abuseOfOffice',
              summary: "the removal of a regulator at {donor.name}'s request",
              severity: 0.55,
              evidence: 0.4,
              knownBy: ['@donor'],
              implicates: ['$player', '@donor'],
            },
          },
        ],
        outcome: 'A resignation is announced on a Friday afternoon.',
      },
      {
        label: 'Refuse',
        effects: [{ memory: 'betrayed', who: '@donor', about: '$player' }],
        outcome: 'The line goes quiet for a long moment. "I understand," {donor.name} says, in a voice that understands nothing.',
      },
    ],
  },

  {
    id: 'journalist-digging',
    countries: ['us'],
    roles: '*',
    cooldownDays: 45,
    when: playerSecretWithEvidence,
    cast: { journalist: { from: sel.journalists } },
    title: '{journalist.name} is asking questions',
    text:
      '{journalist.name} ({journalist.title}) has called four of your former staff this week. None of them will say what about. One of them sounded frightened.',
    choices: [
      {
        label: 'Offer an interview and get ahead of it',
        cost: { ap: 2 },
        effects: [{ memory: 'complimented', who: '@journalist', about: '$player' }, { stat: 'approval', delta: 1 }],
        outcome: 'An hour on the record. You give nothing away and {journalist.name} knows it.',
      },
      {
        label: "Lean on the paper's owner",
        cost: { pc: 4 },
        effects: [
          { memory: 'threatened', who: '@journalist', about: '$player' },
          {
            fact: {
              subjectId: '$player',
              kind: 'pressIntimidation',
              summary: "pressure on {journalist.name}'s editors",
              severity: 0.5,
              evidence: 0.5,
              knownBy: ['@journalist'],
              implicates: ['$player'],
            },
          },
        ],
        outcome: 'The calls stop. {journalist.name} keeps the notes.',
      },
      {
        label: 'Say nothing',
        effects: [],
      },
    ],
  },

  {
    id: 'aide-wants-post',
    countries: ['us'],
    roles: '*',
    cooldownDays: 40,
    cast: {
      aide: { from: sel.party, where: (c) => c.kind === 'legislator' && c.post === null && c.traits.ambition > 0.5 },
    },
    title: '{aide.name} would like a word',
    text: '{aide.name} has carried your water on three hard votes and would now like something to show for it.',
    choices: [
      {
        label: 'Promise something soon',
        effects: [
          { memory: 'favour', who: '@aide', about: '$player', scale: 0.5 },
          { schedule: { inDays: [90, 90], when: { alive: '@aide' }, effects: [{ memory: 'promiseBroken', who: '@aide', about: '$player' }] } },
        ],
        outcome: '{aide.name} leaves happy, for now.',
      },
      {
        label: 'Give them a committee chair',
        cost: { ap: 1, pc: 3 },
        effects: [{ memory: 'promoted', who: '@aide', about: '$player' }],
      },
      {
        label: 'Tell them to wait their turn',
        effects: [{ memory: 'insulted', who: '@aide', about: '$player', scale: 0.5 }],
      },
    ],
  },

  {
    id: 'protest-escalates',
    countries: ['us'],
    roles: '*',
    cooldownDays: 60,
    when: (s) => s.stats.stability < 55,
    cast: { organiser: { from: sel.kind('activist') } },
    title: 'The square has not emptied',
    text:
      'Six nights now. The crowd led by {organiser.name} has grown each evening, and the police chief wants an answer by morning.',
    choices: [
      {
        label: 'Meet the organisers',
        cost: { ap: 2 },
        effects: [{ stat: 'stability', delta: 3 }, { memory: 'complimented', who: '@organiser', about: '$player' }],
        outcome: 'You sit across a folding table from {organiser.name} for two hours. The crowd thins by the weekend.',
      },
      {
        label: 'Clear the square',
        effects: [
          { stat: 'stability', delta: 6 },
          { flag: 'openCrackdowns', add: 1 },
          { memory: 'humiliated', who: '@organiser', about: '$player' },
          {
            fact: {
              subjectId: '$player',
              kind: 'crackdown',
              summary: 'the order to clear the square by force',
              severity: 0.7,
              evidence: 0.6,
              knownBy: ['@organiser'],
              implicates: ['$player'],
            },
          },
          { schedule: { inDays: [30, 90], storylet: 'square-anniversary' } },
          { schedule: { inDays: [180, 180], effects: [{ flag: 'openCrackdowns', add: -1 }] } },
        ],
        outcome: 'By dawn the square is empty and hosed down. The footage is already everywhere.',
      },
      {
        label: 'Wait it out',
        effects: [{ stat: 'stability', delta: -2 }],
      },
    ],
  },

  {
    id: 'square-anniversary',
    countries: ['us'],
    roles: '*',
    queuedOnly: true,
    title: 'They came back',
    text: '{organiser.name} has called a vigil on the spot where the square was cleared. Thousands have said they will come.',
    choices: [
      {
        label: 'Attend, and say something',
        cost: { ap: 2 },
        effects: [{ stat: 'stability', delta: 2 }, { stat: 'approval', delta: -1 }],
      },
      {
        label: 'Refuse the permit',
        effects: [{ stat: 'stability', delta: -4 }, { memory: 'humiliated', who: '@organiser', about: '$player' }],
      },
    ],
  },

  {
    id: 'tycoon-summons',
    countries: ['us'],
    roles: '*',
    cooldownDays: 45,
    cast: { tycoon: { from: sel.kind('tycoon') } },
    title: '{tycoon.name} would like you at dinner',
    text:
      'The invitation is hand-delivered. {tycoon.name} ({tycoon.title}) will be at the usual place on Thursday and would value your thinking. Nobody refuses these lightly, and nobody accepts them for free.',
    choices: [
      {
        label: 'Go',
        cost: { ap: 2 },
        effects: [
          { memory: 'complimented', who: '@tycoon', about: '$player' },
          { memory: 'favour', who: '@tycoon', about: '$player', scale: 0.5 },
        ],
        outcome: 'Three hours, four courses, and one request made so lightly you almost miss it.',
      },
      {
        label: 'Send your chief of staff',
        effects: [{ memory: 'insulted', who: '@tycoon', about: '$player', scale: 0.5 }],
      },
      {
        label: 'Attack {tycoon.name} in public instead',
        cost: { ap: 1 },
        effects: [
          { memory: 'humiliated', who: '@tycoon', about: '$player' },
          { stat: 'approval', delta: 1.5 },
          { log: 'Your speech on billionaires who think they run the country is the most shared clip of the week. {tycoon.name} is not amused.' },
        ],
      },
    ],
  },

  {
    id: 'midnight-post',
    countries: ['us'],
    roles: '*',
    cooldownDays: 30,
    cast: {
      tycoon: {
        from: sel.kind('tycoon'),
        where: (c, s) => opinion(s, c.id, s.meta.playerId) < -0.2 && c.traits.temper > 0.5,
      },
    },
    title: '{tycoon.name} posts about you at 3 a.m.',
    text: 'Fourteen words, two misspelt, forty million views by breakfast. Your staff want to know whether to answer.',
    choices: [
      {
        label: 'Answer in kind',
        cost: { ap: 1 },
        effects: [
          { memory: 'humiliated', who: '@tycoon', about: '$player', scale: 0.5 },
          { stat: 'approval', delta: 0.5 },
          { stat: 'leadershipSecurity', delta: -1 },
        ],
        outcome: 'The exchange runs for two days. Neither of you looks dignified; both of you gain followers.',
      },
      {
        label: 'Rise above it',
        effects: [{ stat: 'approval', delta: -0.5 }],
      },
    ],
  },

  {
    id: 'army-ultimatum',
    rare: true,
    countries: ['*'],
    roles: ['head'],
    cooldownDays: 90,
    when: (s) => s.regime.type !== 'democracy' && s.powerBases.army < 60,
    cast: { general: { from: sel.kind('officer'), weight: (c) => c.traits.integrity } },
    title: '{general.name} asks to see you alone',
    text:
      '{general.name} ({general.title}) does not sit down. The army, you are told, will not be used against its own people. The sentence is delivered politely, and it is not a request.',
    choices: [
      {
        label: 'Lift the emergency',
        effects: [
          { regime: 'democracy' },
          { stat: 'leadershipSecurity', delta: -10 },
          { base: 'army', delta: 10 },
          { memory: 'complimented', who: '@general', about: '$player' },
        ],
        outcome: 'You end the emergency that evening. {general.name} salutes on the way out.',
      },
      {
        label: 'Retire {general.name} tonight',
        cost: { pc: 10 },
        effects: [
          { status: '@general', to: 'retired' },
          { base: 'army', delta: -12 },
          { memory: 'betrayed', who: '@general', about: '$player' },
          {
            fact: {
              subjectId: '$player',
              kind: 'purge',
              summary: 'the overnight removal of {general.name}',
              severity: 0.6,
              evidence: 0.7,
              knownBy: ['@general'],
              implicates: ['$player'],
            },
          },
        ],
        outcome: 'A car collects {general.name} at midnight. The new chairman is younger and more grateful.',
      },
      {
        label: 'Promise it will be over within the month',
        effects: [
          { memory: 'favour', who: '@general', about: '$player', scale: 0.5 },
          { schedule: { inDays: [30, 30], when: { regime: ['emergency', 'dictatorship'] }, effects: [{ memory: 'promiseBroken', who: '@general', about: '$player' }] } },
        ],
      },
    ],
  },

  {
    id: 'officers-sound-you-out',
    rare: true,
    countries: ['*'],
    roles: ['opposition', 'minorOpposition', 'extraParliamentary'],
    cooldownDays: 120,
    when: (s) => s.regime.type !== 'democracy' || s.stats.stability < 40,
    cast: { officer: { from: sel.kind('officer'), where: (c) => c.traits.ambition > 0.6 } },
    title: 'A message from {officer.name}',
    text:
      'It comes through a cousin of a driver of a friend. {officer.name} ({officer.title}) would like you to know that, should the streets fill, certain units might find themselves unable to receive orders.',
    choices: [
      {
        label: 'Send word back: you understand',
        effects: [
          { base: 'army', delta: 10 },
          { memory: 'favour', who: '@officer', about: '$player' },
          {
            fact: {
              subjectId: '$player',
              kind: 'sedition',
              summary: 'your understanding with {officer.name}',
              severity: 0.85,
              evidence: 0.4,
              knownBy: ['@officer'],
              implicates: ['$player', '@officer'],
            },
          },
        ],
        outcome: 'Nothing is written. Everything is understood.',
      },
      {
        label: 'Ignore it',
        effects: [],
      },
      {
        label: 'Report the approach to the government',
        effects: [
          { status: '@officer', to: 'detained' },
          { stat: 'approval', delta: 2 },
          { base: 'army', delta: -8 },
        ],
        outcome: '{officer.name} is arrested at a checkpoint. Some officers will remember who reported it.',
      },
    ],
  },

  {
    id: 'tycoon-funds-street',
    rare: true,
    countries: ['*'],
    roles: ['opposition', 'minorOpposition', 'extraParliamentary'],
    cooldownDays: 120,
    when: (s) => s.powerBases.street >= 30,
    cast: { tycoon: { from: sel.kind('tycoon'), where: (c, s) => opinion(s, c.id, s.meta.playerId) > 0 } },
    title: '{tycoon.name} offers to pay for the movement',
    text:
      'Buses, sound systems, lawyers for the arrested, food for the camps. {tycoon.name} will pay for all of it, through intermediaries, and asks only to be remembered when the time comes.',
    choices: [
      {
        label: 'Take the money',
        effects: [
          { base: 'street', delta: 8 },
          { memory: 'favour', who: '@tycoon', about: '$player' },
          {
            fact: {
              subjectId: '$player',
              kind: 'funding',
              summary: "{tycoon.name}'s money behind the protests",
              severity: 0.6,
              evidence: 0.5,
              knownBy: ['@tycoon'],
              implicates: ['$player', '@tycoon'],
            },
          },
        ],
        outcome: 'The buses arrive on Monday. Nobody asks who paid for them, yet.',
      },
      {
        label: 'Refuse: the movement must stay clean',
        effects: [{ memory: 'insulted', who: '@tycoon', about: '$player', scale: 0.5 }, { stat: 'approval', delta: 1 }],
      },
    ],
  },

  {
    id: 'podcast-invite',
    countries: ['us'],
    roles: '*',
    cooldownDays: 90,
    cast: { host: { from: sel.kind('personality'), weight: (c) => (c.title.startsWith('Host') ? 2 : 1) } },
    title: '{host.name} wants you on the show',
    text:
      '{host.name} ({host.title}) has invited you on. No notes, no time limit, no edit. Your staff are split down the middle: half say it is the biggest audience you will reach all year, half say it is how careers end.',
    choices: [
      {
        label: 'Go on, for three hours',
        cost: { ap: 3 },
        effects: [{ stat: 'approval', delta: 2.5 }, { memory: 'complimented', who: '@host', about: '$player' }, { stat: 'leadershipSecurity', delta: -1 }],
        outcome: 'Forty million downloads. One clip about your diet goes everywhere. The rest goes better than anyone expected.',
      },
      {
        label: 'Send a surrogate',
        effects: [{ memory: 'insulted', who: '@host', about: '$player', scale: 0.5 }],
        outcome: '{host.name} spends ten minutes asking why you were too scared to come yourself.',
      },
      {
        label: 'Decline, and say why',
        effects: [{ memory: 'humiliated', who: '@host', about: '$player', scale: 0.6 }, { stat: 'approval', delta: -0.5 }],
      },
    ],
  },

  {
    id: 'former-president-speaks',
    countries: ['us'],
    roles: '*',
    cooldownDays: 120,
    when: (s) => s.stats.approval < 45,
    cast: { elder: { from: (s) => sel.all(s).filter((c) => c.title === 'Former President') } },
    title: '{elder.name} gives a speech',
    text:
      'Former President {elder.name} rarely says anything about the people who came after. Tonight, at a university commencement, the remarks run longer than planned, and everyone knows who they are about.',
    choices: [
      {
        label: 'Call {elder.name} and ask for advice',
        cost: { ap: 1 },
        effects: [{ memory: 'complimented', who: '@elder', about: '$player' }, { memory: 'favour', who: '@elder', about: '$player', scale: 0.5 }],
        outcome: 'An hour on the phone. Most of it is stories. Some of it is useful.',
      },
      {
        label: 'Hit back: their era is over',
        effects: [{ memory: 'humiliated', who: '@elder', about: '$player' }, { stat: 'leadershipSecurity', delta: 1 }, { stat: 'approval', delta: -1 }],
        outcome: 'The base loves it. The donors do not.',
      },
      {
        label: 'No comment',
        effects: [{ stat: 'approval', delta: -0.5 }],
      },
    ],
  },

  {
    id: 'quiet-week',
    countries: ['*'],
    roles: '*',
    cooldownDays: 20,
    weight: () => 0.5,
    title: 'A slow week in the capital',
    text: 'Nothing much happened, and the papers said so at length.',
    choices: [],
    effects: [{ stat: 'approval', delta: 0.3 }],
  },
];
