/** Public engine API. The UI imports from here and nowhere deeper. */
export { createGame, deriveRole, step, STATE_VERSION, type NewGameOptions, type StepResult } from './game';
export { advance, AP_PER_WEEK, SPAN_DAYS, type AdvanceResult, type Interrupt, type Span } from './pipeline';
export { listActions, checkAction, getAction, ACTION_META, type PlayerAction, type ActionGroup, type ParamKind, type ParamSpec } from './actions';
export { opinion, baseline, decayedWeight, MEMORY_DEFAULTS } from './memory';
export { uprisingChance } from './regime';
export { choiceCost, PC_FLOOR } from './storylets';
export { renderTemplate } from './templates';
export { forecast, unitShare, nationalShare, willingness, daysToElection, twoParties, otherParty, candidateStrength, isElectionYear, MAJORITY_EV, TOTAL_DELEGATES } from './elections';
export { registerPack, getPack, type CountryPack, type PersonSeed } from './pack';
export { lintStorylets } from './lint';
export { applyNameOverrides, parseNameFile, type NameFile } from './names';
export { serialize, deserialize, SaveError, SAVE_VERSION } from './save';
export { findStorylet, sel, type Storylet, type Choice, type CastSpec } from './storylets';
export * from './types';
export { projectBill, billDef, governingParty, isLaw, activeBill, FILIBUSTER_OFF } from './congress';
export { fundedUntil, canBlock } from './fiscal';
export { computeLegacy, type Legacy } from './legacy';
export { leader as nationLeader } from './diplomacy';
