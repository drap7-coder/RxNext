import {drugTypeName,categories} from "@/lib/plan-review";
import {useState} from "react";
import {useReport} from "./ReportContext";
import {pct,compactMoney,money} from "@/lib/format";
import {Change} from "./Change";
import type {Inspect} from "./MixReport";

const count=(n:number)=>n.toLocaleString("en-US");
const spend=(n:number)=>compactMoney(n/100);
const colors=["#71ebce","#87b6ff","#baa4ff"];
type Metric="net"|"fills";
function Toggle({metric,set}:{metric:Metric;set:(m:Metric)=>void}){
  return <div className="viz-toggle">{(["net","fills"] as const).map(m=>
    <button key={m} aria-pressed={metric===m} onClick={()=>set(m)}>{m==="net"?"Net cost":"Fills"}</button>)}</div>
}

export function Composition({inspect}:{inspect:Inspect}){
  const {mix,currentLabel,history:{current}}=useReport();
  const [metric,set]=useState<Metric>("net");
  const rows=categories.flatMap(id=>{
    const row=mix.breakdown.type[id];
    return row ? [[id,row] as const] : [];
  });
  const [index,pick]=useState(Math.min(2,rows.length-1));
  const [name,r]=rows[index];
  const palette=rows.map(([id])=>colors[categories.indexOf(id)]);
  const stops=rows.map(([,row],i)=>{
    const start=rows.slice(0,i).reduce((s,[,v])=>s+v[metric],0);
    return palette[i]+" "+pct(start/current[metric])+" "+pct((start+row[metric])/current[metric]);
  });
  return <div className="viz composition">
    <div><small>{currentLabel} · Drug mix</small><h2>{drugTypeName(name)} represents {pct(r.net/current.net)} of cost and {pct(r.fills/current.fills)} of fills</h2>
      <p>{spend(r.net)} across {count(r.fills)} fills · {money(r.net/r.fills/100,2)} per fill</p>
      <button onClick={()=>inspect("type",name,r.month)}>See {r.month} claims →</button></div>
    <div className="viz-donut" style={{background:rows.length===1 ? palette[0] : "conic-gradient("+stops.join(",")+")"}}><div>{pct(r[metric]/current[metric])}<small>{drugTypeName(name)} · {metric==="net"?"cost":"fills"}</small></div></div>
    <div><Toggle metric={metric} set={set}/>{rows.map(([label,row],i)=>
      <button className="viz-row" key={label} onClick={()=>pick(i)} aria-pressed={i===index}>
        <i style={{background:palette[i]}}/>{drugTypeName(label)}<b>{metric==="net"?spend(row.net):count(row.fills)}</b></button>)}</div>
  </div>
}

export function Channels({inspect}:{inspect:Inspect}){
  const {mix,currentLabel,history:{current}}=useReport();
  const rows=Object.entries(mix.breakdown.lane);
  const [index,pick]=useState(Math.min(3,rows.length-1));
  const [name,r]=rows[index];
  return <div className="viz">
    <div><small>{currentLabel} · Channel comparison</small><h2>{name} accounts for {pct(r.fills/current.fills)} of fills</h2>
    <p>{spend(r.net)} net · {money(r.net/r.fills/100,2)} per fill<br/>{count(r.fills)} fills averaging {(r.days/r.fills).toFixed(1)} days of supply</p>
    <button onClick={()=>inspect("lane",name,r.month)}>See {r.month} claims →</button></div>
    <div><small>Share of total · <em>Fills</em> / Net cost</small>
      {rows.map(([label,row],i)=><button className="viz-row channels" key={label} onClick={()=>pick(i)} aria-pressed={index===i}>
        {label}<span>{(["fills","net"] as const).map(k=><span key={k}><i style={{width:pct(row[k]/current[k])}}/></span>)}</span>
        <b><em>{pct(row.fills/current.fills)}</em><br/>{pct(row.net/current.net)}</b></button>)}</div>
  </div>
}

export function Classes({inspect}:{inspect:Inspect}){
  const {mix,oldMix,currentLabel,priorLabel}=useReport();
  const [metric,set]=useState<Metric>("net");
  const [index,pick]=useState(0);
  const rows=Object.entries(mix.breakdown.class).sort((a,b)=>b[1][metric]-a[1][metric]).slice(0,6);
  const [name,r]=rows[index];
  const prior=oldMix.breakdown.class as Record<string,{net:number;fills:number}>;
  const max=Math.max(...rows.flatMap(([label,row])=>[row[metric],prior[label]?.[metric]??0]));
  const fmt=metric==="net"?spend:count;
  const change=r[metric]-(prior[name]?.[metric]??0);
  return <div className="viz">
    <div><small>{rows.length === 1 ? "Therapeutic class" : "Top six classes"} · {currentLabel}</small><h2>{name} · {fmt(r[metric])}</h2>
      <p>{metric==="net"?<Change value={change/100} />:<><Change format="count" value={change} /> fills</>} vs {priorLabel} · {money(r.net/r.fills/100,2)} per fill</p>
      <Toggle metric={metric} set={m=>{set(m);pick(0)}}/>
      <button onClick={()=>inspect("class",name,r.month)}>See {r.month} claims →</button></div>
    <div><small>○ {priorLabel}　 <em>● {currentLabel}</em> · {metric==="net"?"Net cost":"Fills"}</small>
      {rows.map(([label,row],i)=>{
        const before=prior[label]?.[metric]??0;
        return <button className="viz-row class-line" key={label} aria-pressed={index===i} onClick={()=>pick(i)}
          title={priorLabel+" · "+fmt(before)+" / "+currentLabel+" · "+fmt(row[metric])}>
          {label}<span><i style={{left:pct(before/max)}}/><i style={{left:pct(row[metric]/max)}}/></span><b>{fmt(row[metric])}</b></button>
      })}</div>
  </div>
}

const monthNames = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const calendarMetrics = {net:"Net cost", fills:"Fills", rejects:"Rejections"};

export function Calendar({month,choose}:{month:string;choose:(m:string)=>void}){
  const {history:{months}}=useReport();
  const [key,set] = useState<keyof typeof calendarMetrics>("net");
  const data = months.map(m => m[key]);
  const lo = Math.min(...data), hi = Math.max(...data);
  const fmt = key === "net" ? spend : count;
  const exact = (n:number) => key === "net" ? money(n/100,2) : count(n);
  const idx = months.findIndex(m => m.month === month);

  return <section className="calendar" aria-label="Monthly claims">
    <div className="rank-heading">
      <div aria-live="polite">
        <small>All claims before filters · {calendarMetrics[key]}</small>
        <h2>{monthNames[idx%12]} {month.slice(0,4)} · {exact(data[idx])}</h2>
        {idx >= 12 && <p>
          <Change as="strong" format={key==="net"?"money":"count"} digits={key==="net"?2:0}
            value={(data[idx]-data[idx-12])/(key==="net"?100:1)} /> vs {monthNames[idx%12]} 2023 · <b>{exact(data[idx-12])}</b>
        </p>}
      </div>
      <div className="viz-toggle" role="group" aria-label="Monthly claims measure">
        {(Object.keys(calendarMetrics) as (keyof typeof calendarMetrics)[]).map(k=>
          <button key={k} aria-pressed={key===k} onClick={()=>set(k)}>{calendarMetrics[k]}</button>)}
      </div>
    </div>
    {[2023,2024].map((year,i)=><div key={year}>
      <small>{year}{i===1 && " · Change vs same month in 2023"}</small>
      <div className="month-grid">
        {months.slice(i*12,i*12+12).map((m,j)=>
          <button key={m.month} title={exact(m[key])} aria-pressed={m.month===month} onClick={()=>choose(m.month)}
            style={{background:"rgba(68,126,210,"+(.035+.15*(m[key]-lo)/(hi-lo||1))+")"}}>
            {monthNames[j]} {year}
            <b>{fmt(m[key])}</b>
            {i===1 && data[j]>0 && <Change value={100*(m[key]/data[j]-1)} format="percent" />}
          </button>)}
      </div>
    </div>)}
    <small>Low {fmt(lo)} <span className="heat-key"/> High {fmt(hi)}</small>
    <p>Choose a month to see its claims. Filters apply to the table below.</p>
  </section>
}
