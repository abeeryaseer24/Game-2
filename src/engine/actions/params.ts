/**
 * What each action needs from the player, as data. Interfaces build their
 * pickers from this; the engine never renders anything.
 */
import type { CharacterKind } from '../types';

export type ParamKind = 'character' | 'fact' | 'scandal' | 'company' | 'outlet' | 'promise' | 'text' | 'days' | 'toggle' | 'unit' | 'group' | 'money' | 'bill' | 'billState' | 'order' | 'nation' | 'approach' | 'member' | 'line' | 'agency' | 'bloc' | 'issue' | 'war' | 'programme' | 'route' | 'programmeState' | 'manager' | 'debateApproach' | 'aid' | 'covertOp' | 'state';

export interface ParamSpec {
  key: string;
  kind: ParamKind;
  label: string;
  /** For characters: only these kinds are sensible targets. */
  kinds?: CharacterKind[];
  /** For characters: only members of the player's party with a post. */
  ownPostHolders?: boolean;
  /** For facts: only facts the player knows and that are still secret. */
  knownSecret?: boolean;
  /** For scandals: only open stories about the player or their party. */
  ownOpen?: boolean;
}

export type ActionGroup = 'people' | 'media' | 'money' | 'covert' | 'street' | 'state' | 'campaign' | 'congress' | 'world' | 'war';

/** `hidden` actions have their own place on screen and stay out of the order lists. */
export const ACTION_META: Record<string, { group: ActionGroup; params: ParamSpec[]; hidden?: boolean }> = {
  praise: { group: 'people', params: [{ key: 'targetId', kind: 'character', label: 'Who' }] },
  rebuke: {
    group: 'people',
    params: [
      { key: 'targetId', kind: 'character', label: 'Who' },
      { key: 'publicly', kind: 'toggle', label: 'In public' },
    ],
  },
  promise: {
    group: 'people',
    params: [
      { key: 'targetId', kind: 'character', label: 'To whom' },
      { key: 'key', kind: 'text', label: 'What you promise' },
      { key: 'dueInDays', kind: 'days', label: 'Due in (days)' },
    ],
  },
  keepPromise: { group: 'people', params: [{ key: 'promiseId', kind: 'promise', label: 'Which promise' }] },
  sack: { group: 'people', params: [{ key: 'targetId', kind: 'character', label: 'Who', ownPostHolders: true }] },
  appoint: { group: 'people', params: [{ key: 'targetId', kind: 'character', label: 'Who' }, { key: 'post', kind: 'text', label: 'Which post' }] },
  speech: { group: 'media', params: [] },
  leakFact: { group: 'media', params: [{ key: 'factId', kind: 'fact', label: 'What to leak', knownSecret: true }] },
  courtTycoon: { group: 'money', params: [{ key: 'targetId', kind: 'character', label: 'Which tycoon', kinds: ['tycoon'] }] },
  regulate: { group: 'money', params: [{ key: 'companyId', kind: 'company', label: 'Which company' }] },
  nationalise: { group: 'money', params: [{ key: 'companyId', kind: 'company', label: 'Which company' }] },
  surveil: { group: 'covert', params: [{ key: 'targetId', kind: 'character', label: 'Who' }] },
  orderArrest: { group: 'covert', params: [{ key: 'targetId', kind: 'character', label: 'Who' }] },
  coverUp: {
    group: 'covert',
    params: [
      { key: 'scandalId', kind: 'scandal', label: 'Which story', ownOpen: true },
      { key: 'executorId', kind: 'character', label: 'Who does it', kinds: ['official', 'minister', 'officer'] },
    ],
  },
  organiseRally: { group: 'street', params: [] },
  buildNetwork: { group: 'street', params: [] },
  courtOfficers: { group: 'street', params: [] },
  generalStrike: { group: 'street', params: [] },
  launchUprising: { group: 'street', params: [] },
  declareEmergency: { group: 'state', params: [] },
  shutOutlet: { group: 'state', params: [{ key: 'outletId', kind: 'outlet', label: 'Which outlet' }] },
  purgeCourts: { group: 'state', params: [] },
  suspendElections: { group: 'state', params: [] },
  extendEmergency: { group: 'state', params: [] },
  liftEmergency: { group: 'state', params: [] },
  restoreElections: { group: 'state', params: [] },
  restoreConstitution: { group: 'state', params: [] },
  proclaimRule: { group: 'state', params: [] },
  runAds: {
    group: 'campaign',
    params: [
      { key: 'unitId', kind: 'unit', label: 'Where' },
      { key: 'amount', kind: 'money', label: 'How much ($M)' },
    ],
  },
  holdRally: { group: 'campaign', params: [{ key: 'unitId', kind: 'unit', label: 'Where' }] },
  openOffice: { group: 'campaign', params: [{ key: 'unitId', kind: 'unit', label: 'Where' }] },
  fundraiser: { group: 'campaign', params: [] },
  courtGroup: { group: 'campaign', params: [{ key: 'groupId', kind: 'group', label: 'Which group' }] },
  autoCampaign: { group: 'campaign', params: [{ key: 'amount', kind: 'money', label: 'How much ($M)' }] },
  introduceBill: { group: 'congress', params: [{ key: 'billId', kind: 'bill', label: 'Which bill' }] },
  whipVotes: { group: 'congress', params: [{ key: 'billStateId', kind: 'billState', label: 'Which bill' }] },
  cutDeal: { group: 'congress', params: [{ key: 'billStateId', kind: 'billState', label: 'Which bill' }] },
  decideBill: { group: 'congress', params: [{ key: 'billStateId', kind: 'billState', label: 'Which bill' }, { key: 'sign', kind: 'toggle', label: 'Sign it (unticked vetoes)' }] },
  signOrder: { group: 'congress', params: [{ key: 'orderId', kind: 'order', label: 'Which order' }] },
  endFilibuster: { group: 'congress', params: [] },
  whipMember: { group: 'congress', params: [{ key: 'billStateId', kind: 'billState', label: 'Which bill' }, { key: 'memberId', kind: 'member', label: 'Which member' }] },
  memberDeal: { group: 'congress', params: [{ key: 'billStateId', kind: 'billState', label: 'Which bill' }, { key: 'memberId', kind: 'member', label: 'Which member' }] },
  proposeBudget: { group: 'congress', params: [{ key: 'line', kind: 'line', label: 'Which line' }, { key: 'delta', kind: 'money', label: 'Change ($bn a year, negative cuts)' }] },
  pressureFed: { group: 'covert', params: [] },
  nominate: { group: 'state', params: [{ key: 'agencyId', kind: 'agency', label: 'Which agency' }, { key: 'targetId', kind: 'character', label: 'Nominee' }] },
  fireAgencyHead: { group: 'state', params: [{ key: 'agencyId', kind: 'agency', label: 'Which agency' }] },
  orderInvestigation: { group: 'covert', params: [{ key: 'targetId', kind: 'character', label: 'Who' }] },
  orderAudit: { group: 'covert', params: [{ key: 'targetId', kind: 'character', label: 'Who' }] },
  pardon: { group: 'state', params: [{ key: 'targetId', kind: 'character', label: 'Who' }] },
  selfPardon: { group: 'covert', params: [] },
  leanOnMember: { group: 'congress', params: [{ key: 'memberId', kind: 'member', label: 'Which member' }] },
  whipRemoval: { group: 'congress', params: [] },
  lobbyOnRemoval: { group: 'congress', params: [{ key: 'memberId', kind: 'member', label: 'Which member' }] },
  pushImpeachment: { group: 'congress', params: [] },
  resignOffice: { group: 'state', params: [] },
  nominateDeputy: { group: 'state', params: [{ key: 'targetId', kind: 'character', label: 'Nominee' }] },
  pickRunningMate: { group: 'campaign', hidden: true, params: [{ key: 'targetId', kind: 'character', label: 'Running mate' }] },
  hireManager: { group: 'campaign', hidden: true, params: [{ key: 'style', kind: 'manager', label: 'Manager' }] },
  answerDebate: { group: 'campaign', hidden: true, params: [{ key: 'approach', kind: 'debateApproach', label: 'How to answer' }] },
  grantAid: { group: 'state', params: [{ key: 'aidId', kind: 'aid', label: 'Which request' }] },
  deployGuard: { group: 'state', params: [{ key: 'unitId', kind: 'state', label: 'Which state' }] },
  covertOp: { group: 'covert', params: [{ key: 'nationId', kind: 'nation', label: 'Against' }, { key: 'op', kind: 'covertOp', label: 'Operation' }] },
  armsSale: { group: 'world', params: [{ key: 'nationId', kind: 'nation', label: 'To' }] },
  reaffirmAlliance: { group: 'world', params: [{ key: 'nationId', kind: 'nation', label: 'Which ally' }] },
  takeTimeOff: { group: 'people', params: [] },
  releaseRecords: { group: 'media', params: [] },
  courtBloc: { group: 'campaign', params: [{ key: 'blocId', kind: 'bloc', label: 'Which bloc' }] },
  setAgenda: { group: 'campaign', params: [{ key: 'issueId', kind: 'issue', label: 'Which issue' }] },
  phoneLeader: { group: 'world', params: [{ key: 'nationId', kind: 'nation', label: 'Which country' }, { key: 'approach', kind: 'approach', label: 'How to play it' }] },
  tradeDeal: { group: 'world', params: [{ key: 'nationId', kind: 'nation', label: 'Which country' }] },
  toggleSanctions: { group: 'world', params: [{ key: 'nationId', kind: 'nation', label: 'Which country' }] },
  militaryStrike: { group: 'world', params: [{ key: 'nationId', kind: 'nation', label: 'Which country' }] },
  seekCeasefire: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  escalateWar: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  deescalateWar: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  seekWarAuthorization: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  toggleBlockade: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  rallyCoalition: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  backchannel: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  withdrawForces: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  censorWar: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  warBonds: { group: 'war', params: [] },
  forceWarPowersVote: { group: 'war', params: [{ key: 'nationId', kind: 'war', label: 'Which war' }] },
  fundProgramme: { group: 'money', params: [{ key: 'programmeId', kind: 'programme', label: 'Programme' }, { key: 'route', kind: 'route', label: 'Paid for by' }] },
  cancelProgramme: { group: 'money', params: [{ key: 'programmeStateId', kind: 'programmeState', label: 'Programme under way' }] },
};
