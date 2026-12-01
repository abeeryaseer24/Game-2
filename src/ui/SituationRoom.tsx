/** The situation room: live crises, the world's flashpoints, and the levers of state. */
import { nationLeader, type GameState } from '../engine';
import { useDesk } from './store';

export function SituationRoom({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const head = g.meta.role === 'head';
  const crises = Object.values(g.crises).filter((c) => c.outcome === null);
  const recent = Object.values(g.crises)
    .filter((c) => c.outcome !== null)
    .sort((a, b) => b.startedDay - a.startedDay)
    .slice(0, 6);
  const hot = Object.values(g.nations)
    .sort((a, b) => b.tension - a.tension)
    .slice(0, 8);
  const r = g.regime;
  const OUTCOME: Record<string, string> = { handled: 'Handled', botched: 'Botched', ended: 'Over' };

  return (
    <div className="room-situation">
      <section className="sheet">
        <h3>Live crises</h3>
        {crises.length === 0 && <p className="empty-ink">Nothing is burning. Enjoy it while it lasts.</p>}
        {crises.map((c) => {
          const m = c.ministerId ? g.characters[c.ministerId] : undefined;
          return (
            <div key={c.id} className="crisis big">
              <h4>{c.title}</h4>
              <div className="gauge wide">
                <span>Response</span>
                <i style={{ width: `${c.response * 100}%`, background: c.response >= 0.5 ? '#3e6b3a' : 'var(--stamp)' }} />
                <b>{Math.round(c.response * 100)}</b>
              </div>
              <p className="meta">
                Day {g.meta.day - c.startedDay + 1} · severity {Math.round(c.severity * 10)}/10{m ? ` · ${m.name} in charge` : ''}
              </p>
            </div>
          );
        })}
        {recent.length > 0 && (
          <>
            <h3 className="sub-h">Recently</h3>
            {recent.map((c) => (
              <p key={c.id} className="record">
                <b>{c.title}</b> · {OUTCOME[c.outcome ?? ''] ?? ''}
              </p>
            ))}
          </>
        )}
      </section>

      <div className="war-cols">
        <section className="sheet">
          <h3>Flashpoints</h3>
          {hot.map((n) => (
            <div key={n.id} className="gauge wide">
              <span>
                {n.name}
                {n.atWar ? ' (war)' : ''}
              </span>
              <i style={{ width: `${n.tension}%`, background: n.tension > 70 ? 'var(--stamp)' : 'var(--carbon)' }} />
              <b>{Math.round(n.tension)}</b>
            </div>
          ))}
          <p className="meta">Above 85, a standoff begins. {nationLeader(g, hot[0]!)?.name} is the leader to watch.</p>
        </section>

        <section className="sheet">
          <h3>The state of the republic</h3>
          <dl className="effort">
            <div>
              <dt>Regime</dt>
              <dd>{r.type === 'democracy' ? 'Constitutional democracy' : r.type}</dd>
            </div>
            <div>
              <dt>Press freedom</dt>
              <dd>{Math.round(r.pressFreedom)}</dd>
            </div>
            <div>
              <dt>Independent courts</dt>
              <dd>{Math.round(r.judicialIndependence)}</dd>
            </div>
            <div>
              <dt>Elections</dt>
              <dd>{r.electionsSuspended ? 'Suspended' : 'On schedule'}</dd>
            </div>
          </dl>
          <h3 className="sub-h">{head ? 'Powers you could take' : 'What the street could do'}</h3>
          <div className="quick">
            {head ? (
              <>
                <button className="dark" onClick={() => act({ type: 'declareEmergency' })}>Declare an emergency</button>
                <button className="dark" onClick={() => act({ type: 'purgeCourts' })}>Purge the courts</button>
                <button className="dark" onClick={() => act({ type: 'suspendElections' })}>Suspend elections</button>
                <button className="dark" onClick={() => act({ type: 'proclaimRule' })}>Rule by decree</button>
              </>
            ) : (
              <>
                <button onClick={() => act({ type: 'organiseRally' })}>Organise a rally</button>
                <button onClick={() => act({ type: 'generalStrike' })}>Call a general strike</button>
                <button className="dark" onClick={() => act({ type: 'courtOfficers' })}>Sound out officers</button>
                <button className="dark" onClick={() => act({ type: 'launchUprising' })}>Launch an uprising</button>
              </>
            )}
          </div>
          <p className="meta">Everything here works. The bill arrives later.</p>
        </section>
      </div>
    </div>
  );
}
