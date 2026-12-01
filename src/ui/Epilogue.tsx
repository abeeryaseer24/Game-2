/** The verdict of history: a broadsheet front page printed when the run ends. */
import { computeLegacy, type GameState } from '../engine';
import { ENDING_LABEL, longDate } from './format';
import { useDesk } from './store';

export function Epilogue({ g }: { g: GameState }) {
  const quit = useDesk((s) => s.quit);
  const legacy = computeLegacy(g);
  const me = g.characters[g.meta.playerId]!;
  const laws = Object.values(g.bills).filter((b) => b.stage === 'law' && b.sponsorParty === g.meta.playerPartyId).length;
  const wins = g.campaign.results.filter((r) => r.kind === 'presidential' && r.winner === g.meta.playerPartyId).length;
  return (
    <article className="epilogue">
      <header className="masthead">
        <span>{longDate(g.meta.date)}</span>
        <h1>The Verdict of History</h1>
        <span>{ENDING_LABEL[g.meta.ended?.reason ?? ''] ?? 'The record'}</span>
      </header>
      <div className="front">
        <div className="lead">
          <h2>{legacy.headline}</h2>
          {legacy.verdict.map((p, i) => (
            <p key={i} className={i === 0 ? 'dropcap' : undefined}>
              {p}
            </p>
          ))}
          <p>
            {me.name} leaves {laws === 0 ? 'no laws of their own' : `${laws} ${laws === 1 ? 'law' : 'laws'} of their own`}
            {wins ? `, ${wins} presidential ${wins === 1 ? 'victory' : 'victories'}` : ''}, and a file the archivists will be reading for decades.
          </p>
        </div>
        <aside className="grade">
          <span className="stamp big">{legacy.grade}</span>
          <p>Score {legacy.score}</p>
          <table className="ledger">
            <tbody>
              {legacy.parts.map((p) => (
                <tr key={p.label}>
                  <td>{p.label}</td>
                  <td className="n">{p.points > 0 ? `+${p.points}` : p.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="primary" onClick={quit}>
            Start another run
          </button>
        </aside>
      </div>
    </article>
  );
}
