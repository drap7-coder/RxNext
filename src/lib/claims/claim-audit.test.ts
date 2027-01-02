import {expect,it} from "vitest";
import {audit,control,summit,historyFor} from "../employer";
import fixture from "../audit-employer.json";
import {header,field as f,pricingAudit,auditedRow,parseFile} from "./synthetic.mjs";
import {bestOffer} from "./interventions.mjs";
import {compare,initial} from "../periods";
import {annualContract} from "../business-review";

function invoice(patch:Record<string,string>={}) {
  const row=fixture.decemberSample.split(",").slice(0,f.copay);
  for(const [name,value] of Object.entries(patch))row[f[name]]=value;
  return row;
}

it("keeps a price ceiling below the contracted AWP price compliant",()=>{
  expect(header.split(",")).toHaveLength(39);
  expect(pricingAudit(invoice(),"audit")).toEqual([4200,0,18,20,100000,20000,0,"Matched"]);
  expect(pricingAudit(invoice({tier:"Specialty",memberPaid:"20000",deductible:"7500"}),"audit").slice(0,2)).toEqual([0,12500]);
  expect(pricingAudit(invoice({memberPaid:"7500",deductible:"7500"}),"audit").slice(0,2)).toEqual([0,0]);
});

it("uses the contract rate even if a billed rate changes and flags offsetting discrepancies",()=>{
  const bad=invoice({ingredient:"101000",plan:"96935",earned:"21000",received:"21000",rebateBps:"2100"});
  const text=auditedRow(bad,"audit");
  expect(text.split(",").slice(-4)).toEqual(["100000","20000","0","Ingredient + Rebate variance"]);
  expect(bestOffer(text.split(","))).toBeUndefined();
  expect(()=>parseFile(header+"\n"+text.replace("Ingredient + Rebate variance","Matched"),undefined,"audit")).toThrow();
});

it("preserves signed reversals and assigns no payments to rejects",()=>{
  const row=invoice({status:"Reversal"});
  for(let i=f.ingredient;i<=f.net;i++)row[i]=String(-Number(row[i]));
  expect(pricingAudit(row,"audit").join(",")).toBe("-4200,0,18,20,-100000,-20000,0,Reversal");
  row[f.status]="Rejected";
  for(let i=f.ingredient;i<=f.net;i++)row[i]="0";
  expect(pricingAudit(row,"audit").join(",")).toBe("0,0,18,,0,0,0,Rejected");
});

it("separates employer data, billed and corrected net, guarantees and savings",()=>{
  expect(historyFor(audit.employer)).toBe(audit);
  expect(audit.exceptions.map(r=>r.variance)).toEqual([5000,4000,10000]);
  expect(audit.current.net-audit.variance).toBe(audit.prior.net);
  expect(audit.current.earned+audit.rebateGap).toBe(audit.prior.earned);
  expect(annualContract(compare(audit,initial)).short).toBe(0);
  expect(audit.portfolio.matched).toBe(21);
  expect(audit.portfolio.saving).toBe(196988);
  expect(control.portfolio.saving).toBe(120000);
  expect(summit.current.net).toBe(2803361891);
  for(const s of [true,false])expect(()=>parseFile(header+"\n"+fixture.decemberSample,undefined,s)).toThrow();
});
