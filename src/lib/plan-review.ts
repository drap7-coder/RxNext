import { attribute, type Period } from "./attribution";
import type { Comparison } from "./periods";
import { money, summaryMoney } from "./format";

export const spendLabels = {
  Generic:"Non-specialty generic",
  Brand:"Non-specialty brand",
  Specialty:"Specialty",
} as const;
export type DrugType = keyof typeof spendLabels;
export const drugTypeName = (name:string) => Object.hasOwn(spendLabels,name) ? spendLabels[name as DrugType] : name;
export type Scope = "All" | DrugType;
export const categories = Object.keys(spendLabels) as DrugType[];
export const scopeLabel = (scope:Scope)=>scope==="All"?"All drugs":spendLabels[scope];
export function spend(p:Comparison) {
  return categories.map(id=>{
    const prior=p.oldMix.breakdown.type[id], current=p.mix.breakdown.type[id];
    const before=prior?.net ?? 0, after=current?.net ?? 0;
    return { id, name:spendLabels[id], before, after, delta:after-before,
      share:after/p.history.current.net, month:current?.month??prior?.month };
  });
}

const count=(n:number)=>n.toLocaleString("en-US");
export function trend(p:Comparison,scope:Scope="All") {
  // Combine the products before attributing. Adding separate therapy bridges
  // would treat shifts between therapy groups as utilization instead of mix.
  const [prior,current]=p.attribution.map(groups=>{
    const pool:Period={products:{},users:0};
    for(const group of Object.values(groups)) {
      for(const [name,item] of Object.entries(group.products))
        if(scope==="All" || p.typeByDrug[name]===scope) pool.products[name]=item;
    }
    return pool;
  });
  const {a,b,change,parts,products}=attribute(prior,current);
  const before=a.combined-a.member, after=b.combined-b.member;
  const info=[
    "Days supplied moved from "+count(a.days)+" to "+count(b.days)+". This values the change at the prior average daily cost.",
    "Changes in product shares use prior prices. New products enter at their current cost per day.",
    "Changes in cost per day for the same drugs reflect prices, pharmacy channel and rebate credits before member payments.",
    "Members paid "+summaryMoney(a.member/100)+" in the prior period and "+summaryMoney(b.member/100)+" in the current period. Higher member payments reduce plan cost.",
  ];
  const effects=parts.map(({label,cents},i)=>{
    const ranked=products.map(x=>({name:x.name,month:x.month,cents:x.effects[i]}))
      .sort((x,y)=>Math.abs(y.cents)-Math.abs(x.cents));
    return {index:i,label,cents,info:info[i],products:ranked,
      pmpm:cents/100/p.history.current.lives,points:100*cents/p.history.prior.net};
  });
  const largest=effects.reduce((x,y)=>Math.abs(x.cents)>=Math.abs(y.cents)?x:y);
  const summary=largest.cents===0 ? "All four drivers were flat." :
    largest.label+(largest.cents>0?" added ":" lowered cost by ")+summaryMoney(Math.abs(largest.cents)/100)+
    " ("+money(Math.abs(largest.pmpm),2)+" PMPM).";
  return {before,after,change,effects,largest,summary};
}
