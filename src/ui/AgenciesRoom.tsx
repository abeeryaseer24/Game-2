/** The machinery of state: agencies and their heads, the Court, pardons, and the levers no one should pull. */
import { useState } from 'react';
import { agencyCompetence, agencyHead, courtMedian, justices, type GameState } from '../engine';
import { signed } from './format';
import { useDesk } from './store';

export function AgenciesRoom({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const select = useDesk((s) => s.select);
  const head = g.meta.role === 'head';
  const [nominee, setNominee] = useState<Record<string, string>>({});
  const [target, setTarget] = useState('');
  const candidates = Object.values(g.characters)
    .filter((c) => c.status === 'active' && c.id !== g.meta.playerId && !['judge', 'foreignLeader', 'journalist', 'tycoon', 'personality'].includes(c.kind))
    .sort((a, b) => b.traits.competence - a.traits.competence);
  const rivals = Object.values(g.characters).filter((c) => c.status === 'active' && c.id !== g.meta.playerId && c.kind !== 'judge' && c.kind !== 'foreignLeader');
  const bench = justices(g).sort((a, b) => a.ideology - b.ideology);
  const pardonable = Object.values(g.characters).filter((c) => c.status === 'detained' || Object.values(g.scandals).some((x) => x.subjectId === c.id && x.outcome === 'charged'));

  return (
    <div className="room-agencies">
      <section className="sheet">
        <h3>The agencies</h3>
        <table className="ledger">
          <thead>
            <tr>
              <th>Agency</th>
              <th>Head</th>
              <th className="n">Competence</th>
              <th className="n">Independence</th>
              <th className="n">Morale</th>
              {head && <th />}
            </tr>
          </thead>
          <tbody>
            {Object.values(g.agencies).map((a) => {
              const h = agencyHead(g, a);
              return (
                <tr key={a.id}>
                  <td>
                    {a.name}
                    <small className="sub">{a.post}</small>
                  </td>
                  <td>
                    {h ? (
                      <button className="inline" onClick={() => select(h.id)}>
                        {h.name}
                      </button>
                    ) : (
                      <span className="red">Vacant</span>
                    )}
                  </td>
                  <td className="n">{agencyCompetence(g, a).toFixed(2)}</td>
                  <td className="n">{Math.round(a.independence * 100)}</td>
                  <td className={`n ${a.morale < 40 ? 'red' : ''}`}>{Math.round(a.morale)}</td>
                  {head && (
                    <td className="acts">
                      {h ? (
                        <button className="inline red" onClick={() => act({ type: 'fireAgencyHead', params: { agencyId: a.id } })}>
                          Fire
                        </button>
                      ) : (
                        <>
                          <select value={nominee[a.id] ?? ''} onChange={(e) => setNominee((x) => ({ ...x, [a.id]: e.target.value }))} aria-label={`Nominee for ${a.post}`}>
                            <option value="">Nominee…</option>
                            {candidates.slice(0, 30).map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.traits.competence.toFixed(2)})
                              </option>
                            ))}
                          </select>
                          <button className="inline" disabled={!nominee[a.id]} onClick={() => act({ type: 'nominate', params: { agencyId: a.id, targetId: nominee[a.id] } })}>
                            Send to the Senate
                          </button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <div className="war-cols">
        <section className="sheet">
          <h3>The Supreme Court</h3>
          <p className="meta">Median justice {signed(courtMedian(g))}. Laws far from the median get struck down.</p>
          {bench.map((j) => (
            <div key={j.id} className="justice">
              <button className="inline" onClick={() => select(j.id)}>
                {j.name}
              </button>
              <span className="lean">
                <i style={{ left: `${(j.ideology + 1) * 50}%` }} />
              </span>
              <small>
                {j.title === 'Chief Justice of the United States' ? 'Chief Justice ' : ''}
                {j.age ?? '?'}
              </small>
            </div>
          ))}
        </section>

        <section className="sheet">
          <h3>Mercy and its uses</h3>
          {pardonable.length === 0 && <p className="empty-ink">Nobody is in prison or charged who you could pardon.</p>}
          {pardonable.map((c) => (
            <p key={c.id} className="record">
              <b>{c.name}</b>, {c.status === 'detained' ? 'detained' : 'charged'}{' '}
              {head && (
                <button className="inline" onClick={() => act({ type: 'pardon', params: { targetId: c.id } })}>
                  Pardon
                </button>
              )}
            </p>
          ))}
          {head && (
            <>
              <h3 className="sub-h">The levers no one should pull</h3>
              <div className="leak">
                <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Target">
                  <option value="">Choose a target…</option>
                  {rivals.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}, {c.post ?? c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="quick">
                <button className="dark" disabled={!target} onClick={() => act({ type: 'orderInvestigation', params: { targetId: target } })}>
                  Have Justice investigate
                </button>
                <button className="dark" disabled={!target} onClick={() => act({ type: 'orderAudit', params: { targetId: target } })}>
                  Have the IRS audit
                </button>
                <button className="dark" onClick={() => act({ type: 'selfPardon' })}>
                  Pardon yourself
                </button>
              </div>
              <p className="meta">An honest agency head may refuse, and will remember being asked.</p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
