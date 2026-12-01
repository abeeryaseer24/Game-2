import { hasPack, registerPack } from '../engine/pack';
import { US_PACK } from './us/pack';

export const PACKS = [US_PACK];

/** Registers every built country pack with the engine. Safe to call repeatedly. */
export function registerPacks(): void {
  for (const p of PACKS) if (!hasPack(p.id)) registerPack(p);
}
