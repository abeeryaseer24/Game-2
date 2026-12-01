/**
 * Save slots in IndexedDB, plus export/import as text so friends can trade
 * runs. The only module that touches browser storage.
 */
import { createStore, del, entries, get, set, type UseStore } from 'idb-keyval';
import { deserialize, serialize } from '../engine/save';
import type { GameState } from '../engine/types';

let store: UseStore | null = null;
const db = () => (store ??= createStore('mandate-saves', 'slots'));

export interface SlotInfo {
  slot: string;
  date: string;
  countryId: string;
  day: number;
}

export async function saveSlot(slot: string, s: GameState): Promise<void> {
  await set(slot, serialize(s), db());
}

export async function loadSlot(slot: string): Promise<GameState | null> {
  const text = await get<string>(slot, db());
  return text === undefined ? null : deserialize(text);
}

export async function listSlots(): Promise<SlotInfo[]> {
  const all = await entries<string, string>(db());
  return all
    .map(([slot, text]) => {
      const s = deserialize(text);
      return { slot, date: s.meta.date, countryId: s.meta.countryId, day: s.meta.day };
    })
    .sort((a, b) => a.slot.localeCompare(b.slot));
}

export async function deleteSlot(slot: string): Promise<void> {
  await del(slot, db());
}

export const exportText = serialize;
export const importText = deserialize;
