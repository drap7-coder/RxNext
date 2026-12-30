import { expect, it } from "vitest";
import { clientSnapshot, control, historyFor, summit } from "./employer";
import { explain } from "./attribution";
import { caseKey, economics, readCase } from "./studio";
import { header, parseFile } from "./claims/synthetic.mjs";
import fixture from "./control.json";

it("reconciles one $1,000 brand GLP-1 claim per member-month with both years", () => {
  expect(control.months).toHaveLength(24);
  control.months.forEach((m, i) => {
    const month = new Date(Date.UTC(2023, i)).toISOString().slice(0, 7);
    expect(m).toMatchObject({
      month, lives: 1, fills: 1, events: 1, glp1: 100000, ingredient: 100000,
      plan: 100000, net: 100000, memberPaid: 0, admin: 0, earned: 0, received: 0, fee: 0,
    });
  });
  for (const [i, y] of [control.prior, control.current].entries()) {
    expect(y).toMatchObject({ lives:12, users:1, eligible:1, fills:12, net:1200000, glpUsers:1 });
    const { breakdown } = fixture.pressure[i];
    for (const category of [breakdown.type.Brand, breakdown.class["GLP-1"],
      breakdown.drug["Ozempic 1mg"], breakdown.lane["Retail 30"]]) {
      expect(category).toMatchObject({ fills:12, net:1200000 });
    }
  }
});

it("isolates the one-member history from Summit and prices flat spend independently of trend", () => {
  const plan = control.employer;
  expect(historyFor(JSON.parse(JSON.stringify(plan)))).toBe(control);
  expect(historyFor({...plan, lives: 2})).toBeUndefined();
  expect(plan).toMatchObject({ lives: 1, annualSpend: 12000, trendPercent: 0 });
  expect(caseKey(plan, "glp1")).not.toBe(caseKey(summit.employer, "glp1"));
  const csv = header + "\n" + fixture.decemberSample;
  expect(parseFile(csv, "2024-12", true)).toHaveLength(1);
  expect(() => parseFile(csv, "2024-12")).toThrow();
  const snapshot = clientSnapshot(plan);
  expect(snapshot).toMatchObject({ count:24, delta:0, balance:0,
    drivers:[{ id:"glp1", events:24, dollars:0 }],
    opportunities:[{ id:"glp1", annual:1200, stage:"Validate" }] });
  expect(explain("glp1", control).detail?.parts.every(p => p.cents === 0)).toBe(true);
  expect(economics(snapshot.opportunities[0].annual, readCase(plan,"glp1","Clinical"))).toEqual({
    gross: 1200, net: 1200, simulated: 1200,
  });
});
