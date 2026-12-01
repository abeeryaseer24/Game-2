import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { createGame } from '../../src/engine';
import { registerPacks } from '../../src/packs';
import { deleteSlot, exportText, importText, listSlots, loadSlot, saveSlot } from '../../src/persist/saves';

beforeAll(registerPacks);

describe('IndexedDB save slots', () => {
  it('saves, lists, loads and deletes slots', async () => {
    const a = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'slot-a' });
    const b = createGame({ countryId: 'us', partyId: 'dem', mode: 'presentDay', seed: 'slot-b' });
    await saveSlot('autosave', a);
    await saveSlot('manual-1', b);
    expect(await listSlots()).toEqual([
      { slot: 'autosave', date: '2026-12-01', countryId: 'us', day: 0 },
      { slot: 'manual-1', date: '2026-12-01', countryId: 'us', day: 0 },
    ]);
    expect(await loadSlot('manual-1')).toEqual(b);
    await deleteSlot('autosave');
    expect(await loadSlot('autosave')).toBeNull();
    expect((await listSlots()).map((x) => x.slot)).toEqual(['manual-1']);
  });

  it('exports and imports a run as text', () => {
    const s = createGame({ countryId: 'us', partyId: 'rep', mode: 'presentDay', seed: 'share' });
    expect(importText(exportText(s))).toEqual(s);
  });
});
