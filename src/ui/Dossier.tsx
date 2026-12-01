/** The open personnel file for whoever is selected, with person-targeted actions. */
import { baseline, decayedWeight, opinion, type Character, type GameState } from '../engine';
import { GOAL_LABEL, MEMORY_LABEL, signed } from './format';
import { Portrait } from './Portrait';
import { useDesk } from './store';

const POSITIVE = new Set(['complimented', 'favour', 'promoted', 'promiseKept']);

function statusStamp(g: GameState, c: Character): string | null {
  if (c.status !== 'active') return c.status.toUpperCase();
  if (c.id === g.meta.playerId) return null;
  if (c.goal.kind === 'becomeLeader') return 'PLOTTING';
  const o = opinion(g, c.id, g.meta.playerId);
  if (o > 0.45) return 'LOYAL';
  if (o < -0.3) return 'HOSTILE';
  return null;
}

const QUICK: { id: string; label: string; params?: Record<string, unknown>; when?: (c: Character, g: GameState) => boolean }[] = [
  { id: 'praise', label: 'Praise' },
  { id: 'rebuke', label: 'Rebuke privately', params: { publicly: false } },
  { id: 'rebuke', label: 'Rebuke in public', params: { publicly: true } },
  { id: 'courtTycoon', label: 'Court', when: (c) => c.kind === 'tycoon' },
  { id: 'sack', label: 'Sack', when: (c, g) => c.kind === 'minister' && c.post !== null && c.partyId === g.meta.playerPartyId },
  { id: 'surveil', label: 'Surveil' },
  { id: 'orderArrest', label: 'Arrest' },
];

export function Dossier({ g }: { g: GameState }) {
  const selectedId = useDesk((s) => s.selectedId) ?? g.meta.playerId;
  const reveal = useDesk((s) => s.reveal);
  const act = useDesk((s) => s.act);
  const select = useDesk((s) => s.select);
  const c = g.characters[selectedId] ?? g.characters[g.meta.playerId]!;
  const me = g.meta.playerId;
  const isMe = c.id === me;
  const party = c.partyId ? g.parties[c.partyId] : undefined;
  const faction = c.factionId ? g.factions[c.factionId] : undefined;
  const stamp = statusStamp(g, c);
  const memories = c.memory.filter((m) => m.about === me).sort((a, b) => b.day - a.day);
  const facts = Object.values(g.facts).filter((f) => f.subjectId === c.id);
  const plot = typeof g.flags[`plot:${c.id}`] === 'number' ? (g.flags[`plot:${c.id}`] as number) : 0;
  const t = c.traits;

  return (
    <section className="dossier" aria-label="Selected file">
      <span className="folder-tab">Personnel file · {c.id}</span>
      <div className="folder">
        <div className="clip" aria-hidden="true" />
        <article className="sheet">
          {stamp && <span className="stamp">{stamp}</span>}
          <div className="who">
            <Portrait c={c} colour={party?.colour} />
            <div>
              <h1>{c.name}</h1>
              <p className="post">
                {c.post ?? c.title}
                {faction ? ` · ${faction.name}` : party ? ` · ${party.shortName}` : ''}
              </p>
              {c.nickname && <p className="nick">The papers call {isMe ? 'you' : c.name.split(' ')[0]} “{c.nickname}”.</p>}
              {c.bio && <p className="bio">{c.bio}</p>}
            </div>
          </div>

          <div className="fields">
            {(['ambition', 'loyalty', 'integrity', 'competence', 'temper', 'vanity'] as const).map((k) => (
              <div key={k} className="field">
                <span>{k[0]!.toUpperCase() + k.slice(1)}</span>
                <b>{t[k].toFixed(2)}</b>
              </div>
            ))}
            <div className="field">
              <span>Ideology</span>
              <b>{signed(c.ideology)}</b>
            </div>
            <div className="field">
              <span>Goal</span>
              <b>{isMe ? 'Survive' : GOAL_LABEL[c.goal.kind]}</b>
            </div>
          </div>

          {!isMe && (
            <>
              <h3>Opinion of you</h3>
              <p className="opinion">
                <b>{signed(opinion(g, c.id, me))}</b> Baseline {signed(g.characters[me] ? baseline(c, g.characters[me]!) : 0)}, plus what they remember below.
                {plot > 0 ? ` Plot count ${plot % 10} of 10.` : ''}
              </p>

              <h3>What they remember</h3>
              {memories.length === 0 ? (
                <p className="empty-ink">Nothing yet. You have not mattered to them, for good or ill.</p>
              ) : (
                <table className="ledger">
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Memory</th>
                      <th className="n">Weighs now</th>
                      <th>Fades by half in</th>
                    </tr>
                  </thead>
                  <tbody>
                    {memories.map((m, i) => (
                      <tr key={i}>
                        <td>{m.day}</td>
                        <td>
                          <span className={`chit ${POSITIVE.has(m.kind) ? 'pos' : 'neg'}`}>{MEMORY_LABEL[m.kind]}</span>
                        </td>
                        <td className="n">{signed(decayedWeight(m, g.meta.day))}</td>
                        <td>{m.halfLife.toLocaleString('en-US')} days</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}

          <h3>{isMe ? 'What could hurt you' : 'What is known about them'}</h3>
          {facts.length === 0 && <p className="empty-ink">The file is clean, as far as anyone knows.</p>}
          <div className="secrets">
            {facts.map((f) => {
              const known = f.knownBy.includes(me) || f.public || isMe;
              const holders = f.knownBy
                .map((id) => g.characters[id])
                .filter(Boolean)
                .map((h) => h!);
              return (
                <p key={f.id}>
                  {f.public ? 'Public' : 'Secret'} ·{' '}
                  {known || reveal ? f.summary : <span className="redact">{f.summary}</span>} · severity {f.severity.toFixed(1)} · evidence {f.evidence.toFixed(2)}
                  {(isMe || reveal) && holders.length > 0 && (
                    <>
                      {' '}
                      · known to{' '}
                      {holders.map((h, i) => (
                        <span key={h.id}>
                          {i > 0 ? ', ' : ''}
                          <button className="inline" onClick={() => select(h.id)}>
                            {h.name}
                          </button>
                        </span>
                      ))}
                    </>
                  )}
                </p>
              );
            })}
          </div>

          {!isMe && c.status === 'active' && (
            <div className="quick" role="group" aria-label={`Act on ${c.name}`}>
              {QUICK.filter((q) => !q.when || q.when(c, g)).map((q) => (
                <button key={q.label} className={q.id === 'surveil' || q.id === 'orderArrest' ? 'dark' : undefined} onClick={() => act({ type: q.id, params: { targetId: c.id, ...q.params } })}>
                  {q.label}
                </button>
              ))}
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
