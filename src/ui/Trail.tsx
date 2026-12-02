/** The general election in the Campaign room: the debate stage, the ticket, and the campaign manager. */
import { APPROACH, MANAGER, mateProfile, mateShortlist, opinion, type DebateApproach, type GameState, type ManagerStyle } from '../engine';
import { useDesk } from './store';

const ISSUE_LABEL: Record<string, string> = {
  prices: 'Prices',
  economy: 'The economy',
  immigration: 'Immigration',
  healthcare: 'Healthcare',
  crime: 'Crime',
  abortion: 'Abortion',
  democracy: 'Democracy',
  climate: 'Climate',
  foreign: 'Foreign policy',
};

export function DebateStage({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const d = g.campaign.debate;
  if (!d) return null;
  const them = g.characters[d.speakers[1]];
  const round = d.rounds[d.round];
  return (
    <section className="sheet debate" aria-label={d.label}>
      <h3>{d.label}</h3>
      <p className="meta">
        Against {them?.name ?? 'your opponent'}. Question {d.round + 1} of {d.rounds.length}. Time stops until you have answered all three.
      </p>
      {d.rounds.slice(0, d.round).map((x, i) => (
        <div key={i} className="exchange done">
          <p className="topic">{ISSUE_LABEL[x.issue] ?? x.issue}</p>
          <p className="q">{x.question}</p>
          <p className={x.mine >= x.theirs ? 'a won' : 'a lost'}>{x.text}</p>
        </div>
      ))}
      {round && (
        <div className="exchange">
          <p className="topic">{ISSUE_LABEL[round.issue] ?? round.issue}</p>
          <p className="q">{round.question}</p>
          <div className="answers">
            {(Object.keys(APPROACH) as DebateApproach[]).map((a) => (
              <button key={a} onClick={() => act({ type: 'answerDebate', params: { approach: a } })}>
                <b>{APPROACH[a].label}</b>
                <small>{APPROACH[a].text}</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function Ticket({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const select = useDesk((s) => s.select);
  const me = g.meta.playerPartyId;
  const c = g.campaign;
  const presidential = c.nextElection.kind === 'presidential' && c.nextElection.date.startsWith(g.meta.date.slice(0, 4));
  if (!presidential || c.nominees[me] !== g.meta.playerId) return null;
  const locked = Boolean(g.flags['trail:conventionHeld']);
  const mate = c.runningMates[me] ? g.characters[c.runningMates[me]!] : undefined;
  const list = mateShortlist(g, me);
  const blocs = Object.fromEntries((g.electorate ? Object.keys(g.electorate.mood) : []).map((k) => [k, k]));
  const blocName = (id: string) => ({ suburbanWomen: 'suburban women', young: 'young voters', latino: 'Latino voters', black: 'Black voters', rural: 'rural voters', evangelical: 'evangelicals', union: 'union households', seniors: 'seniors' })[id] ?? blocs[id] ?? id;
  const opp = Object.keys(c.nominees).find((p) => p !== me);
  const theirMate = opp && c.runningMates[opp] ? g.characters[c.runningMates[opp]!] : undefined;
  return (
    <section className="sheet">
      <h3>The ticket</h3>
      <p className="meta">
        {mate ? `${mate.name} is on the ticket with you.` : 'You have no running mate yet.'} {locked ? 'The ticket was locked at the convention.' : 'You can change your mind until the convention.'}
        {theirMate ? ` The other ticket runs ${theirMate.name}.` : ''}
      </p>
      {!locked && (
        <ul className="progs">
          {list.map((p) => {
            const m = mateProfile(g, p.id);
            const appeal = Object.entries(m.blocs ?? {})
              .map(([b, v]) => `${v > 0 ? 'liked by' : 'disliked by'} ${blocName(b)}`)
              .join(', ');
            const vetting = p.traits.integrity < 0.4 ? 'Vetting turned up questions.' : 'Vetting came back clean.';
            return (
              <li key={p.id} className="prog mate">
                <div>
                  <h4>
                    <button className="inline" onClick={() => select(p.id)}>
                      {p.name}
                    </button>
                    {mate?.id === p.id && <span className="state">, on the ticket</span>}
                  </h4>
                  <p>
                    {p.post ?? p.title}. {m.state ? `Home state ${m.state}. ` : ''}{appeal ? `${appeal[0]!.toUpperCase()}${appeal.slice(1)}.` : ''} Competence {Math.round(p.traits.competence * 100)}, thinks of you{' '}
                    {opinion(g, p.id, g.meta.playerId) >= 0 ? 'warmly' : 'coolly'}. {vetting}
                  </p>
                </div>
                {mate?.id !== p.id && (
                  <div className="quick" style={{ marginTop: 6 }}>
                    <button onClick={() => act({ type: 'pickRunningMate', params: { targetId: p.id } })}>Put {p.name.split(' ')[0]} on the ticket</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function Manager({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const me = g.meta.playerPartyId;
  const current = g.campaign.managers?.[me];
  return (
    <section className="sheet">
      <h3>Campaign manager</h3>
      <p className="meta">{current ? `${MANAGER[current].label} runs your campaign.` : 'Nobody runs your campaign yet. Pick the kind of operation you want; you can change it every two months.'}</p>
      <div className="routes">
        {(Object.keys(MANAGER) as ManagerStyle[]).map((m) => (
          <button key={m} disabled={current === m} onClick={() => act({ type: 'hireManager', params: { style: m } })}>
            <b>{MANAGER[m].label}</b>
            <small>{current === m ? 'In charge now' : MANAGER[m].text}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
