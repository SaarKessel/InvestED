import { describe, expect, it } from "vitest";
import { DEFAULT_FIELDS, evaluateProjection } from "./projectionWorkbench";
describe("projection workbench", () => {
  it("uses deposits, inflation and nominal goal consistently", () => {
    const result = evaluateProjection({ initial: "1000", monthly: "100", years: "1", rate: "0", inflation: "10", target: "3400" }, "USD")!;
    expect(result.variants.map((v) => v.rate)).toEqual([-2, 0, 2]);
    expect(result.variants[1].projection).toMatchObject({ finalBalance: 2200, realValueAfterInflation: 2000, currency: "USD" });
    expect(result.goal).toMatchObject({ requiredMonthlyContribution: 200, gap: 1200 });
  });
  it.each([{ years: "60.5" }, { years: "2e8" }, { rate: "31" }, { target: "NaN" }, { monthly: "-1" }, { initial: "" }])("rejects %o without returning prior figures", (change) => expect(evaluateProjection({ ...DEFAULT_FIELDS, ...change }, "ILS")).toBeNull());
});
