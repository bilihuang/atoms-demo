/**
 * Quota days are UTC days. The demo intentionally uses a simple calendar-day
 * window instead of a rolling window so the remaining quota is easy to explain.
 */
export function getUtcDayStart(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function isQuotaExceeded(used: number, max: number): boolean {
  return used >= max;
}
