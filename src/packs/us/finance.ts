/**
 * US public finances (approximate fiscal-2026 levels, $bn a year; verified
 * in the content pass) and the budget and debt-ceiling fights.
 */
import type { Storylet } from '../../engine/storylets';

export const US_BUDGET = {
  revenue: { income: 2600, payroll: 1750, corporate: 450, tariffs: 220, otherRevenue: 300 },
  spending: { socialSecurity: 1550, health: 1700, defense: 900, interest: 1050, discretionary: 1000, otherSpending: 900 },
  debt: 37500,
  debtLimit: 41100,
  rate: 3.75,
  index: 6200,
};

export const US_FINANCE_STORYLETS: Storylet[] = [
  {
    id: 'budget-proposal',
    countries: ['us'],
    roles: ['head'],
    system: true,
    title: 'The budget goes to Congress',
    text: 'Your budget director has four drafts on the table and a deadline. Whatever you send up will be called dead on arrival by someone; the question is by whom.',
    choices: [
      { label: 'Cut taxes across the board', effects: [{ budget: 'income', delta: -160 }, { budget: 'corporate', delta: -60 }, { stat: 'approval', delta: 1 }, { group: 'grp-business', relation: 0.15 }] },
      { label: 'Raise taxes on the highest earners', effects: [{ budget: 'income', delta: 140 }, { stat: 'approval', delta: 0.5 }, { group: 'grp-business', relation: -0.15 }, { group: 'grp-labor', relation: 0.1 }] },
      { label: 'Cut agency spending hard', cost: { pc: 3 }, effects: [{ budget: 'discretionary', delta: -150 }, { stat: 'approval', delta: -1 }] },
      { label: 'Boost the military', effects: [{ budget: 'defense', delta: 90 }, { stat: 'leadershipSecurity', delta: 1 }, { memory: 'favour', who: 'ty-halloran', about: '$player' }] },
      { label: 'Send a balanced, boring budget', cost: { pc: 5 }, effects: [{ budget: 'discretionary', delta: -60 }, { budget: 'otherRevenue', delta: 60 }] },
    ],
    defaultChoice: 4,
  },
  {
    id: 'budget-counter',
    countries: ['us'],
    roles: ['opposition', 'minorOpposition', 'extraParliamentary'],
    system: true,
    title: "The President's budget lands",
    text: 'The White House has sent up its budget. Your caucus wants a counter-budget, a message, or both.',
    choices: [
      { label: 'Publish a full counter-budget', cost: { ap: 2 }, effects: [{ stat: 'approval', delta: 1 }, { stat: 'leadershipSecurity', delta: 1 }] },
      { label: 'Attack the cuts in swing districts', effects: [{ stat: 'approval', delta: 0.6 }] },
      { label: 'Let the committees handle it', effects: [] },
    ],
    defaultChoice: 2,
  },
  {
    id: 'debt-ceiling',
    countries: ['us'],
    roles: ['head'],
    system: true,
    title: 'The debt ceiling is six months away',
    text: 'The Treasury Secretary says the "extraordinary measures" run out by summer. The opposition has noticed, and has a list.',
    choices: [
      { label: 'Negotiate a raise', cost: { pc: 8 }, effects: [{ finance: 'raiseCeiling' }], outcome: 'A deal, with a few things in it you would rather not have signed.' },
      { label: 'Demand a clean raise and dare them', effects: [{ stat: 'leadershipSecurity', delta: 2 }], outcome: 'You dare them. The clock runs.' },
      {
        label: 'Claim the Constitution lets you ignore the ceiling',
        cost: { pc: 5 },
        effects: [
          { finance: 'raiseCeiling' },
          { stat: 'stability', delta: -2 },
          { fact: { subjectId: '$player', kind: 'ceilingGambit', summary: 'the legal memo that told the Treasury to ignore the debt ceiling', severity: 0.4, evidence: 0.6, knownBy: [], implicates: ['$player'] } },
        ],
        outcome: 'The lawyers are delighted. The bond markets are not sure what they are.',
      },
    ],
    defaultChoice: 0,
  },
  {
    id: 'debt-ceiling-opp',
    countries: ['us'],
    roles: ['opposition', 'minorOpposition', 'extraParliamentary'],
    system: true,
    title: 'The government needs your votes on the debt ceiling',
    text: 'The country runs out of borrowing room by summer. Your votes decide whether it does so quietly.',
    choices: [
      { label: 'Vote for a clean raise', effects: [{ finance: 'raiseCeiling' }, { stat: 'leadershipSecurity', delta: -1 }, { stat: 'approval', delta: 0.5 }] },
      { label: 'Trade your votes for spending cuts', effects: [{ finance: 'raiseCeiling' }, { stat: 'politicalCapital', delta: 6 }] },
      { label: 'Refuse and let the clock run', effects: [{ stat: 'leadershipSecurity', delta: 3 }] },
    ],
    defaultChoice: 1,
  },
  {
    id: 'debt-ceiling-week',
    countries: ['us'],
    roles: '*',
    system: true,
    provides: ['crisis'],
    title: 'Default',
    text: 'Treasury is choosing which bills to pay. Social Security checks are late in some states, and the ratings agencies have issued their warnings.',
    choices: [
      { label: 'Give the other side what it wants and raise the ceiling', cost: { pc: 10 }, effects: [{ finance: 'raiseCeiling' }] },
      { label: 'Hold out another week', effects: [{ stat: 'approval', delta: -1 }] },
    ],
    defaultChoice: 0,
  },
];
