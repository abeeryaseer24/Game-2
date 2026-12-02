/** Calendar arithmetic for skips: to next Monday, to the first of next month. */

/** Days until the next Monday (1–7) from an ISO date. */
export function daysToMonday(iso: string): number {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return ((8 - dow) % 7) || 7;
}

/** Days until the first of next month (1–31). */
export function daysToNextMonth(iso: string): number {
  const d = new Date(`${iso}T00:00:00Z`);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  return Math.round((next - d.getTime()) / 86400000);
}
