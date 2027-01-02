import {expect,it} from "vitest";
import {annualContract, performanceReview, reviewMode, sections} from "./business-review";
import {compare, initial, selection} from "./periods";
import {audit,control,summit} from "./employer";
import {trend} from "./plan-review";

it("defaults to the complete business review and keeps the first four sections performance-only",()=>{
  expect(reviewMode(null)).toBe("full");
  expect(reviewMode("unknown")).toBe("full");
  expect(sections.full).toHaveLength(8);
  expect(sections.executive).toEqual(sections.full.slice(0,4));
  expect(sections.opportunities).toHaveLength(6);
});

it("reconciles cards, classes and spending to each selected period separately from annual guarantees",()=>{
  for(const employer of [summit,control,audit]){
    for(const setting of [initial,selection("custom/3/5"),selection("rolling/0/5"),selection("ytd/0/2")]){
      const p=compare(employer,setting);
      const {classes,analysis,cards,rows}=performanceReview(p);
      expect(cards).toHaveLength(8);
      expect(cards[1].after).toBe(p.history.current.net/100);
      expect(classes.reduce((n,c)=>n+c.net,0)).toBe(p.history.current.net);
      expect(rows.reduce((n,c)=>n+c.delta,0)).toBe(analysis.change);
      expect(analysis.change).toBe(trend(p).change);
      if(!p.full) expect(()=>annualContract(p)).toThrow();
    }
  }
});

it("checks channel guarantees separately and keeps the one-member case independent",()=>{
  const plan=annualContract(compare(summit,initial));
  expect(plan.floors).toHaveLength(4);
  expect(plan.short).toBe(0);
  expect(plan.rows.every(r=>Number.isFinite(r.effective))).toBe(true);
  const test=annualContract(compare(control,initial));
  expect(test.floors).toHaveLength(0);
  expect(test.current.earned).toBe(0);
  expect(test.rows.map(r=>r.effective)).toEqual([0]);
  expect(test.current.net).toBe(1200000);
});
