/** You as a person: health, the strain of the office, family, and the two staff closest to you. */
import { useState } from 'react';
import { STAFF_POSTS, staff, type Character, type GameState } from '../engine';
import { OrderButton } from './OrderButton';
import { useDesk } from './store';

export function Personal({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const select = useDesk((s) => s.select);
  const me = g.characters[g.meta.playerId]!;
  const p = g.personal;
  const [pick, setPick] = useState<Record<string, string>>({});
  const bench = Object.values(g.characters).filter((c) => c.partyId === g.meta.playerPartyId && c.status === 'active' && c.id !== me.id && !c.post && c.title !== 'Former President');
  const slot = (key: keyof typeof STAFF_POSTS, label: string) => {
    const c: Character | undefined = staff(g, key);
    return (
      <div className="field wide">
        <span>{label}</span>
        {c ? (
          <p>
            <button className="inline" onClick={() => select(c.id)}>
              {c.name}
            </button>
            , competence {Math.round(c.traits.competence * 100)}. {key === 'chief' ? 'Takes some of the strain off you.' : 'Cools the stories about you faster.'}
          </p>
        ) : (
          <p style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="red">Vacant.</span>
            <select value={pick[key] ?? ''} onChange={(e) => setPick((x) => ({ ...x, [key]: e.target.value }))} aria-label={label}>
              <option value="">Choose…</option>
              {bench.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}, competence {Math.round(b.traits.competence * 100)}
                </option>
              ))}
            </select>
            <button className="inline" disabled={!pick[key]} onClick={() => act({ type: 'appoint', params: { targetId: pick[key], post: STAFF_POSTS[key] } })}>
              Appoint
            </button>
          </p>
        )}
      </div>
    );
  };
  const healthColour = p.health >= 60 ? 'var(--good)' : p.health >= 35 ? 'var(--gold)' : 'var(--void)';
  return (
    <section className="sheet personal">
      <h3>You</h3>
      <div className="fields">
        <div className="field wide">
          <span>Health</span>
          <b>
            {Math.round(p.health)} of 100{me.age ? `, age ${me.age}` : ''}
          </b>
          <div className="health">
            <i style={{ width: `${p.health}%`, background: healthColour }} />
          </div>
        </div>
        <div className="field wide">
          <span>Strain of the office</span>
          <b className={p.stress > 60 ? 'red' : undefined}>{Math.round(p.stress)} of 100</b>
          <p>Crises, wars, scandals and low polls wear you down; your health follows.</p>
        </div>
        <div className="field wide">
          <span>Family</span>
          <p>{p.spouse ? `Married to ${p.spouse}.` : 'No family in the public eye.'}</p>
        </div>
        <div className="field wide">
          <span>Medical records</span>
          <p>{p.recordsPublic ? 'Public. A health scare will be met with sympathy.' : 'Private. A health scare will look like a cover-up.'}</p>
        </div>
        {slot('chief', 'Chief of staff')}
        {slot('press', 'Press secretary')}
      </div>
      <div className="orders-grid">
        <OrderButton g={g} id="takeTimeOff" />
        <OrderButton g={g} id="releaseRecords" />
      </div>
    </section>
  );
}
