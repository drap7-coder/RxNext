import { expect, it } from "vitest";
import {
  buildProjectionSnapshot,
  defaultProjectionInputs,
  getPbmClaimsData,
} from "./index";
import { reconcile } from "./ledger";
import { summarize } from "../opportunities";

for (const trendPercent of [-20, -10, 0, 13.7, 50]) {
  it("reconciles signed events and exposure at " + trendPercent + "%", () => {
    const scenario = {
      ...defaultProjectionInputs,
      annualSpend: 12000000,
      trendPercent,
    };
    const { ledger, drivers, opportunities } =
      buildProjectionSnapshot(scenario);
    const total = reconcile(ledger);
    expect(total.baseline).toBe(1000000);
    expect(total.delta).toBe(10000 * trendPercent);
    expect(total.paid).toBe(1000000 + total.delta);
    for (const d of drivers) {
      expect(reconcile(ledger.filter((row) => row.driver === d.id)).delta).toBe(
        d.dollars,
      );
      expect(opportunities.find((o) => o.id === d.id)?.value).toBe(
        Math.max(0, d.dollars),
      );
    }
    expect(summarize(opportunities).annualExposure).toBeCloseTo(
      Math.max(0, total.delta * 0.918 * 12),
      2,
    );
    expect(ledger).toEqual(buildProjectionSnapshot(scenario).ledger);
  });
}
it("balances reversals and rejects malformed events", () => {
  const { ledger } = buildProjectionSnapshot(defaultProjectionInputs);
  expect(reconcile(ledger.slice(0, 3)).paid).toBe(0);
  expect(() => reconcile([...ledger, ledger[0]])).toThrow();
  expect(() => reconcile([{ ...ledger[2], paid: 1, delta: 1 }])).toThrow();
});
it("blocks conflicting and unknown claims modes", () => {
  expect(() =>
    getPbmClaimsData({ NEXT_PUBLIC_CLAIMS_DATA: "demo", CLAIMS_DATA: "work" }),
  ).toThrow();
  expect(() => getPbmClaimsData({ CLAIMS_DATA: "prod" })).toThrow();
});
