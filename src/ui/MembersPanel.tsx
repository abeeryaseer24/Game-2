/** Every member of Congress: find the waverers on a bill and work on them one by one. */
import { useMemo, useState } from 'react';
import { billDef, memberYes, type BillState, type GameState } from '../engine';
import { signed } from './format';
import { useDesk } from './store';

export function MembersPanel({ g, bill }: { g: GameState; bill: BillState | null }) {
  const act = useDesk((s) => s.act);
  const [chamber, setChamber] = useState('house');
  const [party, setParty] = useState('all');
  const [state, setState] = useState('');
  const def = bill ? billDef(g, bill.billId) : undefined;

  const rows = useMemo(() => {
    const list = g.legislature.members
      .filter((m) => m.chamber === chamber && (party === 'all' || m.party === party) && (!state || m.state === state.toUpperCase()))
      .map((m) => ({ m, p: def && bill ? memberYes(g, m, bill, def) : null }));
    // Waverers first when a bill is chosen; otherwise by state.
    return list.sort((a, b) => (a.p !== null && b.p !== null ? Math.abs(a.p - 0.5) - Math.abs(b.p - 0.5) : a.m.state.localeCompare(b.m.state) || a.m.seat - b.m.seat)).slice(0, 40);
  }, [g, chamber, party, state, bill, def]);

  if (g.legislature.members.length === 0) return null;
  return (
    <section className="sheet members">
      <div className="members-head">
        <h3>{def ? `How members stand on the ${def.title}` : 'Members'}</h3>
        <div className="filters">
          <select value={chamber} onChange={(e) => setChamber(e.target.value)} aria-label="Chamber">
            {g.legislature.chambers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select value={party} onChange={(e) => setParty(e.target.value)} aria-label="Party">
            <option value="all">Both parties</option>
            {Object.values(g.parties).map((p) => (
              <option key={p.id} value={p.id}>
                {p.shortName}s
              </option>
            ))}
          </select>
          <input value={state} onChange={(e) => setState(e.target.value)} placeholder="State, e.g. PA" maxLength={2} aria-label="State" />
        </div>
      </div>
      <p className="meta">{def ? 'The forty members closest to the line, most persuadable first.' : 'Choose a bill above to see who is wavering.'}</p>
      <table className="ledger">
        <thead>
          <tr>
            <th>Member</th>
            <th className="n">Lean</th>
            <th className="n">Loyalty</th>
            <th className="n">Toward you</th>
            {def && <th className="n">Votes yes</th>}
            {bill && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ m, p }) => (
            <tr key={m.id}>
              <td>
                <span className="swatch-dot" style={{ background: g.parties[m.party]?.colour }} /> {m.name}
                <small className="sub">
                  {m.state}
                  {m.chamber === 'house' ? `-${m.seat}` : ''}, {m.seniority} years{m.characterId ? ', notable' : ''}
                </small>
              </td>
              <td className="n">{m.lean > 0 ? `R+${m.lean}` : m.lean < 0 ? `D+${-m.lean}` : 'EVEN'}</td>
              <td className="n">{m.loyalty.toFixed(2)}</td>
              <td className={`n ${m.grudge < 0 ? 'red' : ''}`}>{signed(m.grudge, 1)}</td>
              {def && <td className={`n ${p !== null && p >= 0.5 ? 'yes' : 'no'}`}>{p !== null ? `${Math.round(p * 100)}%` : ''}</td>}
              {bill && (
                <td className="acts">
                  <button className="inline" onClick={() => act({ type: 'whipMember', params: { billStateId: bill.id, memberId: m.id } })}>
                    Work on
                  </button>
                  <button className="inline" onClick={() => act({ type: 'memberDeal', params: { billStateId: bill.id, memberId: m.id } })}>
                    Buy
                  </button>
                  {m.party === g.meta.playerPartyId && (
                    <button className="inline red" onClick={() => act({ type: 'leanOnMember', params: { memberId: m.id } })}>
                      Lean on
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
