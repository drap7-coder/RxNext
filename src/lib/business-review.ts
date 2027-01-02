import { baseline, controlTerms, floorKeys, settlement } from "./claims/contract";
import type { Comparison } from "./periods";
import { display, metrics, score } from "./scorecard";
import { spend, trend } from "./plan-review";
import auditFixture from "./audit-employer.json";
import pressure from "./pressure.json";

export const reviewNames={
  full:"Full business review",
  executive:"Executive overview",
  opportunities:"Opportunity review",
} as const;
export type ReviewMode=keyof typeof reviewNames;
export const reviewMode=(value:string|null):ReviewMode=>
  value==="executive" || value==="opportunities" ? value : "full";

const performance=["Executive summary","Financial performance","Drug mix","Trend drivers"] as const;
export const sections={
  full:[...performance,"Clinical insights","Contract performance","Savings opportunities","Recommended actions"],
  executive:performance,
  opportunities:["Opportunity summary","Selected opportunities","Annual comparison","Year-one economics","Accountability","Client decision"],
} as const;
export type Topic=typeof sections[ReviewMode][number];

export function performanceReview(p:Comparison) {
  const cards=metrics.map(metric=>{
    const result=score(p,metric);
    return {...metric,...result,current:display(result.after,metric.unit),prior:display(result.before,metric.unit)};
  });
  const classes=Object.entries(p.mix.breakdown.class).map(([name,r])=>({
    name,net:r.net,delta:r.net-(p.oldMix.breakdown.class[name]?.net??0),
  })).sort((a,b)=>b.net-a.net);
  return {cards,classes,rows:spend(p),analysis:trend(p)};
}

// The guarantee is assessed once per calendar year and separately by channel.
// Use the same eligible-fill pools and settlement calculation as the contract.
export function annualContract(annual:Comparison) {
  if (!annual.full) throw new Error("Contract guarantees require calendar year 2024");
  const {control,current,audit,variance,rebateGap}=annual.history;
  const terms=control?controlTerms:baseline;
  const rows=spend(annual).filter(r=>r.month).map(r=>{
    const product=annual.mix.breakdown.type[r.id];
    const discount=r.id==="Specialty"?terms.specialtyDiscount:r.id==="Generic"?terms.genericDiscount:terms.brandDiscount;
    return {...r,discount,effective:1-product.ingredient/product.awp};
  });
  const floors=control?[]:floorKeys.map((key,index)=>{
    const name=(["Retail","Retail90","Mail","Specialty"] as const)[index];
    const pools:Record<string,{fills:number;earned:number;received:number}> = audit?auditFixture.pressure[1].pools:pressure[1].pools;
    const pool=pools[name]??{fills:0,earned:0,received:0};
    return settlement(pool,terms[key]);
  });
  const short=floors.reduce((sum,r)=>sum+r.short,0);
  return {rows,short,floors,terms,current,control,audit,variance,rebateGap};
}
