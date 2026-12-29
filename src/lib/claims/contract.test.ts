import {expect,it} from "vitest";
import {accumulator,baseline,price,rejectReason,replay} from "./contract";
import {current,employer,restoreEmployer,previousSummit} from "../employer";
import {mix} from "../validation";
import {caseKey} from "../studio";

it("checks coverage, supply and PA in order",()=>{
  expect(rejectReason(false,true,false,100,30,true)).toBe("Coverage check");
  expect(rejectReason(true,true,false,31,30,true)).toBe("Days supply limit");
  expect(rejectReason(true,true,false,30,30,true)).toBe("Prior authorization");
  expect(rejectReason(true,true,true,30,30,true)).toBe("");
});
it("charges generic lesser-of and waives the deductible",()=>{
  const a=accumulator();
  const r=price(baseline,a,0,10000,500,0);
  expect([r.ingredient,r.memberPaid,r.plan,a.deductible]).toEqual([500,635,0,0]);
});
it("applies a deductible once and caps annual member spending",()=>{
  const a=accumulator();
  const t={...baseline,maximum:120};
  const fill=()=>price(t,a,1,100000,100000,2500);
  const r=fill();
  expect([r.ingredient,r.deductible,r.memberPaid]).toEqual([82000,7500,11700]);
  expect(fill().memberPaid).toBe(300);
  expect(fill().memberPaid).toBe(0);
  expect(a.paid).toBe(12000);
});
it("prices 90-day mail and specialty separately",()=>{
  const mail=price(baseline,accumulator(),9,100000,100000,0);
  expect([mail.ingredient,mail.fee,mail.memberPaid]).toEqual([79000,50,18000]);
  const sp=price(baseline,accumulator(),15,1000000,1000000,0);
  expect(sp.memberPaid).toBe(20000);
  expect(price(baseline,accumulator(),17,100000,100000,0).ingredient).toBe(83500);
});
it("restarts accumulators per member and nets payments against the guarantee once",()=>{
  const tape=Uint32Array.of(97,100000,100000,1000,33,100000,100000,1000,97,100000,100000,1000);
  const base=replay(tape,baseline);
  expect(base.memberPaid).toBe(11700*2+4200);
  expect(base.balance).toBe(19500*3-base.received);
  expect(base.settled).toBe(base.net-base.balance);
  const shifted=replay(tape,{...baseline,brandCopay:52});
  expect(base.settled-shifted.settled).toBe(3000);
  expect(shifted.memberPaid-base.memberPaid).toBe(3000);
  expect(replay(tape,{...baseline,admin:0}).settled).toBe(base.settled-525);
  expect(()=>replay(tape.slice(1),baseline)).toThrow();
});
it("reconciles every analytics breakdown",()=>{
  for(const [k,table] of Object.entries(mix.breakdown)){
    const rows=Object.values(table) as {fills:number;net:number}[];
    expect(rows.reduce((a,r)=>a+r.net,0)).toBe(k==="reason"?0:current.net);
    expect(rows.reduce((a,r)=>a+r.fills,0)).toBe(k==="reason"?current.rejects:current.fills);
  }
});
it("keeps prior demo selections without reclassifying custom plans",()=>{
  expect(restoreEmployer(previousSummit)).toEqual(employer);
  expect(restoreEmployer({...previousSummit,lives:800})).not.toEqual(employer);
  expect(caseKey(employer,"specialty")).toBe(caseKey(previousSummit,"specialty"));
});
