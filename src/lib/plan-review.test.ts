import { expect, it } from "vitest";
import { compare, initial, type Selection } from "./periods";
import { audit, summit, control } from "./employer";
import { spend, trend } from "./plan-review";

it("ties plan, category, product and driver effects to the same net cents over every period", () => {
  const cases:Selection[]=[initial];
  for (let end=0;end<12;end++) {
    cases.push({mode:"rolling",start:0,end},{mode:"ytd",start:0,end});
    for (let start=0;start<=end;start++) cases.push({mode:"custom",start,end});
  }
  for(const report of [summit,control,audit]) for(const selection of cases) {
    const p=compare(report,selection);
    const {current,prior}=p.history;
    const rows=spend(p);
    expect(rows.reduce((s,r)=>s+r.before,0)).toBe(prior.net);
    expect(rows.reduce((s,r)=>s+r.after,0)).toBe(current.net);
    expect(rows.reduce((s,r)=>s+r.share,0)).toBeCloseTo(1,12);
    for(const {id,before,after} of [...rows,{id:"All" as const,before:prior.net,after:current.net}]) {
      const detail=trend(p,id);
      expect([detail.before,detail.after]).toEqual([before,after]);
      expect(detail.effects.reduce((s,e)=>s+e.cents,0)).toBe(after-before);
      expect(detail.effects.reduce((s,e)=>s+e.pmpm,0)).toBeCloseTo((after/current.lives-before/prior.lives)/100,9);
      expect(detail.effects.reduce((s,e)=>s+e.points,0)).toBeCloseTo(100*(after-before)/prior.net,9);
      for(const effect of detail.effects) {
        expect(effect.products.reduce((s,r)=>s+r.cents,0)).toBe(effect.cents);
        expect(effect.products.every(r=>id==="All" || p.typeByDrug[r.name]===id)).toBe(true);
      }
      if(id==="All") expect(detail.effects[3].cents).toBe(prior.memberPaid-current.memberPaid);
    }
  }
});

it("keeps therapy subsets inside spend and annual offers outside historical change",()=>{
  const p=compare(summit,initial);
  const rows=spend(p);
  expect(rows.map(r=>r.after)).toEqual([326460611,1216048035,1260853245]);
  expect(rows[1].after).toBeGreaterThan(p.history.current.glp1);
  expect(rows[2].after).toBe(p.history.current.specialty+p.history.current.biosimilar);
  expect(trend(p).change).toBe(148315529);
  const test=compare(control,initial);
  expect(spend(test).map(r=>r.after)).toEqual([0,1200000,0]);
  expect(trend(test).effects.map(e=>e.cents)).toEqual([0,0,0,0]);
  expect(test.history.portfolio.items.map(i=>i.saving)).toEqual([120000]);
});
