/** Reject normalized-but-invalid dates (for example 2026-02-30) and future observations. */
export function isObservedIsoDay(value: unknown, now: Date): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value && value <= now.toISOString().slice(0, 10);
}
