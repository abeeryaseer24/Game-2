/** The states: the numbers people feel, the governors, disaster aid and the National Guard. */
import { useState } from 'react';
import { metricTargets, stateName, type GameState } from '../engine';
import { OrderButton } from './OrderButton';
import { signed } from './format';
import { useDesk } from './store';

function trend(now: number, target: number): string {
  const d = target - now;
  if (Math.abs(d) < Math.abs(now) * 0.01) return 'Holding steady';
  return d > 0 ? 'Rising' : 'Falling';
}

export function StatesRoom({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const head = g.meta.role === 'head';
  const m = g.metrics;
  const t = metricTargets(g);
  const [guard, setGuard] = useState('');
  const open = g.aidRequests.filter((a) => a.status === 'open');
  const govs = Object.values(g.governors).sort((a, b) => a.state.localeCompare(b.state));
  const mine = govs.filter((x) => x.party === g.meta.playerPartyId).length;
  // Red once a number is bad enough to hurt the party in power (the same thresholds the engine uses).
  const rows: [string, string, string, boolean][] = [
    ['Petrol', `$${m.petrol.toFixed(2)} a gallon`, trend(m.petrol, t.petrol), m.petrol > 3.5],
    ['Border encounters', `${Math.round(m.crossings)}k a month`, trend(m.crossings, t.crossings), m.crossings > 80],
    ['Violent crime', `${Math.round(m.crime)} per 100,000`, trend(m.crime, t.crime), m.crime > 410],
    ['Uninsured', `${m.uninsured.toFixed(1)}%`, trend(m.uninsured, t.uninsured), m.uninsured > 9.5],
    ['Emissions', `${(m.emissions / 1000).toFixed(2)}bn tonnes`, trend(m.emissions, t.emissions), m.emissions > 5000],
  ];
  return (
    <div className="room-states">
      <section className="sheet">
        <h3>What people feel</h3>
        <div className="ticker">
          {rows.map(([k, v, tr, bad]) => (
            <div key={k}>
              <span>{k}</span>
              <b className={bad ? 'red' : undefined}>{v}</b>
              <small className="sub">{bad ? `${tr}, and hurting you` : tr}</small>
            </div>
          ))}
        </div>
        <p className="meta" style={{ marginTop: 10 }}>
          Laws, programmes, orders, wars and the border force move these. When one goes bad, the issue behind it rises and the party in power takes the blame.
        </p>
      </section>

      {open.length > 0 && (
        <section className="sheet">
          <h3>Requests for disaster aid</h3>
          <ul className="progs">
            {open.map((a) => {
              const gov = g.governors[a.state];
              return (
                <li key={a.id} className="prog">
                  <h4>{stateName(g, a.state)}</h4>
                  <p>
                    Governor {gov?.name} asked {g.meta.day - a.day} days ago. Unanswered requests become a story after two weeks.
                  </p>
                  {head && (
                    <div className="quick" style={{ marginTop: 6 }}>
                      <button className="primary" onClick={() => act({ type: 'grantAid', params: { aidId: a.id } })}>
                        Approve $8bn in aid
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="sheet">
        <h3>Governors</h3>
        <p className="meta">
          {mine} of {govs.length} are from your party. The others sue over your sweeping executive orders and fight you when you take command of their Guard.
        </p>
        {head && (
          <div className="vacancy">
            <b>National Guard</b>
            <select value={guard} onChange={(e) => setGuard(e.target.value)} aria-label="State whose Guard to federalise">
              <option value="">Choose a state…</option>
              {govs.map((x) => (
                <option key={x.state} value={x.state}>
                  {stateName(g, x.state)}, Governor {x.name} ({g.parties[x.party]?.shortName})
                </option>
              ))}
            </select>
            {guard ? <OrderButton g={g} id="deployGuard" params={{ unitId: guard }} label="Federalise it" /> : <span />}
          </div>
        )}
        <table className="ledger">
          <thead>
            <tr>
              <th>State</th>
              <th>Governor</th>
              <th className="n">Relations with you</th>
            </tr>
          </thead>
          <tbody>
            {govs.map((x) => (
              <tr key={x.state}>
                <td>{stateName(g, x.state).replace(' (statewide)', '')}</td>
                <td>
                  <span className="swatch-dot" style={{ background: g.parties[x.party]?.colour }} /> {x.name}
                </td>
                <td className={`n ${x.relation < 0 ? 'red' : ''}`}>{signed(x.relation)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
