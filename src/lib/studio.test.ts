import { expect, it } from "vitest";
import {
  caseKey,
  clients,
  readCase,
  economics,
  historicalReviews,
  decision,
  recommendations,
} from "./studio";
import { clientSnapshot, historical } from "./employer";

it("keeps every employer, driver and assumption set separate", () => {
  const keys = clients.flatMap((plan) =>
    clientSnapshot(plan).drivers.map((d) => {
      expect((historical(plan) ? historicalReviews : recommendations)[d.id]).toHaveLength(3);
      return caseKey(plan, d.id);
    }),
  );
  expect(keys).toHaveLength(18);
  expect(new Set(keys).size).toBe(keys.length);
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

it("finds the minimum whole-percent break-even rates under partial delivery", () => {
  const base = {cost: 85000, adoption:35, reduction:18, progress:75};
  const annual = 1039257.60;
  expect(decision(annual,base)).toMatchObject({
    adoption:61, attainment:null, limit:49104.92, gap:35895.08, title:"Renegotiate before committing",
  });
  const limit = decision(annual,base).limit;
  expect(economics(annual,{...base,cost:limit}).simulated).toBe(0);
  expect(economics(annual,{...base,cost:limit+0.01}).simulated).toBe(-0.01);
  expect(economics(annual,{...base, adoption:60}).simulated).toBeLessThan(0);
  expect(economics(annual,{...base, adoption:61}).simulated).toBeGreaterThan(0);
  expect(decision(annual,{...base,adoption:50})).toMatchObject({
    title:"Hold funding until the case improves", attainment:91,
  });
  expect(decision(annual,{...base,adoption:50,progress:100}).title).toBe("Validate a limited pilot");
  expect(decision(annual,{...base,progress:0}).adoption).toBeNull();
  expect(decision(annual,{...base,cost:0}).adoption).toBe(0);
  expect(decision(0,base,true).title).toBe("Reconcile outstanding credits");
  expect(decision(0,base).title).toBe("Monitor plan cost");
});
