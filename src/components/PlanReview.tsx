"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Comparison } from "@/lib/periods";
import { categories, scopeLabel, spend, trend, type Scope } from "@/lib/plan-review";
import { offers } from "@/lib/claims/interventions.mjs";
import { money, pct, summaryMoney } from "@/lib/format";
import { changeClass } from "@/lib/metric-tone";
import { Change } from "./Change";
import { DriverGraphic } from "./DriverGraphic";
import "./plan-review.css";

const tones=["#178982","#3566d7","#7760c7"];
const notify="rxnext-analysis";
function listen(fn:()=>void) {
  window.addEventListener(notify,fn);
  window.addEventListener("popstate",fn);
  return ()=>{window.removeEventListener(notify,fn);window.removeEventListener("popstate",fn)};
}
const server=()=>"";
const fallback=new Map<string,string>();

// Navigation within a tab retains the analysis focus separately from the
// employer's chosen quote. Explicit links from KPI cards take precedence.
function useAnalysis(control:boolean,audit:boolean) {
  const key="rx-analysis-"+(audit?"audit":control?"test":"summit");
  const raw=useSyncExternalStore(listen,()=>{
    const params=new URLSearchParams(location.search);
    if (location.hash==="#bridge" && params.has("spend"))
      return params.get("spend")+"/"+(params.get("effect")??"");
    try { return sessionStorage.getItem(key)??""; } catch {return fallback.get(key)??""}
  },server);
  useEffect(()=>{
    if (!raw || location.hash!=="#bridge") return;
    try {sessionStorage.setItem(key,raw)} catch {fallback.set(key,raw)}
  },[key,raw]);
  const [name,index]=raw.split("/");
  const scope:Scope=categories.find(c=>c===name && (!control||c==="Brand"))??"All";
  function select(next:Scope,effect?:number) {
    const value=next+"/"+(effect??"");
    const url=new URL(location.href);
    if (url.searchParams.has("spend")) {
      url.searchParams.set("spend",next);
      if (effect===undefined) url.searchParams.delete("effect");
      else url.searchParams.set("effect",String(effect));
      window.history.replaceState(null,"",url.pathname+url.search+url.hash);
    }
    try {sessionStorage.setItem(key,value)} catch {fallback.set(key,value)}
    window.dispatchEvent(new Event(notify));
  }
  return {scope,index:index && /^[0-3]$/.test(index)?Number(index):undefined,select};
}

type Props={period:Comparison; exact?:boolean; dashboard?:boolean; focus?:string};
export function SpendTrend({period:p,exact=false,dashboard=false,focus}:Props) {
  const {control,prior,current}=p.history;
  const {scope,index,select}=useAnalysis(control,p.history.audit);
  const rows=spend(p);
  const analysis=useMemo(()=>trend(p,scope),[p,scope]);
  const {change,effects,largest}=analysis;
  const active=effects[index??largest.index];
  const [perMember,setPerMember]=useState(false);
  const base=perMember?100*current.lives:100;
  const fmt=perMember || exact ? "money" : "summary";
  const digits=perMember || exact?2:0;
  const dollars=(n:number)=>exact?money(n/100,2):summaryMoney(n/100);
  const client=p.history.client;
  const params=new URLSearchParams({client,spend:scope,effect:String(active.index)});
  if (focus) params.set("focus",focus);
  const monthly=change/100/p.length;
  const max=Math.max(...effects.map(r=>Math.abs(r.cents)),1);
  const flat=effects.every(e=>!e.cents);
  const title=scopeLabel(scope);
  const from=analysis.before/100/prior.lives, to=analysis.after/100/current.lives;
  const claim=(facet:string,value:string,month:string)=>"/reports?"+new URLSearchParams({client,month,facet,value})+"#ledger";
  return <div className="plan-review" id="bridge">
    <div className="pr-heading">
      <h2><span>01</span> Where did we spend?</h2>
      <span>{p.currentLabel} · <b>{dollars(current.net)}</b> net plan cost</span>
    </div>
    <div className="pr-spend">
      <div className="pr-strip" aria-hidden="true">{rows.map((r,i)=><i key={r.id} style={{width:r.share*100+"%",background:tones[i]}}/>)}</div>
      <div className="pr-types" role="group" aria-label="Spend categories">
        {rows.map((r,i)=><button type="button" key={r.id} data-spend={r.id} disabled={!r.month}
          aria-pressed={scope===r.id} onClick={()=>select(scope===r.id?"All":r.id)}>
          <span><i style={{background:tones[i]}}/>{r.name}</span>
          <strong>{dollars(r.after)}<span>{pct(r.share)}</span></strong>
          <span>vs {dollars(r.before)} <Change value={r.delta/100} format={exact?"money":"summary"} digits={exact?2:0}/></span>
        </button>)}
      </div>
      <div className="pr-caption">
        <span>Select a category to explain its change below. GLP-1s count as brand and adalimumab counts as specialty.</span>
        <button type="button" aria-pressed={scope==="All"} onClick={()=>select("All")}>All drugs</button>
      </div>
    </div>
    <div className="pr-heading">
      <h2><span>02</span> What drove the change?</h2>
      <span className="pr-scope">{title} · {p.caption}</span>
    </div>
    {dashboard?<div className="s-hero">
      <div aria-live="polite">
        <small>{title} · Net cost change</small>
        <h2 title={money(change/100,2)}><Change value={change/100}/></h2>
        <p>{flat ? "Utilization, drug mix, unit cost and member contribution were unchanged." :
          <><b>{active.label} · <Change value={active.pmpm} format="money" digits={2}/> PMPM</b><br/>{active.info}</>}</p>
        <a href={"/reports?"+params+"#bridge"}>Explore analytics →</a>
      </div>
      {control?<>{[prior,current].map((year,i)=><div className="control-year" key={i}>
        <small>{i?p.currentLabel:p.priorLabel} · Brand GLP-1</small>
        <strong>{money(year.net/100)}</strong>
        <p>{year.fills} {year.fills===1?"fill":"fills"} × {money(year.net/year.fills/100)} each</p>
        {i===1 && p.full && <p>24 paid brand GLP-1 claims · $24,000 over two years</p>}
      </div>)}</>:<DriverGraphic drivers={effects.map(r=>({id:String(r.index),name:r.label}))}
        values={effects.map(r=>r.cents/100/p.length)} focus={active.index} historyMode duration={p.length}
        delta={monthly} choose={id=>select(scope,Number(id))}/>}
    </div>:<div className="pr-analysis">
      <div className="pr-summary">
        <div><strong>{dollars(analysis.before)} <span>→</span> {dollars(analysis.after)}</strong>
          <div>{money(from,2)} → {money(to,2)} PMPM · <Change value={to-from} format="money" digits={2}/></div>
        </div>
        <div className="cost-unit" role="group" aria-label="Trend reporting unit">
          <button aria-pressed={!perMember} onClick={()=>setPerMember(false)}>Total cost</button>
          <button aria-pressed={perMember} onClick={()=>setPerMember(true)}>PMPM</button>
        </div>
      </div>
      <div className="pr-columns">
        <div className="pr-effects" role="group" aria-label="Trend drivers">
          {effects.map(r=><button type="button" key={r.index} data-effect={r.index}
            aria-pressed={r===active} onClick={()=>select(scope,r.index)}>
            <span>{r.label}</span>
            <span className="pr-track" aria-hidden="true"><i className={changeClass(r.cents)} style={{
              width:50*Math.abs(r.cents)/max+"%",left:50+50*Math.min(0,r.cents)/max+"%"}}/></span>
            <Change as="b" value={r.cents/base} format={fmt} digits={digits}/>
          </button>)}
          <div className="pr-total">Net change <Change as="b" value={change/base} format={fmt} digits={digits}/></div>
        </div>
        <div className="pr-explain" aria-live="polite">
          <h3>{active.label}</h3>
          <p>{active.info}</p>
          <div><Change value={active.points} format="points" digits={2}/> of plan-wide PMPM trend</div>
          {active.products.some(x=>x.cents)?<>
            <small>Largest effects · Inspect claims</small>
            {active.products.filter(x=>x.cents).slice(0,3).map(item=>
              <a href={claim("drug",item.name,item.month)} key={item.name} title={"Inspect "+item.name+" in "+item.month}>
                <span>{item.name} ↗</span><Change value={item.cents/base} format={fmt} digits={digits}/>
              </a>)}
          </>:<p>No product-level change for this driver.</p>}
        </div>
      </div>
      <div className="pr-caption">
        <details><summary>How the four effects add up</summary>
          <p>Each period has {current.lives.toLocaleString("en-US")} member-months. Start with combined plan and member cost after credits.
            Change total days at the previous cost per day, then change the drug mix at previous rates. Value new products at current rates.
            Update cost per day for each drug and subtract the change in member payments last. Utilization is allocated by prior product cost.
            Displayed values may differ by rounding.</p>
          <p>Each category has its own starting mix. Use All drugs for the plan-wide split between utilization and drug mix.
            Percentage points use the whole plan’s prior net PMPM as the denominator.</p>
        </details>
        {scope!=="All" && <a href={claim("type",scope,p.endMonth)}>Inspect {p.endMonth} claims →</a>}
      </div>
    </div>}
  </div>;
}

const reviews=[
  ["GLP-1 therapies",["glp1"]],
  ["Biosimilars",["biosimilar"]],
  ["High-cost therapies",["specialty"]],
  ["Formulary & pricing",["other","generic","network","contract"]],
] as const;
export function OpportunityShelf({period,selected,choose}:{period:Comparison;selected?:string;choose?:(id:string)=>void}) {
  const {portfolio,client}=period.history;
  return <div className="plan-review" id="annual-offers">
    <div className="pr-heading">
      <h2><span>03</span> What could we change?</h2>
      <a href={"/solutions?client="+client}>Build portfolio →</a>
    </div>
    <div className="pr-opps">
      <div><b>Modeled opportunities · Full year 2024</b>
        <p>Fictional offers applied to eligible fills at full adoption, before program costs. Each fill counts once. These estimates stay fixed when the reporting period changes.{period.history.audit && " Fills with pricing exceptions are excluded."}</p>
      </div>
      <div className="pr-options">
        {reviews.map(([group,ids])=>{
          const available=ids.flatMap(id=>portfolio.items.filter(i=>i.id===id));
          return available.length>0 && <div key={group}><small>{group}</small>
            {available.map(item=>{
              const id=item.id as keyof typeof offers;
              const content=<><span>{offers[id].name}</span><b>{summaryMoney(item.saving/100)} ›</b></>;
              return choose?<button key={id} type="button" data-offer={id} aria-pressed={selected===id} onClick={()=>choose(id)}>{content}</button>:
                <a key={id} data-offer={id} href={"/solutions?opp="+id+"&client="+client}>{content}</a>;
            })}
          </div>;
        })}
      </div>
    </div>
  </div>;
}
