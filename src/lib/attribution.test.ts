import { expect, it } from "vitest";
import { attribute, explain } from "./attribution";
import { current, prior } from "./employer";

it("reconciles both views of the change for every drug group, to the cent", () => {
  let total = 0, member = 0;
  for (const id of ["other","glp1","specialty","biosimilar"] as const) {
    const { parts, products, change, a, b } = explain(id).detail!;
    expect(change).toBe(current[id]-prior[id]);
    for (const rows of [parts, products])
      expect(rows.reduce((sum,x)=>sum+x.cents,0)).toBe(change);
    total += change;
    member += b.member - a.member;
  }
  expect(member).toBe(current.memberPaid-prior.memberPaid);
  expect(total + current.rebate-prior.rebate).toBe(current.net-prior.net);
  expect(explain("rebate").detail).toBeNull();
  expect(explain("glp1").detail?.b.users).toBe(current.glpUsers);
});

it("isolates volume, new product mix, rate and member payment effects", () => {
  const before = { users:1, products:{ A:{days:10, combined:1000, member:100, month:"2023-12"} } };
  const after = { users:1, products:{
    A:{days:10, combined:1200, member:100, month:"2024-12"},
    B:{days:10, combined:500, member:75, month:"2024-12"},
  }};
  const result = attribute(before, after);
  expect(result.parts.map(x=>x.cents)).toEqual([1000,-500,200,-75]);
  expect(result.change).toBe(625);
  expect(attribute(after,before).change).toBe(-625);
});
