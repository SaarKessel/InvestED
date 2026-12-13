import { afterEach, expect, it, vi } from 'vitest';
import { fetchInsuranceReports } from './insuranceClient';
import { INSURANCE_DATASET } from './insuranceData';
const good = { status: 'live', source: INSURANCE_DATASET, reportPeriod: 202610, fetchedAt: '2026-12-13T18:30:00Z', records: [{ reportPeriod: 202610, fundId: 3, name: 'Test track', classification: '', monthlyYield: -0.2, yearToDateYield: null, averageAnnualManagementFee: 0.4 }] };
afterEach(() => vi.unstubAllGlobals());
it('keeps validated official figures and passes cancellation', async () => {
  const fetch = vi.fn(async () => Response.json(good)); vi.stubGlobal('fetch', fetch);
  const signal = new AbortController().signal;
  expect(await fetchInsuranceReports(signal)).toEqual(good);
  expect(fetch).toHaveBeenCalledWith('/api/insurance-reports', { signal });
});
it.each([{ ...good, reportPeriod: 202613 }, { ...good, reportPeriod: 202609 }, { ...good, fetchedAt: 'unknown' }, { ...good, records: [] }, { ...good, records: [{ ...good.records[0], monthlyYield: '1' }] }])('rejects inconsistent or malformed financial reports', async body => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(body)));
  await expect(fetchInsuranceReports()).rejects.toThrow('Invalid insurance report data');
});
