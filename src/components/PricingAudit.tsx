import type { Comparison } from "@/lib/periods";
import {field as f} from "@/lib/claims/synthetic.mjs";
import {money} from "@/lib/format";
import "./pricing-audit.css";

const usd=(cents:number)=>money(cents/100,2);

export function AuditSummary({period,inspect}:{period:Comparison;inspect?:(month:string,id:string)=>void}) {
  const {current,exceptions,audit}=period.history;
  const months=new Set(period.months.slice(period.length).map(m=>m.month));
  const flags=exceptions.filter(r=>months.has(r.month));
  const variance=flags.reduce((s,r)=>s+r.variance,0);
  const gap=flags.reduce((s,r)=>s+r.expectedRebate-r.credit,0);
  const title=flags.length?usd(variance)+" in excess plan cost":"No pricing exceptions";
  if(!inspect) return <div className="pa-banner">
    <div><small>PBM audit · {period.currentLabel}</small><strong>{title}</strong></div>
    <span>{flags.length} of {current.fills} fills flagged · {usd(current.net-variance)} expected</span>
    <a href="/reports?client=audit-test#contract">Review 2024 exceptions →</a>
  </div>;
  return <div className="pa-summary" data-testid="pricing-audit">
    <small>Claim pricing audit · {period.currentLabel} · Synthetic agreement</small>
    <h2>{title}</h2>
    <div className="pa-stats">
      <div>Billed plan cost<b>{usd(current.net)}</b></div>
      <div>Expected plan cost<b>{usd(current.net-variance)}</b></div>
      <div>Flagged fills<b>{flags.length} of {current.fills.toLocaleString("en-US")}</b></div>
      <div>Missing rebate credits<b>{usd(gap)}</b></div>
    </div>
    {flags.map(item=><button type="button" key={item.id} onClick={()=>inspect(item.month,item.id)}>
      <span>{item.month} · {item.drug}</span>
      <span>{item.status}</span>
      <span>{item.ingredient!==item.expectedIngredient
        ? usd(item.ingredient)+" billed vs "+usd(item.expectedIngredient)+" expected"
        : usd(item.credit)+" credited vs "+usd(item.expectedRebate)+" expected"}</span>
      <strong>{usd(item.variance)} ↗</strong>
    </button>)}
    <p>Compare net plan cost with contracted ingredient prices, fees and rebate credits, holding member payments fixed. Annual guarantees are evaluated separately.
      {audit && " The 2023 baseline has no exceptions. Disputed fills are excluded from modeled savings."}</p>
  </div>;
}

export function ClaimPricing({line}:{line:string}){
  const row=line.split(",");
  const cents=(key:string)=>usd(+row[f[key]]);
  const rate=(key:string)=>row[f[key]]===""?"—":row[f[key]]+"%";
  const status=row[f.complianceStatus];
  return <div className="pa-claim" data-testid="claim-pricing">
    <small>{row[f.id]} · {row[f.date]} · {row[f.drug]}</small>
    <h3>{status} · {cents("pricingVariance")} plan variance</h3>
    <div className="pa-stats">
      <div>Deductible<b>{cents("deductible")}</b></div>
      <div>Copay<b>{cents("copay")}</b></div>
      <div>Coinsurance<b>{cents("coinsurance")}</b></div>
      <div>Member paid<b>{cents("memberPaid")}</b></div>
    </div>
    {status!=="Rejected" && <div className="pa-grid">
      <b>Pricing check</b><b>Expected</b><b>Actual</b>
      <span>AWP discount</span><b>{rate("contractDiscountPct")}</b><b>{rate("effectiveDiscountPct")}</b>
      <span>Ingredient</span><b>{cents("expectedIngredient")}</b><b>{cents("ingredient")}</b>
      <span>Rebate credit</span><b>{cents("expectedRebate")}</b><b>{cents("received")}</b>
      <span>Net plan cost</span><b>{usd(+row[f.net]-Number(row[f.pricingVariance]))}</b><b>{cents("net")}</b>
    </div>}
    <p>{status==="Rejected"?"Rejected submissions carry no payment.":status==="Reversal"?"Signed amounts cancel the original transaction.":
      "The lower of discounted AWP and the claim ceiling applies. A lower ceiling can increase the effective discount. Positive variance means excess plan cost."}</p>
  </div>;
}
