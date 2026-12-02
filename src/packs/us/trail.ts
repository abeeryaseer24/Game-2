/** The general election: conventions, debates, moderators' questions, and who could join a ticket. */
import type { TrailDef } from '../../engine/pack';
import type { Storylet } from '../../engine/storylets';

export const US_TRAIL: TrailDef = {
  conventions: { outParty: '07-15', inParty: '08-19' },
  debates: [
    { monthDay: '09-29', label: 'The first presidential debate' },
    { monthDay: '10-06', label: 'The vice-presidential debate', deputies: true },
    { monthDay: '10-13', label: 'The second presidential debate' },
    { monthDay: '10-22', label: 'The third presidential debate' },
  ],
  questions: {
    prices: ['Groceries cost a third more than four years ago. What will you do about it, and when?', 'A family in Ohio says rent takes half their pay. What do you tell them?'],
    economy: ['Factories are closing in the industrial Midwest. Why should those workers trust you?', 'Economists say a recession is coming. What would you do in your first hundred days?'],
    immigration: ['Border crossings are up again. What, specifically, would you do at the southern border?', 'Eleven million people live here without papers. Should any of them be able to stay?'],
    healthcare: ['A woman in Georgia rations her insulin. What would you do for her?', 'Should every American be able to buy into a public insurance plan?'],
    crime: ['Violent crime is rising in some cities and falling in others. What would you do?', 'Would you send federal agents into a city whose mayor did not want them?'],
    abortion: ['Should abortion law be set in Washington or in the states?', 'Would you sign a national ban, or a national guarantee, if Congress sent you one?'],
    democracy: ['Will you accept the result of this election, whatever it is?', 'Your opponent says you would abuse the powers of the office. Answer them.'],
    climate: ['Wildfires and floods cost two hundred billion dollars last year. What would you do?', 'Should the country still be drilling for more oil and gas?'],
    foreign: ['Would you send American troops to defend Taiwan?', 'What would you say tonight to the families of soldiers deployed abroad?'],
  },
  mates: {
    'rep-vp': { state: 'OH', blocs: { rural: 1, young: 0.5 } },
    'rep-gov': { state: 'FL', blocs: { evangelical: 1, latino: 0.5 } },
    'rep-state': { state: 'SC', blocs: { suburbanWomen: 1, seniors: 0.5 } },
    'rep-speaker': { state: 'LA', blocs: { evangelical: 1 } },
    'rep-homeland': { state: 'TX', blocs: { rural: 0.5 } },
    'rep-treasury': { state: 'NY', blocs: { seniors: 0.5 } },
    'dem-gov': { state: 'CA', blocs: { young: 0.5, latino: 0.5 } },
    'dem-firebrand': { state: 'NY', blocs: { young: 2, latino: 1, seniors: -0.5 } },
    'dem-whip': { state: 'MN', blocs: { suburbanWomen: 1 } },
    'dem-armed': { state: 'AZ', blocs: { seniors: 0.5, rural: 0.5 } },
    'dem-house': { state: 'NY', blocs: { black: 1.5 } },
    'dem-finance': { state: 'PA', blocs: { union: 1 } },
    'dem-judiciary': { state: 'NM', blocs: { latino: 1 } },
  },
};

export const US_TRAIL_STORYLETS: Storylet[] = [
  {
    id: 'convention',
    countries: ['us'],
    roles: '*',
    queuedOnly: true,
    system: true,
    interrupt: true,
    title: 'Your convention opens tomorrow',
    text: 'Four nights of prime time, forty million viewers, and one acceptance speech. Your strategists disagree about who it should be for.',
    choices: [
      { label: 'Unite the party: every wing on stage, every rival on the podium', effects: [{ convention: 'unity' }] },
      { label: 'Fire up the base: red meat and the songs they know', effects: [{ convention: 'base' }] },
      { label: 'Reach for the middle: moderate speakers and a softer tone', effects: [{ convention: 'middle' }] },
    ],
    defaultChoice: 0,
  },
];
