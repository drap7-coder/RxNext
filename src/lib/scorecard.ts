import { explain } from "./attribution";
import { spend, trend } from "./plan-review";
import { money, summaryMoney, type ChangeFormat } from "./format";
import type { Comparison, MetricInputs } from "./periods";

export const metrics = [
  {id:"pmpm", label:"Net plan PMPM", unit:"money", tab:"financials"},
  {id:"net", label:"Net plan cost", unit:"summary", tab:"financials"},
  {id:"specialty", label:"Specialty cost share", unit:"percent", tab:"drugmix"},
  {id:"glp1", label:"GLP-1 cost share", unit:"percent", tab:"clinical"},
  {id:"member", label:"Out-of-pocket PMPM", unit:"money", tab:"financials"},
  {id:"participation", label:"Members using Rx", unit:"percent", tab:"utilization"},
  {id:"generic", label:"Generic fill rate", unit:"percent", tab:"drugmix"},
  {id:"concentration", label:"Top 1% cost share", unit:"percent", tab:"utilization"},
] as const;
export type Metric = typeof metrics[number];
type Id = Metric["id"];
type Unit = Metric["unit"] | "count" | "frequency";
export type Driver = { name:string; before:number; after:number; unit:Unit; effect:number; context?:string; href?:string };
const count = (n:number) => n.toLocaleString("en-US");
const share = (x:number,y:number) => 100*x/(x+y);
export const relative = (a:number,b:number) => a ? (b-a)/a*100 : null;
export function display(n:number,unit:Unit) {
  switch(unit) {
    case "money": return money(n,2);
    case "summary": return summaryMoney(n);
    case "percent": return n.toFixed(1)+"%";
    case "count": return count(n);
    case "frequency": return n.toFixed(2);
  }
}
export function value(id:Id,x:MetricInputs) {
  switch(id) {
    case "pmpm": return x.net/100/x.lives;
    case "net": return x.net/100;
    case "glp1": return 100*x.glp1/x.net;
    case "specialty": return 100*x.specialtyNet/x.net;
    case "member": return x.memberPaid/100/x.lives;
    case "participation": return 100*x.users/x.eligible;
    case "generic": return 100*x.generic/x.traditional;
    case "concentration": return 100*x.top1/x.net;
  }
}

export function score(period:Comparison,metric:Metric) {
  const {history:{prior,current},oldMix,mix}=period;
  const before=value(metric.id,{...prior,specialtyNet:oldMix.breakdown.type.Specialty?.net ?? 0});
  const after=value(metric.id,{...current,specialtyNet:mix.breakdown.type.Specialty?.net ?? 0});
  const format:ChangeFormat=metric.unit==="percent"?"points":metric.unit;
  return {before,after,change:relative(before,after),format};
}

export function trendWithoutGLP(period:Comparison) {
  const {prior:a,current:b}=period.history;
  return relative((a.net-a.glp1)/a.lives,(b.net-b.glp1)/b.lives);
}

// Decompose a share in percentage points. Average the two possible substitution
// orders so the interaction is split equally. The two effects sum to the change.
function split(first:Omit<Driver,"effect">, second:Omit<Driver,"effect">):Driver[] {
  const a=share(first.before,second.before), b=share(first.after,second.after);
  const rise=share(first.after,second.before)-a;
  const fall=b-share(first.before,second.after);
  const effect=Number.isFinite(rise+fall) ? (rise+fall)/2 : Number.isFinite(rise) ? rise : fall;
  return [{...first,effect},{...second,effect:b-a-effect}];
}

export function drivers(p:Comparison,metric:Metric) {
  const {history:h,flows:f,mix,oldMix}=p;
  const {prior:a,current:b}=h;
  const {id}=metric;
  const url = (hash:string,query:Record<string,string>={})=>{
    const params=new URLSearchParams({client:h.control?"glp1-test":"summit",...query});
    return "/reports?"+params+"#"+hash;
  };
  const claim = (field:string,match:string,month=p.endMonth)=>url("ledger",{month,facet:field,value:match});
  const group = (driver:string)=>url("therapy",{driver,month:p.endMonth});
  const type = (name:string)=>mix.breakdown.type[name] ? claim("type",name,mix.breakdown.type[name].month) : undefined;
  let rows:Driver[], heading:string, insight:string, definition:string;
  let route=url(metric.tab), link="Open "+(metric.tab==="drugmix"?"drug mix":metric.tab);
  if (id==="pmpm") {
    const plan=trend(p);
    rows=plan.effects.map(r=>({name:r.label,unit:"money",before:0,after:0,effect:r.pmpm,
      context:r.cents===0?"No change":r.products[0].name,href:url("bridge",{spend:"All",effect:String(r.index)})}));
    heading="What moved net PMPM?";
    insight=plan.summary+" Net fills went from "+count(a.fills)+" to "+count(b.fills)+".";
    definition="Divide the four plan cost effects by covered member-months. Both periods have the same enrollment base. Product labels identify the largest absolute contributor to each effect.";
    route=url("bridge",{spend:"All"});
    link="Explore trend drivers";
  } else if (id==="member") {
    const key="memberPaid";
    const initial=a[key]/100/a.lives, final=b[key]/100/b.lives;
    const baseCost=a[key]/100/a.fills, newCost=b[key]/100/b.fills;
    const mid=b.fills/b.lives*baseCost;
    rows=[
      {name:"Fills / 1,000 member-months",unit:"frequency",before:1000*a.fills/a.lives,after:1000*b.fills/b.lives,effect:mid-initial,href:url("utilization")},
      {name:"Member payment per fill",unit:"money",before:baseCost,after:newCost,effect:final-mid,href:url("cost")},
    ];
    heading="Member cost sharing and use";
    const main=Math.abs(rows[0].effect)>Math.abs(rows[1].effect) ? "Prescription volume per member" : rows[1].name;
    const impact=rows.reduce((x,y)=>Math.abs(x.effect)>Math.abs(y.effect)?x:y).effect;
    insight=initial===final ? "The two periods have the same cost per member per month." :
      main+" had the larger effect, "+(impact>0?"adding ":"reducing cost by ")+money(Math.abs(impact),2)+" per member per month.";
    insight+=" Net fills went from "+count(a.fills)+" to "+count(b.fills)+".";
    definition="Payments at the pharmacy exclude premiums. "+
      "We first change fills per member-month at the prior cost per fill, then change cost per fill. The latter includes changes in drug mix.";
    route=url("cost");
    link="See gross-to-net costs";
  } else if (id==="net") {
    const categories=spend(p);
    rows=categories.map(r=>({name:r.name,unit:"summary",before:r.before/100,after:r.after/100,
      effect:r.delta/100,href:r.month?url("bridge",{spend:r.id}):undefined}));
    const main=categories.reduce((x,y)=>Math.abs(x.delta)>Math.abs(y.delta)?x:y);
    heading="Net plan cost by drug type";
    insight=main.delta===0?"Net cost was unchanged across all categories.":
      main.name+" spending "+(main.delta>0?"rose":"fell")+" by "+summaryMoney(Math.abs(main.delta)/100)+". "+trend(p,main.id).summary;
    definition="Net plan cost is plan payments plus administration less rebate credits. Each fill belongs to exactly one category. GLP-1s are included in non-specialty brands and adalimumab in specialty.";
    route=url("bridge",{spend:"All"});
    link="Explore plan spending";
  } else if (id==="participation" || id==="generic") {
    const generic=id==="generic";
    const before=generic?a.generic:a.users, after=generic?b.generic:b.users;
    const totalB=generic?b.traditional:b.eligible;
    rows=split(
      {name:generic?"Generic fills":"Members with fills",unit:"count",before,after,href:generic?type("Generic"):url("utilization")},
      {name:generic?"Brand fills":"Members without fills",unit:"count",before:(generic?a.traditional:a.eligible)-before,after:totalB-after,href:generic?type("Brand"):undefined});
    heading=generic?"Generic and brand use":"Who used the benefit?";
    insight=generic ? count(after)+" of "+count(totalB)+" non-specialty fills were generic. "+
      "Brand fills went from "+count(a.traditional-before)+" to "+count(totalB-after)+"." :
      count(f.sharedUsers)+" used the benefit in both periods. "+count(after-f.sharedUsers)+" had fills only in the current period and "+count(before-f.sharedUsers)+" only in the prior period.";
    definition=generic?"Generic fills divided by non-specialty fills after reversals. This rate also reflects the drugs prescribed and does not establish that a generic alternative was available.":
      "People with at least one net fill divided by distinct eligible people. Each person counts once per period. A change in use can also reflect enrollment changes.";
  } else {
    const spec=id==="specialty", top=id==="concentration";
    const before=spec?oldMix.breakdown.type.Specialty?.net??0:top?a.top1:a.glp1;
    const after=spec?mix.breakdown.type.Specialty?.net??0:top?b.top1:b.glp1;
    const name=spec?"Specialty drugs":top?"Highest-cost 1%":"GLP-1 therapies";
    rows=split(
      {name,unit:"summary",before:before/100,after:after/100,href:top?undefined:spec?type("Specialty"):group("glp1")},
      {name:spec?"Non-specialty drugs":top?"Other members":"Other drugs",unit:"summary",
        before:(a.net-before)/100,after:(b.net-after)/100,href:url("financials")});
    heading=top?"How concentrated is spending?":name+" and total plan cost";
    if (spec) {
      const fills=mix.breakdown.type.Specialty?.fills??0;
      insight=fills ? count(fills)+" specialty fills accounted for "+display(100*fills/b.fills,"percent")+" of prescriptions and "+summaryMoney(after/100)+" of net cost. "+
        "Adalimumab spending went from "+summaryMoney(a.biosimilar/100)+" to "+summaryMoney(b.biosimilar/100)+"." : "No specialty claims were paid during the selected period.";
      definition="Specialty net plan cost, including adalimumab, divided by total net plan cost. A falling share can reflect faster growth elsewhere.";
    } else if (top) {
      const size=Math.ceil(b.eligible/100);
      insight=b.eligible<100 ? "This test includes one person. The highest-cost group therefore represents the entire population." :
        count(size)+" people accounted for "+summaryMoney(after/100)+". Average cost in this group went from "+money(before/100/Math.ceil(a.eligible/100))+" to "+money(after/100/size)+".";
      definition="Rank eligible members by net plan cost separately for each period, rounding the top 1% up to a whole person. The people in this group can change.";
    } else {
      insight="GLP-1 users went from "+count(a.glpUsers)+" to "+count(b.glpUsers)+". "+explain("glp1",h,p.attribution).summary;
      definition="Net GLP-1 cost divided by total net plan cost, across all uses. Claims alone do not establish indication.";
      route=group("glp1");
      link="Inspect GLP-1 drivers";
    }
  }
  if (metric.unit==="percent") definition+=" The bars split the percentage-point change between the two inputs, averaging the effects of changing each one first.";
  return {rows:rows.sort((x,y)=>Math.abs(y.effect)-Math.abs(x.effect)),heading,insight,definition,route,link};
}
