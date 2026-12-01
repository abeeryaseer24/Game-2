/** Impeachment and the 25th Amendment: the decisions the engine puts on the desk. */
import type { Storylet } from '../../engine/storylets';

export const US_REMOVAL_STORYLETS: Storylet[] = [
  {
    id: 'impeachment-inquiry',
    countries: ['us'],
    roles: ['head'],
    queuedOnly: true,
    system: true,
    interrupt: true,
    title: 'The House opens an impeachment inquiry',
    text:
      'The Judiciary Committee has issued its first subpoenas. Your counsel lays out three ways to play it, and a fourth nobody in the room will say out loud.',
    choices: [
      {
        label: 'Cooperate: hand over the documents and let witnesses testify',
        effects: [{ removal: 'cooperate' }],
        outcome: 'It looks presidential. It also means the committee gets everything.',
      },
      {
        label: 'Stonewall: claim executive privilege and ignore the subpoenas',
        cost: { pc: 3 },
        effects: [{ removal: 'stonewall' }],
        outcome: 'The inquiry will be shorter and angrier, and there will be an article about this too.',
      },
      {
        label: 'Go on offence: call it a coup and rally the base',
        cost: { ap: 2 },
        effects: [{ removal: 'counter' }],
      },
      {
        label: 'Resign before it goes any further',
        effects: [{ removal: 'resign' }],
      },
    ],
    defaultChoice: 0,
  },
  {
    id: 'impeachment-caucus',
    countries: ['us'],
    roles: ['opposition', 'minorOpposition'],
    queuedOnly: true,
    system: true,
    interrupt: true,
    title: 'Your caucus wants articles of impeachment',
    text:
      'Your side holds the House, and the evidence against the President is out in the open. The chairs want to open an inquiry. The frontliners in swing seats want you to wait for the election.',
    choices: [
      {
        label: 'Open the inquiry',
        cost: { pc: 8 },
        effects: [{ removal: 'open' }],
        outcome: 'There is no taking it back now. Every vote from here is a vote on you as well.',
      },
      {
        label: 'Hold back and let the voters decide',
        effects: [{ removal: 'holdBack' }, { stat: 'leadershipSecurity', delta: -2 }],
        outcome: 'The frontliners thank you. The activists do not.',
      },
    ],
    defaultChoice: 1,
  },
  {
    id: 'twenty-fifth',
    countries: ['us'],
    roles: ['head'],
    queuedOnly: true,
    system: true,
    interrupt: true,
    title: 'They have invoked the 25th Amendment',
    text:
      'The letter arrived at the Capitol at six this morning, signed by the Vice President and most of your cabinet. Until you answer it, the Vice President is acting President.',
    choices: [
      {
        label: 'Contest it: declare that no inability exists and fight it in Congress',
        effects: [{ removal: 'contest' }],
        outcome: 'Congress has three weeks. They need two-thirds of both chambers to keep you out.',
      },
      {
        label: 'Fire every cabinet member who signed',
        cost: { pc: 10 },
        effects: [{ removal: 'purge' }],
        outcome: 'Without a cabinet majority the declaration collapses. So does a good deal else.',
      },
      {
        label: 'Step aside',
        effects: [{ removal: 'stepAside' }],
      },
    ],
    defaultChoice: 0,
  },
];
