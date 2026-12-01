/** Template text: {role.name}, {role.title}, {role.post}, {player.name}, {date}. */
import type { GameState } from './types';

export const PLACEHOLDER = /\{([a-zA-Z][\w]*)(?:\.(name|title|post|summary))?\}/g;

export function renderTemplate(text: string, s: GameState, cast: Record<string, string>): string {
  return text.replace(PLACEHOLDER, (_m, role: string, field: string | undefined) => {
    if (role === 'date' && !field) return s.meta.date;
    const id = role === 'player' ? s.meta.playerId : cast[role];
    if (!id) return '[?]';
    const c = s.characters[id];
    if (c) {
      if (!field || field === 'name') return c.name;
      if (field === 'title') return c.title;
      if (field === 'post') return c.post ?? c.title;
      return '[?]';
    }
    const f = s.facts[id];
    if (f && (field === 'summary' || !field)) return f.summary;
    const cr = s.crises?.[id];
    if (cr) return cr.title;
    const o = s.outlets[id];
    if (o) return o.name;
    return '[?]';
  });
}
