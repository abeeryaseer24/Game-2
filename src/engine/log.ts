import type { GameState, LogEntry } from './types';

export const HISTORY_CAP = 3000;

export function log(s: GameState, kind: string, text: string, opts: { tags?: string[]; refs?: string[] } = {}): LogEntry {
  const entry: LogEntry = { day: s.meta.day, date: s.meta.date, kind, text, tags: opts.tags ?? [], refs: opts.refs ?? [] };
  s.history.push(entry);
  if (s.history.length > HISTORY_CAP) s.history.splice(0, s.history.length - HISTORY_CAP);
  return entry;
}
