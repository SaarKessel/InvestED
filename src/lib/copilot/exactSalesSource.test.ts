import { describe, expect, it, vi } from 'vitest';
import { sourceGate } from './exactSalesSource';
import pins from './exactSalesPinnedFacts.json';

describe('explicit reported annual net sales', () => {
  it.each([
    ["What were Walmart's net sales in fiscal year 2026?", "WMT", 706_413_000_000, "0000104169-26-000055"],
    ["מהו מחזור המכירות של אפל בשנת הכספים 2026?", "AAPL", 478_834_000_000, "0000320193-26-000026"],
    ["Apple FY2026 net sales?", "AAPL", 478_834_000_000, "0000320193-26-000026"],
    ["How much did Walmart report in net sales for fiscal year 2026?", "WMT", 706_413_000_000, "0000104169-26-000055"],
    ["מחזור המכירות של אפל לשנת הכספים 2026?", "AAPL", 478_834_000_000, "0000320193-26-000026"],
    ["מה היו המכירות נטו של וולמארט בשנת הכספים 2026?", "WMT", 706_413_000_000, "0000104169-26-000055"],
  ] as const)('reports %s from the exact line', async (input,ticker,value,accession) => {
    const provider=vi.fn(async (t:keyof typeof pins)=>pins[t]);
    expect(await sourceGate(input,provider)).toMatchObject({kind:'exact',ticker,value,basis:'net-sales',unit:'USD',accession,period:{fy:2026}});
    expect(provider).toHaveBeenCalledExactlyOnceWith(ticker);
  });
  it.each([
    ['withhold',"What were JPMorgan's net sales in fiscal year 2025?"],
    ['withhold',"What were Walmart's international net sales in fiscal year 2026?"],
    ['withhold',"What were Apple's net sales in fiscal year 2027?"],
    ['withhold',"What were Apple's net sales in calendar year 2026?"],
    ['concept',"What are annual net sales?"],
    ["concept","How do net sales differ from gross sales?"],
    ["concept","הסבירו את המונח מחזור המכירות בעזרת דוגמה דמיונית."],
    ["withhold","What were JPMorgan’s net‑sales in fiscal year 2025?"],
    ["withhold","Explain net sales for Tesla."],
    ["withhold","הסבירו את מחזור המכירות של אנבידיה בשקלים."],
    ['pass',"How much total net revenue did JPMorgan report for FY 2025?"],
    ["concept", "Can you explain what net sales are?"],
    ["concept", "אפשר להסביר מה זה מחזור המכירות?"],
    ["concept", "מה הן מכירות נטו?"],
    ["withhold", "מה היו המכירות נטו של וולמארט בשנת הכספים 2027?"],
    ["withhold", "מה היו המכירות נטו של וולמארט בשנת הכספים 2026 בשקלים?"],
    ["withhold", "What were Walmart's net sales in fiscal year 2026 in euros?"],
    ["withhold", "What were Apple's net sales in fiscal years 2025 and 2026?"],
    ["pass", "מה היה הרווח הנקי של אפל בשנת הכספים 2026?"],
    ["pass", "What was Apple's net income in fiscal year 2026?"],
    ['pass',"2 + 2"],
  ])('%s without loading data for %s', async (kind,input) => {
    const provider=vi.fn(async (t:keyof typeof pins)=>pins[t]);
    expect(await sourceGate(input,provider)).toMatchObject({kind});
    expect(provider).not.toHaveBeenCalled();
  });
  it('refuses replaced line even if a real total is in the same filing', async () => {
    const wmt=structuredClone(pins.WMT), rows=wmt.facts['us-gaap'].RevenueFromContractWithCustomerExcludingAssessedTax.units.USD;
    rows[0].val=713_163_000_000;
    expect(await sourceGate("What were Walmart's net sales in fiscal year 2026?",async()=>wmt)).toEqual({kind:'withhold',reason:'sales-basis-unverified'});
  });
});
