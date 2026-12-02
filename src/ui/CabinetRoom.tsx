/** The cabinet table: who holds what, how good they are, and how loyal. */
import { useState } from 'react';
import { deputyPost, lineOfSuccession, opinion, type Character, type GameState } from '../engine';
import { GOAL_LABEL, signed } from './format';
import { useDesk } from './store';
import { Personal } from './Personal';

export function CabinetRoom({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const select = useDesk((s) => s.select);
  const me = g.meta.playerId;
  const party = g.meta.playerPartyId;
  const ministers = Object.values(g.characters).filter((c) => c.partyId === party && c.kind === 'minister' && c.post && c.status === 'active');
  const vacant = [
    ...new Set(
      Object.values(g.characters)
        .filter((c) => c.partyId === party && c.kind === 'minister' && c.status !== 'active')
        .map((c) => c.title)
        .filter((post) => post && !ministers.some((m) => m.post === post)),
    ),
  ];
  const bench = Object.values(g.characters).filter((c) => c.partyId === party && c.status === 'active' && c.id !== me && !c.post && c.title !== 'Former President' && c.kind !== 'minister');
  const [pick, setPick] = useState<Record<string, string>>({});
  const line = lineOfSuccession(g);
  const vpPost = deputyPost(g);
  const vpVacant = g.meta.role === 'head' && vpPost !== null && line[0]?.id === null;
  const vpPool = Object.values(g.characters)
    .filter((c) => c.partyId === party && c.status === 'active' && c.id !== me && c.title !== 'Former President' && (c.kind === 'partyFigure' || c.kind === 'minister' || c.kind === 'legislator'))
    .sort((a, b) => b.traits.competence - a.traits.competence);

  const row = (c: Character) => {
    const o = opinion(g, c.id, me);
    return (
      <tr key={c.id}>
        <td>
          <button className="inline" onClick={() => select(c.id)}>
            {c.name}
          </button>
          <small className="sub">{c.post}</small>
        </td>
        <td className="n">{c.traits.competence.toFixed(2)}</td>
        <td className="n">{c.traits.loyalty.toFixed(2)}</td>
        <td className={`n ${o < 0 ? 'red' : ''}`}>{signed(o)}</td>
        <td>{GOAL_LABEL[c.goal.kind]}</td>
        <td className="acts">
          <button className="inline" onClick={() => act({ type: 'praise', params: { targetId: c.id } })}>
            Praise
          </button>
          <button className="inline" onClick={() => act({ type: 'rebuke', params: { targetId: c.id, publicly: false } })}>
            Rebuke
          </button>
          <button className="inline red" onClick={() => act({ type: 'sack', params: { targetId: c.id } })}>
            Sack
          </button>
        </td>
      </tr>
    );
  };

  return (
    <div className="room-cabinet">
      <Personal g={g} />
      <section className="sheet">
        <h3>{g.meta.role === 'head' ? 'The Cabinet' : 'Your leadership team'}</h3>
        <table className="ledger">
          <thead>
            <tr>
              <th>Who</th>
              <th className="n">Competence</th>
              <th className="n">Loyalty</th>
              <th className="n">Opinion of you</th>
              <th>Wants</th>
              <th />
            </tr>
          </thead>
          <tbody>{ministers.map(row)}</tbody>
        </table>
      </section>
      {line.length > 0 && (
        <section className="sheet">
          <h3>Line of succession</h3>
          <ol className="succession">
            {line.map((x, i) => {
              const c = x.id ? g.characters[x.id] : undefined;
              return (
                <li key={x.post}>
                  <span className="n">{i + 1}</span>
                  <span>{x.post}</span>
                  {c ? (
                    <button className="inline" onClick={() => select(c.id)}>
                      {c.name}
                      {c.age ? <small>, {c.age}</small> : null}
                      {c.partyId ? <small>, {g.parties[c.partyId]?.shortName}</small> : null}
                    </button>
                  ) : (
                    <em>Vacant</em>
                  )}
                </li>
              );
            })}
          </ol>
          {vpVacant && (
            <div className="vacancy">
              <b>{vpPost}</b>
              <select value={pick.__vp ?? ''} onChange={(e) => setPick((x) => ({ ...x, __vp: e.target.value }))} aria-label={`Nominee for ${vpPost}`}>
                <option value="">Choose a nominee…</option>
                {vpPool.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}: competence {Math.round(c.traits.competence * 100)}, opinion of you {signed(opinion(g, c.id, me))}
                  </option>
                ))}
              </select>
              <button className="primary" disabled={!pick.__vp} onClick={() => act({ type: 'nominateDeputy', params: { targetId: pick.__vp } })}>
                Send to the Senate
              </button>
            </div>
          )}
        </section>
      )}
      <section className="sheet">
        <h3>Empty chairs</h3>
        {vacant.length === 0 && <p className="empty-ink">Every post is filled. Sack someone and the chair opens here.</p>}
        {vacant.map((post) => (
          <div key={post} className="vacancy">
            <b>{post}</b>
            <select value={pick[post] ?? ''} onChange={(e) => setPick((x) => ({ ...x, [post]: e.target.value }))} aria-label={`Candidate for ${post}`}>
              <option value="">Choose who to appoint…</option>
              {bench.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}: competence {Math.round(c.traits.competence * 100)}, opinion of you {signed(opinion(g, c.id, me))}
                </option>
              ))}
            </select>
            <button className="primary" disabled={!pick[post]} onClick={() => act({ type: 'appoint', params: { targetId: pick[post], post } })}>
              Appoint
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
