/** The cabinet table: who holds what, how good they are, and how loyal. */
import { useState } from 'react';
import { opinion, type Character, type GameState } from '../engine';
import { GOAL_LABEL, signed } from './format';
import { useDesk } from './store';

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
                  {c.name} · competence {c.traits.competence.toFixed(2)} · opinion {signed(opinion(g, c.id, me))}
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
