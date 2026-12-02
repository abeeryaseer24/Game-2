/** Money and fame outside government: companies and who they own in Congress, and the sporting world. */
import { opinion, type GameState } from '../engine';
import { money, signed } from './format';
import { useDesk } from './store';

const SECTOR: Record<string, string> = {
  tech: 'Technology', chips: 'Semiconductors', ai: 'Artificial intelligence', energy: 'Energy', finance: 'Finance', media: 'Media',
  defence: 'Defence', retail: 'Retail', crypto: 'Crypto', pharma: 'Pharmaceuticals', autos: 'Autos', airlines: 'Airlines',
  agriculture: 'Agriculture', telecom: 'Telecoms', sports: 'Sport and gambling', prisons: 'Private prisons',
};

export function SocietyRoom({ g }: { g: GameState }) {
  const select = useDesk((s) => s.select);
  const act = useDesk((s) => s.act);
  const me = g.meta.playerId;
  const funded = (id: string) => g.legislature.members.filter((m) => m.donors.includes(id)).length;
  const companies = Object.values(g.companies).sort((a, b) => b.value - a.value);
  const athletes = Object.values(g.characters).filter((c) => c.kind === 'athlete' || (c.kind === 'personality' && /Commissioner/.test(c.title)));

  return (
    <div className="room-society">
      <section className="sheet">
        <h3>Corporate America</h3>
        <table className="ledger">
          <thead>
            <tr>
              <th>Company</th>
              <th>Run by</th>
              <th className="n">Value</th>
              <th className="n">Members funded</th>
              <th className="n">Owner on you</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((c) => {
              const owner = g.characters[c.ownerId];
              const o = owner ? opinion(g, owner.id, me) : 0;
              return (
                <tr key={c.id} className={c.status === 'nationalised' ? 'gone' : undefined}>
                  <td>
                    {c.name}
                    <small className="sub">
                      {SECTOR[c.sector] ?? c.sector}, {c.hqState ?? 'no fixed base'}
                      {c.status === 'nationalised' ? ', state-owned' : ''}
                    </small>
                  </td>
                  <td>
                    {owner && (
                      <button className="inline" onClick={() => select(owner.id)}>
                        {owner.name}
                      </button>
                    )}
                  </td>
                  <td className="n">{money(c.value)}</td>
                  <td className="n">{funded(c.id)}</td>
                  <td className={`n ${o < 0 ? 'red' : ''}`}>{signed(o, 1)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="sheet">
        <h3>The sporting world</h3>
        <div className="rolodex">
          {athletes.map((a) => {
            const o = opinion(g, a.id, me);
            return (
              <article key={a.id} className="rcard athlete">
                <header>
                  <h3>{a.name}</h3>
                </header>
                <button className="inline who-line" onClick={() => select(a.id)}>
                  {a.title}
                </button>
                {a.nickname && <p className="nick-line">“{a.nickname}”</p>}
                <div className="gauge">
                  <span>On you</span>
                  <i style={{ width: `${(o + 1) * 50}%`, background: o >= 0 ? 'var(--good)' : 'var(--void)' }} />
                  <b>{signed(o, 1)}</b>
                </div>
                <div className="calls">
                  <button onClick={() => act({ type: 'praise', params: { targetId: a.id } })}>Praise</button>
                  <button className="dark" onClick={() => act({ type: 'rebuke', params: { targetId: a.id, publicly: true } })}>
                    Attack in public
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
