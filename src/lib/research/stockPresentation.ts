import type { CandleDatum } from '@/types';
import { isObservedIsoDay } from '@/lib/copilot/observationDate';
import type { PersonaFacts } from './personaLens';

export function validCloses(history: CandleDatum[], now = new Date()) {
  const dates = new Map<string, CandleDatum | null>();
  for (const row of history) {
    if (!isObservedIsoDay(row.date, now) || !Number.isFinite(row.close) || row.close <= 0) continue;
    const previous = dates.get(row.date);
    if (previous === null) continue;
    dates.set(row.date, previous && previous.close !== row.close ? null : row);
  }
  return [...dates.values()].filter((row): row is CandleDatum => row !== null).sort((a, b) => a.date.localeCompare(b.date));
}

export function summarizeCloses(points: CandleDatum[]) {
  if (points.length < 2) return null;
  const first = points[0], last = points[points.length - 1];
  const raw = (last.close / first.close - 1) * 100;
  const percent = Number(raw.toFixed(2)) || 0;
  return { first, last, percent, direction: percent > 0 ? 'up' as const : percent < 0 ? 'down' as const : 'flat' as const,
    low: Math.min(...points.map(p => p.close)), high: Math.max(...points.map(p => p.close)) };
}

const FISCAL_FIELDS = ['revenue','netIncome','epsDiluted','equity','liabilities','longTermDebt'] as const;
export function latestFiscalFigures(facts: Partial<PersonaFacts>, now = new Date()) {
  return FISCAL_FIELDS.flatMap(key => {
    const rows = facts[key];
    if (!Array.isArray(rows)) return [];
    const ordered = rows.filter(row => row && typeof row.val === 'number' && Number.isFinite(row.val) && isObservedIsoDay(row.end, now)).sort((a, b) => b.end.localeCompare(a.end));
    const row = ordered[0];
    if (!row || ordered.some(other => other.end === row.end && other.val !== row.val)) return [];
    return [{ key, end: row.end, value: row.val }];
  });
}
