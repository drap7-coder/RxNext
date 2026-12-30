import { useEffect, useRef, useState } from "react";
import { money, summaryMoney } from "@/lib/format";
import { changeClass } from "@/lib/metric-tone";
import { historicalReviews, recommendations, steps, type Case } from "@/lib/studio";
import type { Portfolio } from "@/lib/portfolio";
import type { Selection } from "./usePortfolio";
import "./portfolio.css";

const usd = (cents:number) => summaryMoney(cents/100);
const num = (v:number) => v.toLocaleString("en-US");
export const portfolioPlan = "/?view=actions&driver=portfolio";
export const portfolioBrief = "/?view=brief&driver=portfolio";

export function reach(p: Portfolio) {
  if (p.members === undefined) return "Projection only · No claim counts";
  return num(p.fills)+" fills · "+num(p.members)+(p.members===1?" distinct member":" distinct members");
}

export function recommendation(p: Portfolio) {
  if (!p.selected.length) return "Choose opportunities for review";
  if (p.net <= 0) return "Revisit pricing before funding";
  if (p.losses) return "Review the loss-making offers before funding";
  return "Validate pricing and member access";
}

function Warning({p}:{p:Selection}) {
  return <>{p.failed && <p role="alert">Unable to save this selection. Check browser storage and retry.</p>}</>;
}

export function PortfolioSwitch({p,id}:{p:Selection;id:string}) {
  const picked = p.selected.some(r=>r.item.id===id);
  return <div className="pf-switch">
    <label><input type="checkbox" checked={picked} onChange={()=>p.toggle(id)}/> Include in portfolio</label>
    <span>{p.selected.length} selected · {usd(p.net)} modeled year-one net</span>
    <a href="/solutions">Edit selection</a>
    <a href={portfolioPlan}>Portfolio action plan →</a>
    <a href={portfolioBrief}>Portfolio brief →</a>
    <Warning p={p}/>
  </div>;
}

function Summary({p,planning=false}:{p:Selection;planning?:boolean}) {
  const n = p.selected.length;
  return <section className="pf-summary" aria-label="Selected portfolio" aria-live="polite">
    <div className="pf-lead">
      <div className="pf-ring" aria-hidden="true" style={{background:"conic-gradient(#41dfc7 "+(100*n/p.rows.length)+"%,#365478 0)"}}>
        <span>{n}<i> / {p.rows.length}</i></span>
      </div>
      <div>
        <small>{n} of {p.rows.length} selected · Modeled year-one net</small>
        <h2 title={money(p.net/100,2)} className={changeClass(p.net/100,0)}>{usd(p.net)}</h2>
        <div>{n ? reach(p) : "Choose an opportunity to start."}</div>
      </div>
    </div>
    <div className="pf-math">
      <div><span>{p.priced?"Annual gross potential":"Annual exposure"}</span><b>{usd(p.potential)}</b></div>
      <div><span>After adoption, pricing &amp; attainment</span><b>{usd(p.beforeCosts)}</b></div>
      <div><span>Less year-one costs</span><b>{usd(p.cost)}</b></div>
    </div>
    <div className="pf-ctas">
      {planning ? <a href="/solutions">Edit selection</a> : <a className="pf-primary" href={portfolioPlan}>Build action plan →</a>}
      <a className={planning?"pf-primary":""} href={portfolioBrief}>View client brief →</a>
    </div>
  </section>;
}

function Scope({p}:{p:Portfolio}) {
  return <div className="pf-scope">
    {p.priced && <span>Selected fills at full adoption · {usd(p.current)} → {usd(p.alternative)} before program costs</span>}
    {p.losses>0 && <b>{p.losses} selected {p.losses===1?"offer has":"offers have"} a modeled net loss.</b>}
  </div>;
}

export function PortfolioBuilder({p,open}:{p:Selection;open:(id:string)=>void}) {
  const [annual,setAnnual] = useState(true);
  const amount = (value:number) => usd(value/(annual?1:12));
  const ids = p.rows.map(r=>r.item.id);
  const lead = useRef<HTMLDivElement>(null);
  const [scrolled,setScrolled] = useState(false);
  useEffect(()=>{
    const observer = new IntersectionObserver(([entry])=>setScrolled(!entry.isIntersecting && entry.boundingClientRect.top<0));
    if (lead.current) observer.observe(lead.current);
    return ()=>observer.disconnect();
  },[]);
  return <section className="pf">
    <div ref={lead}><Summary p={p}/></div>
    {scrolled && <div className="pf-running">
      <div><b>{p.selected.length} selected</b> · <strong className={changeClass(p.net/100,0)}>{usd(p.net)}</strong> year-one net</div>
      <a href={portfolioPlan}>Plan →</a>
    </div>}
    <Scope p={p}/>
    <Warning p={p}/>
    <div className="pf-panel">
      <div className="pf-toolbar">
        <div>
          <h2>Choose opportunities</h2>
          <div className="pf-presets">
            {ids.length>2 && <button onClick={()=>p.select(ids.slice(0,2))}>Two largest</button>}
            <button onClick={()=>p.select(ids)}>Select all</button>
            <button onClick={()=>p.select([])}>Clear</button>
          </div>
        </div>
        <div className="pf-period">
          <span>Show rows by</span>
          <div className="review-sort">{[true,false].map(y=>
            <button key={String(y)} aria-pressed={annual===y} onClick={()=>setAnnual(y)}>{y?"Annual":"Monthly average"}</button>)}</div>
        </div>
      </div>
      <div className="pf-columns" aria-hidden="true">
        <span>Opportunity · highest {p.priced?"potential":"exposure"} first</span>
        <span>{p.priced?"Gross potential":"Exposure"}</span><span>Program costs</span><span>Modeled net</span>
      </div>
      {p.rows.map(({item,record,net,cost,potential,picked})=>
        <div key={item.id} className="pf-row" data-picked={picked}>
          <label>
            <input type="checkbox" checked={picked} aria-label={"Include "+item.name} onChange={()=>p.toggle(item.id)}/>
            <span><b>{item.name}</b>
              <em>{item.screen ? num(item.screen.fills)+" fills · "+num(item.screen.members)+(item.screen.members===1?" member":" members") : item.driver}</em>
              <i aria-hidden="true"><i style={{width:(100*potential/(p.rows[0].potential||1))+"%"}}/></i>
            </span>
          </label>
          <div title={money(potential/(annual?100:1200),2)}><small>{p.priced?"Potential":"Exposure"}</small>{amount(potential)}</div>
          <div title={money(cost/(annual?100:1200),2)}><small>Costs</small>{amount(cost)}</div>
          <div title={money(net/(annual?100:1200),2)} className={changeClass(net/(annual?100:1200),0)}><small>Modeled net</small>{amount(net)}</div>
          <button className="comparison" aria-label={"Inspect "+item.name} onClick={()=>open(item.id)}>Inspect ↗</button>
          <span className="pf-assignment">{record.owner || "Unassigned"} · {steps[record.stage]} · {record.due || "Date pending"}</span>
        </div>)}
      <div className="pf-all">
        <strong>All {ids.length} opportunities · Annual</strong>
        <span>{usd(p.available)} {p.priced?"gross potential":"exposure"} · {usd(p.allNet)} modeled net</span>
      </div>
    </div>
    <details className="pf-exact">
      <summary>Exact amounts for this selection</summary>
      <div>{p.priced?"Gross potential":"Exposure"} <b>{money(p.potential/100,2)}</b></div>
      <div>Before costs <b>{money(p.beforeCosts/100,2)}</b></div>
      <div>Year-one costs <b>{money(p.cost/100,2)}</b></div>
      <div>Year-one net <b>{money(p.net/100,2)}</b></div>
    </details>
    <p className="pf-note">{p.priced
      ? "A fill stays with its best eligible quote. Removing an offer excludes those fills. Members count once across the selection."
      : "Projected exposure uses positive cost changes. Clinical eligibility requires separate review."} Open an offer to inspect its assumptions. Selections and saved terms stay in this browser for this employer.</p>
  </section>;
}

type Edit = (id:string, patch:Partial<Case>)=>void;
export function PortfolioPlan({p,edit,open,message}:{p:Selection;edit:Edit;open:(id:string)=>void;message:string}) {
  return <section className="pf">
    <Summary p={p} planning/>
    <Scope p={p}/>
    <div className="pf-plan-heading"><h2>Who owns each action?</h2><span role="status">{message || "Changes save in this browser"}</span></div>
    {!p.selected.length && <a className="s-primary" href="/solutions">Choose opportunities →</a>}
    {p.selected.map(({item,record,net})=>
      <article key={item.id} className="pf-task" aria-label={item.name}>
        <div className="pf-task-head"><div>
          <small>{record.candidate}</small><h3>{item.name}</h3></div>
          <div><small>Year-one net</small><strong className={changeClass(net/100,0)}>{usd(net)}</strong></div>
        </div>
        <p>{(p.priced?historicalReviews:recommendations)[item.id][1]}</p>
        <div className="pf-edit">
          <label>Owner<input value={record.owner} onChange={e=>edit(item.id,{owner:e.target.value})}/></label>
          <label>Review date<input type="date" value={record.due} onChange={e=>edit(item.id,{due:e.target.value})}/></label>
          <label>Stage<select value={record.stage} onChange={e=>edit(item.id,{stage:Number(e.target.value)})}>
            {steps.map((s,i)=><option value={i} key={s}>{s}</option>)}</select></label>
        </div>
        <details>
          <summary>Assumptions and notes · {record.adoption}% adoption · {record.progress}% attainment</summary>
          <div className="pf-edit">
            {(["adoption","reduction","progress"] as const).map(k=>
              <label key={k}>{k==="adoption"?"Adoption":k==="progress"?"Attainment":p.priced?"Share of quote":"Reduction"} · {record[k]}%
                <input type="range" min={0} max={100} value={record[k]} onChange={e=>edit(item.id,{[k]:Number(e.target.value)})}/>
              </label>)}
          </div>
          <label>Decision notes<textarea value={record.notes} placeholder="Fictional details only" onChange={e=>edit(item.id,{notes:e.target.value})}/></label>
        </details>
        <div className="pf-minilinks">
          <button onClick={()=>open(item.id)}>Edit costs &amp; test scenarios →</button>
          <a href={"/solutions?opp="+item.id}>{p.priced?"Inspect priced fills":"Review vendors"} ↗</a>
        </div>
      </article>)}
    {p.selected.length>0 && <div className="pf-minilinks"><a href="/solutions">Change selection</a><a className="s-primary" href={portfolioBrief}>Create portfolio brief →</a></div>}
  </section>;
}

export function PortfolioBrief({p}:{p:Selection}) {
  if (!p.selected.length) return <div className="pf-empty"><h2>No opportunities selected</h2><a className="s-primary" href="/solutions">Choose opportunities →</a></div>;
  return <article className="client-paper pf-brief">
    <div className="paper-top">
      <small>{p.selected.length} of {p.rows.length} opportunities · {p.priced?"2024 synthetic claims":"Synthetic projection"}</small>
      <h2>{recommendation(p)}</h2>
      <p>{reach(p)}. {p.priced && "The selected offers would reduce plan cost from "+usd(p.current)+" to "+usd(p.alternative)+" at full adoption, before fees."}</p>
    </div>
    <div className="paper-metrics">
      <div><small>{p.priced?"Gross potential":"Annual exposure"}</small><strong>{usd(p.potential)}</strong></div>
      <div><small>Year-one costs</small><strong>{usd(p.cost)}</strong></div>
      <div><small>Modeled year-one net</small><strong className={changeClass(p.net/100,0)}>{usd(p.net)}</strong></div>
    </div>
    <p>After adoption, pricing and attainment, the model yields {usd(p.beforeCosts)} before costs. {p.losses>0 && "Review negative returns separately. "}Measured savings are unavailable.</p>
    {p.selected.map(({item,record,net,potential,cost})=>
      <section className="pf-brief-item" key={item.id}>
        <div className="pf-task-head"><h3>{item.name}</h3><strong className={changeClass(net/100,0)}>{usd(net)} net</strong></div>
        <b>{record.owner||"Owner needed"} · {steps[record.stage]} · {record.due||"Set a date"}</b>
        {p.potential>0 && <div className="pf-share"><i aria-hidden="true"><i style={{width:100*potential/p.potential+"%"}}/></i>
          {Math.round(100*potential/p.potential)}% of selected {p.priced?"potential":"exposure"}</div>}
        <p>{item.screen && num(item.screen.fills)+" fills · "+num(item.screen.members)+(item.screen.members===1?" member":" members")+" · "}
          {usd(potential)} {p.priced?"potential":"exposure"} · {usd(cost)} costs<br/>
          {record.adoption}% adoption × {record.reduction}% {p.priced?"of quoted savings":"reduction"} × {record.progress}% attainment</p>
        <p>{record.candidate!=="Pending diligence" && <b>{record.candidate} · </b>}
          {net<0 && <b>Renegotiate costs before funding. </b>}{(p.priced?historicalReviews:recommendations)[item.id][1]}</p>
        {record.notes && <p><b>Review notes · </b>{record.notes}</p>}
      </section>)}
    <div className="paper-source">
      <small>Basis of estimate</small>
      <p>{p.priced?"Each paid fill uses one winning quote after reversals. Member payments stay fixed. Members are counted once across the selection. ":"Based on projected spend changes. "}
        The model rounds amounts for display and deducts each program’s costs once. Validate prices, access and eligibility before launch.</p>
    </div>
    <div className="s-links"><a href={portfolioPlan}>← Edit action plan</a><a href="/solutions">Edit selection</a>
      <button className="s-primary" onClick={()=>window.print()}>Print client brief</button></div>
  </article>;
}
