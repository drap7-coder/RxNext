import { expect, it } from "vitest";
import {
  current,
  prior,
  months,
  employer,
  historical,
  priorLargeSummit,
  restoreEmployer,
  clientSnapshot,
  annualDelta,
  trendImpact,
  names,
  type Group,
} from "./employer";
import { sanitizeProjectionInputs } from "./claims";

it("uses the identical experience after saving and reopening Summit", () => {
  expect(
    historical(sanitizeProjectionInputs(JSON.parse(JSON.stringify(employer)))),
  ).toBe(true);
  expect(historical({ ...employer, lives: 25000 })).toBe(false);
  expect(restoreEmployer(sanitizeProjectionInputs(priorLargeSummit))).toEqual(employer);
  expect(historical({...priorLargeSummit,annualSpend:1e6})).toBe(false);
  expect(months).toHaveLength(24);
  expect(months.every((m) => m.lives === 23000)).toBe(true);
});
it("reconciles the year-over-year bridge including negative offsets", () => {
  const s = clientSnapshot(employer);
  expect(s.count).toBe(current.events + prior.events);
  const sum = s.drivers.reduce((n, d) => n + d.dollars, s.balance);
  expect(Math.round(sum * 1200)).toBe(current.net - prior.net);
  expect(annualDelta("biosimilar")).toBeLessThan(0);
  expect(s.opportunities.find((o) => o.id === "biosimilar")?.annual).toBe(0);
  expect(s.drivers).toHaveLength(5);
  expect(s.balance).toBe(0);
  expect(s.opportunities.find(o => o.id === "other")?.annual).toBe(609752.90);
  expect(annualDelta("rebate")).toBe((current.earned-current.received)/100);
  expect(s.opportunities.find(o => o.id === "rebate")).toMatchObject({annual:0,stage:"Reconcile"});
  const exposure = s.opportunities.reduce((sum,o)=>sum+o.annual,0);
  expect(Math.round(100 * (exposure + annualDelta("rebate") + annualDelta("biosimilar")))).toBe(current.net - prior.net);
});
it("ties cost, enrollment and channel totals to each calendar year", () => {
  for (const [index, y] of [prior, current].entries()) {
    const yearMonths = months.slice(index * 12, index * 12 + 12);
    expect(yearMonths.reduce((s, m) => s + m.net, 0)).toBe(y.net);
    expect(yearMonths.reduce((s, m) => s + m.lives, 0)).toBe(y.lives);
    expect(y.net).toBe(
      y.ingredient + y.fee - y.memberPaid + y.admin - y.received,
    );
    expect(Object.values(y.channels).reduce((s, c) => s + c.net, 0)).toBe(
      y.net,
    );
    expect(Object.values(y.drugs).reduce((s, c) => s + c.fills, 0)).toBe(
      y.fills,
    );
  }
});

it("reconciles each contribution in percentage points to net PMPM trend", () => {
  const impacts = (Object.keys(names) as Group[]).map(trendImpact);
  expect(impacts.reduce((sum, points) => sum + points, 0)).toBeCloseTo(employer.trendPercent, 9);
  expect(trendImpact("biosimilar")).toBeLessThan(0);
  expect(trendImpact("glp1")).toBeGreaterThan(0);
});
