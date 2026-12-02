/** Things you can pay for, how you can pay for them, and what is being built. */
import { useState } from 'react';
import { activeProgramme, getPack, PROGRAMMES, routeBlocked, type FundingRoute, type GameState, type ProgrammeCategory, type ProgrammeDef } from '../engine';
import { money } from './format';
import { useDesk } from './store';

const CATS: { id: ProgrammeCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'border', label: 'Border' },
  { id: 'defense', label: 'Defence' },
  { id: 'infrastructure', label: 'Infrastructure' },
  { id: 'energy', label: 'Energy' },
  { id: 'industry', label: 'Industry' },
  { id: 'relief', label: 'Relief' },
];

const ROUTES: { id: FundingRoute; label: string; cost: string }[] = [
  { id: 'congress', label: 'Ask Congress', cost: 'A vote; the money is borrowed' },
  { id: 'treasury', label: 'Pay from the balance', cost: 'No vote; up to the limit' },
  { id: 'emergency', label: 'Use emergency powers', cost: 'No vote; courts may freeze it' },
];

const FUNDING_TEXT: Record<FundingRoute, string> = { congress: 'appropriated by Congress', treasury: 'paid from the balance', emergency: 'reprogrammed under emergency powers' };

function effects(def: ProgrammeDef): string {
  const out: string[] = [];
  const d = def.defense ?? {};
  if (d.border) out.push(`border ${d.border > 0 ? '+' : ''}${d.border}`);
  if (d.readiness) out.push(`readiness ${d.readiness > 0 ? '+' : ''}${d.readiness}`);
  if (d.munitions) out.push(`munitions ${d.munitions > 0 ? '+' : ''}${d.munitions}`);
  if (def.stimulus) out.push(`growth +${def.stimulus.growth} while built`);
  if (def.lasting) out.push(`growth +${def.lasting.growth} for ${def.lasting.years} years`);
  return out.join(', ');
}

export function Programmes({ g }: { g: GameState }) {
  const act = useDesk((s) => s.act);
  const [cat, setCat] = useState<ProgrammeCategory | 'all'>('all');
  const defs = (getPack(g.meta.countryId).programmes ?? []).filter((d) => cat === 'all' || d.category === cat);
  const running = Object.values(g.programmes).filter((p) => p.status === 'building' || p.status === 'frozen');
  const head = g.meta.role === 'head';

  return (
    <>
      {running.length > 0 && (
        <section className="sheet">
          <h3>Being built</h3>
          <ul className="progs">
            {running.map((p) => {
              const def = getPack(g.meta.countryId).programmes?.find((d) => d.id === p.defId);
              return (
                <li key={p.id} className="prog">
                  <div>
                    <h4>{def?.title}</h4>
                    <p>
                      {p.status === 'frozen'
                        ? `Frozen by a federal court with ${money(p.spent)} spent.`
                        : `Month ${p.monthsDone} of ${p.months}, ${money(p.spent)} of ${money(p.cost)} spent, ${FUNDING_TEXT[p.funding]}${p.overruns ? `. ${p.overruns} ${p.overruns === 1 ? 'overrun' : 'overruns'} so far` : ''}.`}
                    </p>
                    <div className="bar-progress" aria-hidden="true">
                      <i style={{ width: `${(p.monthsDone / p.months) * 100}%` }} />
                    </div>
                  </div>
                  {head && p.status === 'building' && (
                    <div className="quick" style={{ marginTop: 8 }}>
                      <button className="dark" onClick={() => act({ type: 'cancelProgramme', params: { programmeStateId: p.id } })}>
                        Cancel it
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
        <h3>What you can pay for</h3>
        <p className="meta">
          Congress votes on an appropriation, and the money is borrowed. The Treasury balance covers anything up to {money(PROGRAMMES.treasuryLimit)} without a vote. Emergency powers move money for the border,
          defence and energy without Congress, in wartime or under an emergency, and the courts may freeze it.
        </p>
        <div className="prog-filter" role="tablist">
          {CATS.map((c) => (
            <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? 'on' : undefined} onClick={() => setCat(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        <ul className="progs">
          {defs.map((def) => {
            const live = activeProgramme(g, def.id);
            return (
              <li key={def.id} className="prog">
                <div>
                  <h4>{def.title}</h4>
                  <p>{def.summary}</p>
                </div>
                <div className="terms">
                  <span>
                    <b>{money(def.cost)}</b> over {def.months} {def.months === 1 ? 'month' : 'months'}
                  </span>
                  {def.upkeep > 0 && <span>then {money(def.upkeep)} a year</span>}
                  {effects(def) && <span>{effects(def)}</span>}
                  {def.requires === 'war' && <span>wartime only</span>}
                </div>
                {live ? (
                  <p className="state">{live.status === 'complete' ? 'Built.' : live.status === 'frozen' ? 'Frozen by the courts.' : 'Under way.'}</p>
                ) : head ? (
                  <div className="routes" role="group" aria-label={`Pay for the ${def.title}`}>
                    {ROUTES.map((r) => {
                      const why = routeBlocked(g, def, r.id);
                      return (
                        <button key={r.id} disabled={why !== null} onClick={() => act({ type: 'fundProgramme', params: { programmeId: def.id, route: r.id } })}>
                          <b>{r.label}</b>
                          <small>{why ?? r.cost}</small>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="state">Only the President can fund it.</p>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
