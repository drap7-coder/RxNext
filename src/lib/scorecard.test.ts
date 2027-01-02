import { expect, it } from "vitest";
import { audit, summit, control } from "./employer";
import { compare, initial, type Selection } from "./periods";
import { drivers, metrics, relative, score, trendWithoutGLP, value } from "./scorecard";

it("keeps plan trend, benefit use, member cost and relative changes on their own bases",()=>{
  const p=compare(summit,initial);
  const cards=metrics.map(m=>score(p,m));
  expect(cards).toHaveLength(8);
  expect(cards[0].change).toBeCloseTo(5.58617);
  expect(cards[1].after).toBe(28033618.91);
  expect(cards[2].after).toBeCloseTo(44.97647);
  expect(cards[3].after).toBeCloseTo(16.77316);
  expect(cards[4].after).toBeCloseTo(15.49835);
  expect(cards[5].after).toBeCloseTo(100*17670/23944);
  expect(cards[6].change).toBeCloseTo(-0.57717);
  expect(cards[6].after-cards[6].before).toBeCloseTo(-0.51895);
  expect(cards[7].after).toBeCloseTo(39.60721);
  expect(trendWithoutGLP(p)).toBeCloseTo(100*(2333149650/2288759881-1));
  expect(p.flows.sharedUsers).toBe(15328);
  expect(p.flows.entrantsWithFills).toBe(727);
});

it("reconciles every dashboard impact and rolling point on all three synthetic employers",()=>{
  const cases:Selection[]=[initial];
  for(let end=0;end<12;end++) {
    cases.push({mode:"rolling",start:0,end},{mode:"ytd",start:0,end});
    for(let start=0;start<=end;start++) cases.push({mode:"custom",start,end});
  }
  for(const report of [summit,control,audit]) for(const settings of cases) {
    const p=compare(report,settings);
    expect(p.flows.sharedUsers).toBeLessThanOrEqual(Math.min(p.history.current.users,p.history.prior.users));
    expect(p.flows.sharedEligible).toBeLessThanOrEqual(Math.min(p.history.current.eligible,p.history.prior.eligible));
    for (const metric of metrics) {
      const {before,after}=score(p,metric);
      const {rows}=drivers(p,metric);
      expect(rows.reduce((n,row)=>n+row.effect,0)).toBeCloseTo(after-before,6);
      expect(rows.every(r=>Number.isFinite(r.before+r.after+r.effect))).toBe(true);
      if(settings.mode==="rolling") {
        expect(value(metric.id,p.rolling[settings.end+1])).toBeCloseTo(after,6);
        expect(value(metric.id,p.rolling[0])).toBeCloseTo(before,6);
      }
      if(p.length===1) {
        expect(value(metric.id,p.monthly[0])).toBeCloseTo(before,6);
        expect(value(metric.id,p.monthly[1])).toBeCloseTo(after,6);
      }
    }
  }
});

it("avoids inventing a trend from an empty baseline or a fully GLP-1 plan",()=>{
  const p=compare(control,initial);
  expect(relative(0,0)).toBeNull();
  expect(relative(0,100)).toBeNull();
  expect(trendWithoutGLP(p)).toBeNull();
  expect(metrics.map(m=>score(p,m).after)).toEqual([1000,12000,0,100,0,100,0,100]);
  expect(metrics.map(m=>score(p,m).change)).toEqual([0,0,null,0,null,0,null,0]);
});
