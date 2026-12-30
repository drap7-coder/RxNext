import { useState } from "react";
import { explain } from "@/lib/attribution";
import { useReport } from "./ReportContext";
import { names, type Group } from "@/lib/employer";
import { Change } from "./Change";
import "./cost-drivers.css";

export function CostDrivers({ id, inspect, exact }: {
  exact: boolean;
  id: Group;
  inspect: (month: string, product: string) => void;
}) {
  const [pmpm, setPmpm] = useState(false);
  const { history, caption, full, attribution } = useReport();
  const { current } = history;
  const { detail, headline } = explain(id, history, attribution);
  const { a, b, parts, products, change } = detail;
  const max = Math.max(1, ...parts.map(x => Math.abs(x.cents)));
  const unit = (cents: number) => cents / 100 / (pmpm ? current.lives : 1);
  const display = pmpm || exact ? { format:"money" as const, digits:2 } : { format:"summary" as const };
  const number = (n: number) => n.toLocaleString("en-US");
  return <section aria-label="Cost attribution" className="attribution-bridge">
    <div className="rank-heading">
      <div><small>{names[id]} · {caption}</small><h2>{headline}</h2></div>
      <div className="cost-unit" role="group" aria-label="Attribution unit">
        <button aria-pressed={!pmpm} onClick={()=>setPmpm(false)}>{full?"Annual":"Period"}</button>
        <button aria-pressed={pmpm} onClick={()=>setPmpm(true)}>PMPM</button>
      </div>
    </div>
    <div className="attribution-columns">
      <div aria-live="polite">
        {parts.map(({label, cents})=><div className="attribution-row" key={label}>
          {label}
          <span className="attribution-track" aria-hidden="true">
            <i style={{width: Math.abs(cents) / max * 50 + "%", [cents<0?"right":"left"]:"50%"}} />
          </span>
          <Change as="b" value={unit(cents)} {...display}/>
        </div>)}
        <div className="attribution-total">Plan impact {pmpm ? "PMPM" : "total"}
          <Change as="strong" value={unit(change)} {...display}/></div>
      </div>
      <div>
        <small>Largest product changes · {pmpm ? "PMPM" : "period total"}</small>
        {products.slice(0,3).map(({name, cents, month})=>
          <button type="button" title={"Inspect " + month + " claims for " + name} key={name} onClick={()=>inspect(month,name)}>
            <span>{name} ↗</span><Change value={unit(cents)} {...display}/>
          </button>)}
      </div>
    </div>
    <p>Members with fills went from <b>{number(a.users)}</b> to <b>{number(b.users)}</b> and days supplied
      from <b>{number(a.days)}</b> to <b>{number(b.days)}</b>. Member payments changed by{" "}
      <Change value={unit(b.member-a.member)} {...display}/> {pmpm ? "PMPM" : "in total"}.
      Higher member payments reduce plan cost by the same amount.</p>
    <p>Both views use earned credits. Select a product for its latest month of claims.</p>
    <details><summary>How these effects reconcile</summary>
      <p>Start with ingredient, dispensing and administration costs less earned rebates. Change days supplied
        at the prior average cost per day, then product shares at prior product rates. New products enter at current
        rates. The remaining change within products can reflect pricing, channel or rebate terms.
        Subtract the change in member payments last. Both periods have {number(current.lives)} member-months.
        Rounding can affect displayed totals.</p>
      <p>Product changes show the same dollars grouped differently. The claims screen shows net plan cost after contractual credits.
        These calculations describe changes and cannot establish their causes.</p>
    </details>
  </section>;
}
