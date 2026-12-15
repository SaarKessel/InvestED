import type { CompanyFacts, FactRow, MetricFacts } from "./companyFacts.js";

/** SEC's fy/fp describe the submitting filing, not each historical row in it.
 * Use the fact's actual end date, and the supported company's fiscal calendar.
 * A week-based close can land a few days on either side of month end.
 * Reject windows we cannot label rather than treating a later comparative filing as the requested period.
 */
export function fiscalLabel(end: string, fyEndMonth: number, span: "fy" | "q"): { fy: number; fp: string } | null {
  const dt = new Date(end);
  if (!Number.isFinite(dt.getTime()) || !Number.isInteger(fyEndMonth) || fyEndMonth < 1 || fyEndMonth > 12) return null;
  const calendarMonth = dt.getUTCMonth();
  const year = dt.getUTCFullYear();
  for (const candidateMonth of [calendarMonth, calendarMonth - 1]) {
    const monthEnd = new Date(Date.UTC(year, candidateMonth + 1, 0));
    if (Math.abs(monthEnd.getTime() - dt.getTime()) > 8 * 86_400_000) continue;
    const month = monthEnd.getUTCMonth() + 1;
    const offset = (month - fyEndMonth + 12) % 12;
    if (offset % 3 !== 0 || (span === "fy" && offset !== 0)) continue;
    const fy = monthEnd.getUTCFullYear() + (month > fyEndMonth ? 1 : 0);
    return { fy, fp: span === "fy" ? "FY" : `Q${offset / 3 || 4}` };
  }
  return null;
}

export function periodRows(facts: MetricFacts | undefined, span: "fy" | "q", month: number): FactRow[] {
  if (!facts) return [];
  return facts.rows.flatMap((r) => {
    if (r.span !== span) return [];
    const label = fiscalLabel(r.end, month, span);
    if (!label || !r.accn || !r.filed) return [];
    const acceptedForm = span === "fy" || label.fp === "Q4" ? /^10-K(?:\/A)?$/ : /^10-Q(?:\/A)?$/;
    return acceptedForm.test(r.form) ? [{ ...r, ...label }] : [];
  });
}

/** For latest quarter, the newest annual filing is evidence of the Q4 close,
 * not evidence of any standalone quarter value. It can block a silent fallback to Q3.
 */
export function latestReportedQuarter(facts: CompanyFacts): FactRow | null {
  const rows = Object.values(facts.metrics).flatMap((m) => [
    ...periodRows(m, "q", facts.fiscalYearEndMonth),
    ...periodRows(m, "fy", facts.fiscalYearEndMonth).map((r) => ({...r, fp: "Q4"})),
  ]);
  return rows.reduce<FactRow | null>((a, b) => !a || b.end > a.end ? b : a, null);
}
