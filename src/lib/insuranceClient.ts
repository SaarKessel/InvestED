import { INSURANCE_DATASET, type InsuranceRecord } from './insuranceData';
export interface InsuranceResult { status: 'live' | 'cached' | 'unavailable'; reportPeriod: number | null; fetchedAt: string | null; records: InsuranceRecord[]; source: string }
export async function fetchInsuranceReports(signal?: AbortSignal): Promise<InsuranceResult> {
  const response = await fetch('/api/insurance-reports', { signal });
  if (!response.ok) throw new Error(`Insurance reports returned HTTP ${response.status}`);
  const payload = await response.json() as InsuranceResult | null;
  if (!payload || !['live', 'cached', 'unavailable'].includes(payload.status) || !Array.isArray(payload.records) || payload.source !== INSURANCE_DATASET) throw new Error('Invalid insurance report response');
  if (payload.status === 'unavailable') return { status: 'unavailable', reportPeriod: null, fetchedAt: null, records: [], source: INSURANCE_DATASET };
  const period = payload.reportPeriod;
  const validPercent = (value: unknown) => value === null || (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 10_000);
  if (period === null || !Number.isInteger(period) || period < 199901 || period > 210012 || period % 100 < 1 || period % 100 > 12 || !payload.fetchedAt || !Number.isFinite(Date.parse(payload.fetchedAt))
    || payload.records.length < 1 || payload.records.length > 24 || !payload.records.every(row => row && row.reportPeriod === period && Number.isSafeInteger(row.fundId) && row.fundId > 0 && typeof row.name === 'string' && row.name.trim() && typeof row.classification === 'string'
      && validPercent(row.monthlyYield) && validPercent(row.yearToDateYield) && validPercent(row.averageAnnualManagementFee))) throw new Error('Invalid insurance report data');
  return payload;
}
