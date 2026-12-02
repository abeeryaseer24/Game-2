/** One order as a button: what it does, what it costs, and why not, if not. */
import { checkAction, getAction, listActions, type GameState } from '../engine';
import { costText } from './ActionTray';
import { useDesk } from './store';

export function OrderButton({ g, id, params = {}, label, dark }: { g: GameState; id: string; params?: Record<string, unknown>; label?: string; dark?: boolean }) {
  const act = useDesk((s) => s.act);
  const def = getAction(id);
  const meta = listActions(g).find((a) => a.id === id);
  if (!def || !meta) return null;
  const why = checkAction(g, def, params);
  return (
    <button className={`secondary${dark ?? meta.dark ? ' dark' : ''}`} disabled={why !== null} title={why ?? undefined} onClick={() => act({ type: id, params })}>
      {label ?? meta.label}
      <small>{why ?? costText(meta.cost.ap, def.cost(g, params).pc)}</small>
    </button>
  );
}
