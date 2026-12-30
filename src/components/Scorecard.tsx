import { useRef, useState } from "react";
import { offers } from "@/lib/claims/interventions.mjs";
import { changeClass } from "@/lib/metric-tone";
import { money, type ChangeFormat } from "@/lib/format";
import { monthLabel, type Comparison } from "@/lib/periods";
import { display, drivers, metrics, relative, score, trendWithoutGLP, value, type Metric } from "@/lib/scorecard";
import { Change } from "./Change";
import "./scorecard.css";

const count = (n:number)=>n.toLocaleString("en-US");
function Delta({amount,format="percent"}:{amount:number;format?:ChangeFormat}) {
  const digits=format==="points" || format==="money" ? 2 : format==="summary"?0:1;
  const precision=Math.abs(amount)<0.5/10**digits && format!=="summary" && Math.abs(amount)>=0.05/10**digits ? digits+1 : digits;
  const flat=changeClass(amount,precision)==="delta--neutral";
  return <>{flat && <span aria-hidden="true" className="delta--neutral">→ </span>}<Change value={amount} format={format} digits={precision}/></>;
}

function Trend({before,after}:{before:number;after:number}) {
  const delta=relative(before,after);
  if(delta===null) return <span className="delta--neutral" title="Relative change is undefined when the prior value is zero">
    {after===0?"→ Flat":"No base"}</span>;
  return <Delta amount={delta}/>;
}

function ChartRows({period,metric}:{period:Comparison;metric:Metric}) {
  const {before,after,format}=score(period,metric);
  const {heading,rows,insight,definition,link,route}=drivers(period,metric);
  const {flows:f,history:{prior:a,current:b},length}=period;
  const max=Math.max(0.000001,...rows.map(r=>Math.abs(r.effect)));
  const amount=(v:number)=>display(v,metric.unit);
  const share=metric.unit==="percent";
  const excluding=metric.id==="pmpm" || metric.id==="glp1" ? trendWithoutGLP(period) : null;
  const model = metric.id==="generic" || metric.id==="glp1" || metric.id==="specialty" ? metric.id : null;
  const offer = model && period.history.portfolio.items.some(row=>row.id===model) ? model : null;
  return <>
    <div className="metric-numbers">
      <div><span>{period.currentLabel}</span><strong>{amount(after)}</strong></div>
      <div><span>{period.priorLabel}</span><strong>{amount(before)}</strong></div>
      <div><span>Relative change</span><strong><Trend before={before} after={after}/></strong></div>
    </div>
    <div className="metric-difference">{share?"Percentage-point change":"Change in dollars"}
      <b><Delta amount={after-before} format={format}/></b>
    </div>
    <h3>{heading}</h3>
    <p className="metric-insight">{insight}</p>
    {excluding!==null && <p className="metric-aside">Net PMPM trend excluding GLP-1s <b><Delta amount={excluding}/></b></p>}
    <div className="metric-break">
      <div className="metric-legend"><span>{metric.id==="pmpm"?"Driver · Largest product effect":"Driver · Prior → current"}</span><span>Impact on {share?"share":metric.id==="net"?"net cost":"PMPM"}</span></div>
      {rows.map(r=>{
        const direction=changeClass(r.effect,format==="summary"?0:3);
        const width=50*Math.abs(r.effect)/max;
        const item=<>
          <div className="metric-input">
            <b>{r.name}{r.href && <span aria-hidden="true"> ↗</span>}</b>
            <span>{r.context ?? (display(r.before,r.unit)+" → "+display(r.after,r.unit))}</span>
          </div>
          <div aria-hidden="true" className="metric-rail">
            <i className={direction} style={{width:width+"%",left:(r.effect<0?50-width:50)+"%"}}/>
          </div>
          <strong><Delta amount={r.effect} format={format}/></strong>
        </>;
        return r.href ? <a className="metric-row" href={r.href} key={r.name}>{item}</a> : <div className="metric-row" key={r.name}>{item}</div>;
      })}
    </div>
    {metric.id==="participation" && <p className="metric-aside">
      Eligible members went from {count(a.eligible)} to {count(b.eligible)}. Of the {count(b.eligible-f.sharedEligible)} people covered only in the current period, {count(f.entrantsWithFills)} used the benefit.
      {" "}{count(f.exitsWithFills)} users had coverage only in the prior period.
    </p>}
    <details><summary>How this is calculated</summary>
      <p>{definition} Figures use unrounded amounts. A zero prior value has no relative percentage change.</p>
    </details>
    <details className="metric-monthly"><summary>Monthly detail</summary>
      <p>{period.overlap>0 && "Shared months show the same activity. "}Choose a month to inspect {metric.id==="glp1"?"GLP-1":metric.id==="specialty"?"specialty":metric.id==="generic"?"generic":"plan-wide"} claims.</p>
      {period.months.slice(length).map((m,i)=>{
        const prev=value(metric.id,period.monthly[i]), next=value(metric.id,period.monthly[i+length]);
        return <div className="metric-pair" key={m.month}>
          {[i,i+length].map(k=>{
            const month=period.months[k].month;
            const params=new URLSearchParams({month,client:period.history.control?"glp1-test":"summit"});
            if(metric.id==="glp1") params.set("driver","glp1");
            if(metric.id==="generic" || metric.id==="specialty") {
              params.set("facet","type");
              params.set("value",metric.id==="generic"?"Generic":"Specialty");
            }
            const empty=(metric.id==="generic"||metric.id==="specialty") && !value(metric.id,period.monthly[k]);
            const cell=<>{monthLabel(month)}<b>{amount(value(metric.id,period.monthly[k]))}</b></>;
            return empty ? <span key={k}>{cell}</span> : <a key={k} href={"/reports?"+params+"#ledger"}>{cell}</a>;
          })}
          <b><Trend before={prev} after={next}/></b>
        </div>;
      })}
    </details>
    <div className="metric-action">
      <a className="s-primary" href={route}>{link} →</a>
      {offer && <a className="metric-model" href={"/solutions?opp="+offer+"&client="+(period.history.control?"glp1-test":"summit")}>
        {offers[offer].name} →<span>Hypothetical · Full year 2024</span>
      </a>}
    </div>
  </>;
}

export function Scorecard({period}:{period:Comparison}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [selected,setSelected]=useState<Metric>(metrics[0]);
  const {history:{current,employer},full}=period;
  const excluding=trendWithoutGLP(period);
  function open(metric:Metric) {
    setSelected(metric);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0,0);
  }
  return <>
    <section className="rx-score" aria-label="Key metrics">
      <div className="metric-grid">
        {metrics.map(metric=>{
          const {id,label,unit}=metric;
          const {before,after}=score(period,metric);
          const lead=id==="pmpm";
          const currentValue=display(after,unit), priorValue=display(before,unit);
          return <button type="button" key={id} data-metric={id} aria-haspopup="dialog" onClick={()=>open(metric)}
            title={label+" · "+period.currentLabel+" · "+(id==="net"?money(after,2):currentValue)}>
            <span className="metric-title">{lead?(full?"Annual net PMPM trend":"Net PMPM trend"):label}
              <svg width="14" height="14" viewBox="0 0 18 18" aria-hidden="true"><path d="M6 3l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2"/></svg>
            </span>
            <strong>{lead?<Trend before={before} after={after}/>:currentValue}</strong>
            <span className="metric-base">
              {lead?<b>{currentValue}</b>:<b><Trend before={before} after={after}/></b>}
              <span>vs {priorValue}</span>
            </span>
          </button>;
        })}
      </div>
      <div className="metric-context">
        <span><b>{count(current.lives/period.length)}</b> average covered {current.lives/period.length===1?"life":"lives"} · PMPM = per member per month</span>
        {excluding!==null && <button type="button" aria-haspopup="dialog" onClick={()=>open(metrics.find(m=>m.id==="glp1")!)}>
          Net PMPM trend excluding GLP-1s <Delta amount={excluding}/> <span aria-hidden="true">›</span>
        </button>}
      </div>
    </section>
    <dialog ref={dialog} className="metric-dialog" aria-labelledby="metric-name" onClick={event=>{
      if(event.target===dialog.current) dialog.current.close();
    }}>
      <div className="metric-panel">
        <div className="metric-top">
          <div><span>{employer.planName} · Synthetic</span><h2 id="metric-name">{selected.label}</h2></div>
          <button type="button" onClick={()=>dialog.current?.close()} aria-label="Close metric details">×</button>
        </div>
        <div className="metric-content">
          {period.overlap>0 && <div className="metric-note">These periods share {period.overlap} {period.overlap===1?"month":"months"}.</div>}
          <ChartRows period={period} metric={selected} key={selected.id+period.caption}/>
        </div>
      </div>
    </dialog>
  </>;
}
