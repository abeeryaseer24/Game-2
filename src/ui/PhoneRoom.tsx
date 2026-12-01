/** The phone: every foreign leader one call away, and how they feel about you. */
import { nationLeader, opinion, type GameState, type Nation } from '../engine';
import { signed } from './format';
import { useDesk } from './store';

const STANCE: Record<Nation['stance'], string> = { ally: 'ALLY', partner: 'PARTNER', neutral: 'NEUTRAL', rival: 'RIVAL', adversary: 'ADVERSARY' };
const ORDER: Nation['stance'][] = ['ally', 'partner', 'neutral', 'rival', 'adversary'];

export function PhoneRoom({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const select = useDesk((s) => s.select);
  const head = g.meta.role === 'head';
  const nations = Object.values(g.nations).sort((a, b) => ORDER.indexOf(a.stance) - ORDER.indexOf(b.stance) || b.tension - a.tension);
  const callIt = (n: Nation, approach: string) => act({ type: 'phoneLeader', params: { nationId: n.id, approach } });
  return (
    <div className="room-phone">
      <p className="room-note">
        {head ? 'Every call costs an hour of your week. Leaders remember compliments for weeks and humiliations for years.' : 'As opposition leader you can build relationships for later, but only a head of government can make demands.'}
      </p>
      <div className="rolodex">
        {nations.map((n) => {
          const l = nationLeader(g, n);
          const o = l ? opinion(g, l.id, g.meta.playerId) : 0;
          return (
            <article key={n.id} className={`rcard ${n.stance}`}>
              <header>
                <h3>{n.name}</h3>
                <span className="chit neg">{STANCE[n.stance]}</span>
              </header>
              {l && (
                <button className="inline who-line" onClick={() => select(l.id)}>
                  {l.name}, {l.title}
                </button>
              )}
              <div className="gauge">
                <span>Warmth</span>
                <i style={{ width: `${(o + 1) * 50}%`, background: o >= 0 ? '#3e6b3a' : 'var(--stamp)' }} />
                <b>{signed(o, 1)}</b>
              </div>
              <div className="gauge">
                <span>Tension</span>
                <i style={{ width: `${n.tension}%`, background: n.tension > 70 ? 'var(--stamp)' : 'var(--carbon)' }} />
                <b>{Math.round(n.tension)}</b>
              </div>
              <p className="flags">
                {n.atWar && <span className="stamp small">AT WAR</span>}
                {n.trade && <span className="tagline">Trade deal</span>}
                {n.sanctioned && <span className="tagline red">Under sanctions</span>}
              </p>
              <div className="calls">
                <button onClick={() => callIt(n, 'compliment')}>Compliment</button>
                <button onClick={() => callIt(n, 'promise')}>Promise support</button>
                {head && <button onClick={() => callIt(n, 'ask')}>Ask a favour</button>}
                {head && <button onClick={() => callIt(n, 'threaten')}>Threaten</button>}
                <button className="dark" onClick={() => callIt(n, 'insult')}>
                  Insult
                </button>
              </div>
              {head && (
                <div className="calls">
                  {!n.trade && !n.sanctioned && <button onClick={() => act({ type: 'tradeDeal', params: { nationId: n.id } })}>Trade deal</button>}
                  <button onClick={() => act({ type: 'toggleSanctions', params: { nationId: n.id } })}>{n.sanctioned ? 'Lift sanctions' : 'Sanctions'}</button>
                  {n.atWar ? (
                    <button onClick={() => act({ type: 'seekCeasefire', params: { nationId: n.id } })}>Seek ceasefire</button>
                  ) : (
                    <button className="dark" onClick={() => act({ type: 'militaryStrike', params: { nationId: n.id } })}>
                      Strike
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
