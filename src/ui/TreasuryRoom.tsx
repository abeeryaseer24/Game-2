/** The Treasury: where the money comes from, where it goes, and what the markets think of it. */
import { deficit, LINE_LABEL, sumLines, trifecta, type GameState } from '../engine';
import { money } from './format';
import { useDesk } from './store';
import { Programmes } from './Programmes';

const STEPS = [-100, -25, 25, 100];

export function TreasuryRoom({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const b = g.budget;
  if (!b) return <section className="sheet"><p className="empty-ink">This country keeps no federal books.</p></section>;
  const head = g.meta.role === 'head';
  const d = deficit(b);
  const headroom = b.debtLimit - b.debt;
  const fedChair = Object.values(g.characters).find((c) => c.post === 'Chair of the Federal Reserve');

  const lines = (rec: Record<string, number>, kind: 'revenue' | 'spending') => (
    <table className="ledger">
      <tbody>
        {Object.entries(rec).map(([k, v]) => (
          <tr key={k}>
            <td>{LINE_LABEL[k] ?? k}</td>
            <td className="n">{money(v)}</td>
            {head && (
              <td className="acts">
                {k !== 'interest' &&
                  STEPS.map((st) => (
                    <button key={st} className="inline" onClick={() => act({ type: 'proposeBudget', params: { line: k, delta: st } })}>
                      {st > 0 ? '+' : '−'}
                      {Math.abs(st)}
                    </button>
                  ))}
              </td>
            )}
          </tr>
        ))}
        <tr className="total">
          <td>{kind === 'revenue' ? 'Total revenue' : 'Total spending'}</td>
          <td className="n">{money(sumLines(rec))}</td>
          {head && <td />}
        </tr>
      </tbody>
    </table>
  );

  return (
    <div className="room-treasury">
      <section className="sheet">
        <h3>The books</h3>
        <div className="ticker">
        <div>
          <span>Deficit</span>
          <b className={d > 0 ? 'red' : ''}>{money(d)}</b>
        </div>
        <div>
          <span>National debt</span>
          <b>{money(b.debt)}</b>
        </div>
        <div>
          <span>Room under the ceiling</span>
          <b className={headroom < d / 2 ? 'red' : ''}>{money(headroom)}</b>
        </div>
        <div>
          <span>Fed rate</span>
          <b>{b.rate.toFixed(2)}%</b>
        </div>
        <div>
          <span>10-year yield</span>
          <b>{b.yield10.toFixed(2)}%</b>
        </div>
        <div>
          <span>Market index</span>
          <b>{Math.round(b.index).toLocaleString('en-US')}</b>
        </div>
        <div>
          <span>Consumer confidence</span>
          <b>{Math.round(b.confidence)}</b>
        </div>
        <div>
          <span>Treasury balance</span>
          <b className={g.stats.treasury < 0 ? 'red' : ''}>{money(g.stats.treasury)}</b>
        </div>
        </div>
      </section>
      <Programmes g={g} />
      <p className="room-note">
        {head
          ? trifecta(g)
            ? 'Your party holds both chambers: budget changes pass as you send them.'
            : 'The other side holds a chamber: every budget change you send comes back halved in negotiation.'
          : 'In opposition you do not write the budget, but every line of it is ammunition.'}
      </p>
      <div className="war-cols">
        <section className="sheet">
          <h3>Revenue, a year</h3>
          {lines(b.revenue, 'revenue')}
        </section>
        <section className="sheet">
          <h3>Spending, a year</h3>
          {lines(b.spending, 'spending')}
        </section>
      </div>
      <section className="sheet">
        <h3>The Federal Reserve</h3>
        <p className="meta">
          {fedChair ? `${fedChair.name} sets rates from inflation and unemployment.` : 'An independent board sets rates.'} {b.pressure > 0 ? 'It has been made to feel your displeasure.' : ''}
        </p>
        {head && (
          <div className="quick">
            <button className="dark" onClick={() => act({ type: 'pressureFed' })}>
              Lean on the Fed to cut rates
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
