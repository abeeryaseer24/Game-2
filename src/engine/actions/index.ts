import { registerBusinessActions } from './business';
import { registerCampaignActions, registerFinanceActions } from './campaign';
import { registerAgencyActions, registerCongressActions, registerMemberActions } from './congress';
import { registerCovertActions } from './covert';
import { registerMediaActions } from './media';
import { registerPeopleActions } from './people';
import { registerRegimeActions } from './regime';
import { registerRemovalActions } from './removal';
import { registerElectorateActions } from './electorate';
import { registerWarActions } from './war';
import { registerHomefrontActions } from './homefront';
import { registerWorldActions } from './world';
import { allActions } from './registry';

let registered = false;

/** Idempotent: registers the generic actions once per process. */
export function ensureActions(): void {
  if (registered || allActions().length > 0) {
    registered = true;
    return;
  }
  registerPeopleActions();
  registerCovertActions();
  registerMediaActions();
  registerBusinessActions();
  registerRegimeActions();
  registerCampaignActions();
  registerFinanceActions();
  registerCongressActions();
  registerMemberActions();
  registerAgencyActions();
  registerWorldActions();
  registerRemovalActions();
  registerElectorateActions();
  registerWarActions();
  registerHomefrontActions();
  registered = true;
}

export { checkPromises } from './people';
export * from './registry';
export { ACTION_META, type ActionGroup, type ParamKind, type ParamSpec } from './params';
