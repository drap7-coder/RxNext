import { expect, it } from "vitest";
import {
  caseKey,
  clients,
  readCase,
  economics,
  recommendations,
} from "./studio";
import { buildProjectionSnapshot } from "./claims";

it("keeps every employer, driver and assumption set separate", () => {
  const keys = clients.flatMap((plan) =>
    buildProjectionSnapshot(plan).drivers.map((d) => {
      expect(recommendations[d.id]).toHaveLength(3);
      return caseKey(plan, d.id);
    }),
  );
  expect(new Set(keys).size).toBe(12);
  expect(keys).not.toContain(
    caseKey({ ...clients[0], annualSpend: 1e6 }, "glp1"),
  );
});
it("applies program costs once and models attainment against gross savings", () => {
  const c = {
    ...readCase(clients[0], "glp1", "Clinical"),
    adoption: 50,
    reduction: 20,
    cost: 60000,
    progress: 75,
  };
  expect(economics(1000000, c)).toEqual({
    gross: 100000,
    net: 40000,
    simulated: 15000,
  });
  expect(economics(-1000000, c).net).toBe(-60000);
  expect(economics(1000000, { ...c, progress: 0 }).simulated).toBe(-60000);
});
