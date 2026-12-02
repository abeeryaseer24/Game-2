/** The morning paper after a skip, what is coming up, and the save drawer. */
import { useEffect, useRef, useState } from 'react';
import { upcoming, type GameState, type LogEntry } from '../engine';
import { deleteSlot, exportText, importText, listSlots, loadSlot, saveSlot, type SlotInfo } from '../persist/saves';
import { longDate, shortDate } from './format';
import { useDesk } from './store';

/** Which stories lead: the run ending first, routine money news last. */
const WEIGHT: Record<string, number> = {
  ended: 100, removal: 90, succession: 88, regime: 85, election: 80, world: 70, intel: 65, scandal: 60, crisis: 58,
  resignation: 55, congress: 50, court: 48, states: 45, campaign: 40, money: 30, personal: 35,
};
const weight = (e: LogEntry) => (WEIGHT[e.kind] ?? 10) + (e.tags.includes('war') ? 8 : 0) + (e.tags.includes('broke') ? 6 : 0);

export function Morning({ g }: { g: GameState }) {
  const edition = useDesk((s) => s.edition);
  const close = useDesk((s) => s.closeEdition);
  if (!edition) return null;
  const ranked = [...edition.entries].filter((e) => e.kind !== 'storylet').sort((a, b) => weight(b) - weight(a));
  const [lead, ...rest] = ranked;
  if (!lead) return null;
  return (
    <section className="sheet morning" aria-label="Morning paper">
      <header className="masthead-small">
        <b>The Morning Ledger</b>
        <span>{longDate(g.meta.date)}</span>
      </header>
      <h2>{lead.text}</h2>
      <p className="meta">
        What happened between {shortDate(edition.from)} and {shortDate(edition.to)}.
      </p>
      <ul className="stories">
        {rest.slice(0, 6).map((e, i) => (
          <li key={i}>
            <time>{shortDate(e.date)}</time> {e.text}
          </li>
        ))}
      </ul>
      {rest.length > 6 && <p className="meta">{rest.length - 6} smaller items are on the wire.</p>}
      <div className="quick">
        <button onClick={close}>Put the paper down</button>
      </div>
    </section>
  );
}

export function Calendar({ g }: { g: GameState }) {
  const items = upcoming(g);
  return (
    <section className="calendar" aria-label="Coming up">
      <h2>Coming up</h2>
      {items.length === 0 && <p className="empty">Nothing scheduled in the next four months.</p>}
      <ol>
        {items.map((x, i) => (
          <li key={i} className={`k-${x.kind}`}>
            <b>{x.days === 0 ? 'Today' : x.days === 1 ? 'Tomorrow' : `${x.days} days`}</b>
            <span>{x.label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const SLOTS = ['slot-1', 'slot-2', 'slot-3'];

export function Saves({ g }: { g: GameState }) {
  const open = useDesk((s) => s.savesOpen);
  const toggle = useDesk((s) => s.toggleSaves);
  const load = useDesk((s) => s.load);
  const [slots, setSlots] = useState<SlotInfo[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => listSlots().then(setSlots).catch(() => setSlots([]));
  useEffect(() => {
    if (open) void refresh();
  }, [open]);
  if (!open) return null;
  const info = (id: string) => slots.find((x) => x.slot === id);
  const download = () => {
    const blob = new Blob([exportText(g)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mandate-${g.meta.date}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    try {
      load(importText(await f.text()));
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <section className="sheet saves" aria-label="Saved games">
      <h3>Saved games</h3>
      <p className="meta">The game also saves itself after every move. Slots stay in this browser; a file can go anywhere.</p>
      <table className="ledger">
        <tbody>
          {SLOTS.map((id, i) => {
            const s = info(id);
            return (
              <tr key={id}>
                <td>Slot {i + 1}</td>
                <td>{s ? `${longDate(s.date)}, day ${s.day + 1}` : <span className="empty-ink">Empty</span>}</td>
                <td className="acts">
                  <button className="inline" onClick={() => saveSlot(id, g).then(refresh).then(() => setMsg(`Saved to slot ${i + 1}.`))}>
                    Save here
                  </button>{' '}
                  {s && (
                    <>
                      <button className="inline" onClick={() => loadSlot(id).then((x) => x && load(x))}>
                        Load
                      </button>{' '}
                      <button className="inline red" onClick={() => deleteSlot(id).then(refresh)}>
                        Delete
                      </button>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="quick">
        <button onClick={download}>Download this game as a file</button>
        <button onClick={() => file.current?.click()}>Open a saved file</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void upload(e.target.files?.[0])} />
        <button onClick={toggle}>Close</button>
      </div>
      {msg && <p className="meta">{msg}</p>}
    </section>
  );
}
