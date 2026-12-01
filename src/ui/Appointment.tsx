/** New game: a letter of appointment on the desk. */
import { useEffect, useState } from 'react';
import { getPack, parseNameFile } from '../engine';
import { listSlots } from '../persist/saves';
import { useDesk } from './store';

const randomSeed = () => Math.random().toString(36).slice(2, 8);

export function Appointment() {
  const pack = getPack('us');
  const start = useDesk((s) => s.start);
  const resume = useDesk((s) => s.resume);
  const [partyId, setPartyId] = useState(pack.presentDay.governingPartyId);
  const [seed, setSeed] = useState(randomSeed);
  const [names, setNames] = useState<Record<string, string> | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [canResume, setCanResume] = useState(false);

  useEffect(() => {
    listSlots()
      .then((slots) => setCanResume(slots.some((s) => s.slot === 'autosave')))
      .catch(() => setCanResume(false));
  }, []);

  const onNameFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setNames(parseNameFile(await file.text()));
      setNameError(null);
    } catch (e) {
      setNames(null);
      setNameError((e as Error).message);
    }
  };

  return (
    <main className="appointment">
      <article className="letter">
        <h1>Mandate</h1>
        <p className="lede">
          {pack.name}, {pack.startDate.slice(0, 4)}. You lead a party for the whole run. What office you hold depends on how that party is doing.
        </p>

        <fieldset className="parties">
          <legend>Your party</legend>
          {pack.parties.map((p) => {
            const governing = p.id === pack.presentDay.governingPartyId;
            return (
              <label key={p.id} className={partyId === p.id ? 'party chosen' : 'party'}>
                <input type="radio" name="party" value={p.id} checked={partyId === p.id} onChange={() => setPartyId(p.id)} />
                <span className="swatch" style={{ background: p.colour }} aria-hidden="true" />
                <span className="pname">{p.name}</span>
                <span className="prole">{governing ? `You take office as ${pack.offices.head}.` : `You lead from the Senate as ${pack.offices.opposition}.`}</span>
              </label>
            );
          })}
        </fieldset>

        <div className="row">
          <label className="field-in">
            <span>Run seed</span>
            <input value={seed} onChange={(e) => setSeed(e.target.value)} spellCheck={false} />
          </label>
          <label className="field-in">
            <span>Name file (optional, stays on this computer)</span>
            <input type="file" accept="application/json,.json" onChange={(e) => onNameFile(e.target.files?.[0])} />
            {names && <small>{Object.keys(names).length} names will be applied.</small>}
            {nameError && <small className="err">{nameError}</small>}
          </label>
        </div>

        <div className="sign">
          <button className="primary" onClick={() => start({ countryId: 'us', partyId, mode: 'presentDay', seed, ...(names ? { nameOverrides: names } : {}) })}>
            Take office
          </button>
          {canResume && (
            <button className="secondary" onClick={() => void resume()}>
              Resume the last run
            </button>
          )}
        </div>
        <p className="fine">
          Present-day seat counts are from {pack.presentDay.accurateTo}{pack.presentDay.verified ? '' : ' and have not yet been checked'}. Every person in this game is fictional.
        </p>
      </article>
    </main>
  );
}
