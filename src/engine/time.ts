/** Calendar helpers on ISO dates (UTC). The engine's clock is a day index. */
const MS_PER_DAY = 86_400_000;

function parse(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
}

function format(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function dayToIso(startIso: string, day: number): string {
  return format(parse(startIso) + day * MS_PER_DAY);
}

export function daysBetween(aIso: string, bIso: string): number {
  return Math.round((parse(bIso) - parse(aIso)) / MS_PER_DAY);
}

export function isMonday(iso: string): boolean {
  return new Date(parse(iso)).getUTCDay() === 1;
}

export function isFirstOfMonth(iso: string): boolean {
  return iso.endsWith('-01');
}
