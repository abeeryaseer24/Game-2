/** The world: each country's government, strength, stakes and leader, and every lever you have on it. */
import { COVERT, covertOdds, nationLeader, nationProfile, opinion, type CovertOp, type GameState, type Nation } from '../engine';
import { money, signed } from './format';
import { useDesk } from './store';

const STANCE: Record<Nation['stance'], string> = { ally: 'Treaty ally', partner: 'Partner', neutral: 'Non-aligned', rival: 'Rival', adversary: 'Adversary' };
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
        {head
          ? 'A call takes one agenda slot. Leaders remember compliments for weeks and humiliations for years. Trade deals and sanctions take two slots and some capital; a strike starts a war you will then have to run.'
          : 'As opposition leader you can build relationships for later. Only the President can make demands, trade or strike.'}
      </p>
      <div className="rolodex">
        {nations.map((n) => {
          const l = nationLeader(g, n);
          const p = nationProfile(g, n.id);
          const o = l ? opinion(g, l.id, g.meta.playerId) : 0;
          return (
            <article key={n.id} className={`rcard ${n.stance}`}>
              <header>
                <h3>{n.name}</h3>
                <span className={n.stance === 'adversary' || n.stance === 'rival' ? 'tagline red' : 'tagline'}>{STANCE[n.stance]}</span>
              </header>
              {l && (
                <button className="inline who-line" onClick={() => select(l.id)}>
                  {l.name}, {l.title}
                </button>
              )}
              {l?.archetype && <p className="meta" style={{ margin: '0 0 8px' }}>{l.archetype}.</p>}
              <div className="facts">
                <p>
                  <b>{p.government}</b>, military strength {p.power}
                  {p.nuclear ? ', nuclear-armed' : ''}, trade with you {p.trade ? `${money(p.trade)} a year` : 'none'}.
                </p>
                {p.interests && (
                  <p>
                    <b>Wants:</b> {p.interests}
                  </p>
                )}
                {p.leverage && (
                  <p>
                    <b>Leverage:</b> {p.leverage}
                  </p>
                )}
              </div>
              <div className="gauge">
                <span>Warmth</span>
                <i style={{ width: `${(o + 1) * 50}%`, background: o >= 0 ? 'var(--good)' : 'var(--void)' }} />
                <b>{signed(o, 1)}</b>
              </div>
              <div className="gauge">
                <span>Tension</span>
                <i style={{ width: `${n.tension}%`, background: n.tension > 70 ? 'var(--void)' : 'var(--ink)' }} />
                <b>{Math.round(n.tension)}</b>
              </div>
              <p className="flags">
                {n.atWar && <span className="tagline red">At war with you</span>}
                {n.trade && <span className="tagline">Trade deal in force</span>}
                {n.sanctioned && <span className="tagline red">Under your sanctions</span>}
                {n.treaty && <span className="tagline">Treaty ally</span>}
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
                  {!n.trade && !n.sanctioned && !n.atWar && <button onClick={() => act({ type: 'tradeDeal', params: { nationId: n.id } })}>Offer a trade deal</button>}
                  <button onClick={() => act({ type: 'toggleSanctions', params: { nationId: n.id } })}>{n.sanctioned ? 'Lift sanctions' : 'Impose sanctions'}</button>
                  {!n.atWar && (
                    <button className="dark" onClick={() => act({ type: 'militaryStrike', params: { nationId: n.id } })}>
                      Order a strike
                    </button>
                  )}
                </div>
              )}
              {head && (
                <div className="calls">
                  {n.treaty && <button onClick={() => act({ type: 'reaffirmAlliance', params: { nationId: n.id } })}>Reaffirm the treaty</button>}
                  {(n.stance === 'ally' || n.stance === 'partner' || n.stance === 'neutral') && !n.sanctioned && (
                    <button onClick={() => act({ type: 'armsSale', params: { nationId: n.id } })}>Sell them arms</button>
                  )}
                  {n.stance !== 'ally' &&
                    (Object.keys(COVERT) as CovertOp[]).map((op) => (
                      <button key={op} className="dark" title={COVERT[op].text} onClick={() => act({ type: 'covertOp', params: { nationId: n.id, op } })}>
                        {COVERT[op].label} ({Math.round(covertOdds(g, n, op) * 100)}%)
                      </button>
                    ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
