/** The press room: this morning's front pages, each spun its own way, and your tools for the news cycle. */
import { useState } from 'react';
import { twoParties, type GameState, type LogEntry } from '../engine';
import { shortDate } from './format';
import { useDesk } from './store';

const NEWS_KINDS = new Set(['scandal', 'crisis', 'congress', 'election', 'world', 'regime', 'resignation', 'campaign', 'business']);

function kicker(kind: string, friendly: number): string {
  const good: Record<string, string> = {
    scandal: 'Critics pile on, but the facts are thin',
    crisis: 'A steady hand in a hard week',
    congress: 'Washington gets something done',
    election: 'The voters have spoken',
    world: 'Strength abroad',
    regime: 'Order restored',
    campaign: 'Momentum',
    business: 'Markets take note',
  };
  const bad: Record<string, string> = {
    scandal: 'The questions will not go away',
    crisis: 'Where was the government?',
    congress: 'Gridlock and backroom deals',
    election: 'A reckoning',
    world: 'Reckless on the world stage',
    regime: 'A dark day for the republic',
    campaign: 'Trouble on the trail',
    business: 'Cronies and billionaires',
  };
  if (friendly > 0.2) return good[kind] ?? 'Good news, at last';
  if (friendly < -0.2) return bad[kind] ?? 'Another bad day';
  return '';
}

export function PressRoom({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const [factId, setFactId] = useState('');
  const right = twoParties(g)[0] === g.meta.playerPartyId ? 1 : -1;
  const news = g.history.filter((e) => NEWS_KINDS.has(e.kind)).slice(-20).reverse();
  const outlets = Object.values(g.outlets).sort((a, b) => b.reach - a.reach);
  const leakable = Object.values(g.facts).filter((f) => !f.public && f.knownBy.includes(g.meta.playerId) && f.subjectId !== g.meta.playerId);

  return (
    <div className="room-press">
      <div className="papers">
        {outlets.map((o, i) => {
          if (o.banned) {
            return (
              <article key={o.id} className="paper banned">
                <h3>{o.name}</h3>
                <p className="stamp small">CLOSED BY ORDER</p>
              </article>
            );
          }
          const friendly = o.lean * right + o.relation;
          const lead: LogEntry | undefined = news[i % Math.max(1, news.length)];
          return (
            <article key={o.id} className="paper">
              <h3>{o.name}</h3>
              <p className="dateline">{shortDate(g.meta.date)}, read by {Math.round(o.reach * 100)}%</p>
              {lead ? (
                <>
                  {kicker(lead.kind, friendly) && <p className="kicker">{kicker(lead.kind, friendly)}</p>}
                  <h4>{lead.text}</h4>
                </>
              ) : (
                <h4>A quiet day in Washington.</h4>
              )}
              <p className="lean">{friendly > 0.2 ? 'Friendly to you' : friendly < -0.2 ? 'Hostile to you' : 'Even-handed, mostly'}</p>
            </article>
          );
        })}
      </div>
      <section className="sheet">
        <h3>Work the news</h3>
        <div className="quick">
          <button onClick={() => act({ type: 'speech' })}>Give a speech (2 time)</button>
        </div>
        <div className="leak">
          <select value={factId} onChange={(e) => setFactId(e.target.value)} aria-label="Something to leak">
            <option value="">{leakable.length ? 'Choose something to leak…' : 'You have nothing worth leaking yet'}</option>
            {leakable.map((f) => (
              <option key={f.id} value={f.id}>
                {f.summary} (about {g.characters[f.subjectId]?.name ?? 'someone'})
              </option>
            ))}
          </select>
          <button className="dark-btn" disabled={!factId} onClick={() => act({ type: 'leakFact', params: { factId } }) && setFactId('')}>
            Leak it
          </button>
        </div>
        <p className="meta">Leaks leave a trail: the reporter you use will know where it came from.</p>
      </section>
    </div>
  );
}
