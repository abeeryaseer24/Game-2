export function newId(s: { meta: { nextId: number } }, prefix: string): string {
  const n = s.meta.nextId;
  s.meta.nextId = n + 1;
  return `${prefix}-${n}`;
}
