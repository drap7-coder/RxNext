import {useState} from "react";
import {mix,oldMix} from "@/lib/validation";
import {months,current} from "@/lib/employer";
import {pct,compactMoney,money,roundedChange} from "@/lib/format";
import type {Inspect} from "./MixReport";

const count=(n:number)=>n.toLocaleString("en-US");
const spend=(n:number)=>compactMoney(n/100);
const colors=["#71ebce","#87b6ff","#ffca84"];
type Metric="net"|"fills";
function Toggle({metric,set}:{metric:Metric;set:(m:Metric)=>void}){
  return <div className="viz-toggle">{(["net","fills"] as const).map(m=>
    <button key={m} aria-pressed={metric===m} onClick={()=>set(m)}>{m==="net"?"Net cost":"Fills"}</button>)}</div>
}

export function Composition({inspect}:{inspect:Inspect}){
  const [metric,set]=useState<Metric>("net");
  const [index,pick]=useState(2);
  const rows=Object.entries(mix.breakdown.type);
  const [name,r]=rows[index];
  const stops=rows.map(([,row],i)=>{
    const start=rows.slice(0,i).reduce((s,[,v])=>s+v[metric],0);
    return colors[i]+" "+pct(start/current[metric])+" "+pct((start+row[metric])/current[metric]);
  });
  return <div className="viz composition">
    <div><small>2024 · Drug mix</small><h2>{name} represents {pct(r.net/current.net)} of cost and {pct(r.fills/current.fills)} of fills</h2>
      <p>{spend(r.net)} across {count(r.fills)} fills · {money(r.net/r.fills/100,2)} per fill</p>
      <button onClick={()=>inspect("type",name,r.month)}>See {r.month} claims →</button></div>
    <div className="viz-donut" style={{background:"conic-gradient("+stops.join(",")+")"}}><div>{pct(r[metric]/current[metric])}<small>{name} · {metric==="net"?"cost":"fills"}</small></div></div>
    <div><Toggle metric={metric} set={set}/>{rows.map(([label,row],i)=>
      <button className="viz-row" key={label} onClick={()=>pick(i)} aria-pressed={i===index}>
        <i style={{background:colors[i]}}/>{label}<b>{metric==="net"?spend(row.net):count(row.fills)}</b></button>)}</div>
  </div>
}

export function Channels({inspect}:{inspect:Inspect}){
  const rows=Object.entries(mix.breakdown.lane);
  const [index,pick]=useState(3);
  const [name,r]=rows[index];
  return <div className="viz">
    <div><small>2024 · Channel comparison</small><h2>{name} accounts for {pct(r.fills/current.fills)} of fills</h2>
    <p>{spend(r.net)} net · {money(r.net/r.fills/100,2)} per fill<br/>{count(r.fills)} fills averaging {(r.days/r.fills).toFixed(1)} days of supply</p>
    <button onClick={()=>inspect("lane",name,r.month)}>See {r.month} claims →</button></div>
    <div><small>Share of total · <em>Fills</em> / Net cost</small>
      {rows.map(([label,row],i)=><button className="viz-row channels" key={label} onClick={()=>pick(i)} aria-pressed={index===i}>
        {label}<span>{(["fills","net"] as const).map(k=><span key={k}><i style={{width:pct(row[k]/current[k])}}/></span>)}</span>
        <b><em>{pct(row.fills/current.fills)}</em><br/>{pct(row.net/current.net)}</b></button>)}</div>
  </div>
}

export function Classes({inspect}:{inspect:Inspect}){
  const [metric,set]=useState<Metric>("net");
  const [index,pick]=useState(0);
  const rows=Object.entries(mix.breakdown.class).sort((a,b)=>b[1][metric]-a[1][metric]).slice(0,6);
  const [name,r]=rows[index];
  const prior=oldMix.breakdown.class as Record<string,{net:number;fills:number}>;
  const max=Math.max(...rows.flatMap(([label,row])=>[row[metric],prior[label]?.[metric]??0]));
  const fmt=metric==="net"?spend:count;
  const change=r[metric]-(prior[name]?.[metric]??0);
  return <div className="viz">
    <div><small>Top six classes · 2024</small><h2>{name} · {fmt(r[metric])}</h2>
      <p>{metric==="net"?roundedChange(change/100):(change>0?"+":"")+count(change)+" fills"} vs 2023 · {money(r.net/r.fills/100,2)} per fill</p>
      <Toggle metric={metric} set={m=>{set(m);pick(0)}}/>
      <button onClick={()=>inspect("class",name,r.month)}>See {r.month} claims →</button></div>
    <div><small>○ 2023　 <em>● 2024</em> · {metric==="net"?"Net cost":"Fills"}</small>
      {rows.map(([label,row],i)=>{
        const before=prior[label]?.[metric]??0;
        return <button className="viz-row class-line" key={label} aria-pressed={index===i} onClick={()=>pick(i)}
          title={"2023 · "+fmt(before)+" / 2024 · "+fmt(row[metric])}>
          {label}<span><i style={{left:pct(before/max)}}/><i style={{left:pct(row[metric]/max)}}/></span><b>{fmt(row[metric])}</b></button>
      })}</div>
  </div>
}

export function Calendar({month,choose}:{month:string;choose:(m:string)=>void}){
  const [key,set]=useState<"net"|"fills"|"rejects">("net");
  const data=months.map(m=>m[key]);
  const lo=Math.min(...data),hi=Math.max(...data);
  const fmt=key==="net"?spend:count;
  const idx=months.findIndex(m=>m.month===month);
  return <div className="viz calendar">
    <div><small>All claims · Before filters</small><h2>{month} · {fmt(data[idx])}</h2>
      <div className="viz-toggle">{(["net","fills","rejects"] as const).map(k=>
        <button key={k} aria-pressed={key===k} onClick={()=>set(k)}>{k==="net"?"Net cost":k==="fills"?"Fills":"Rejections"}</button>)}</div>
      <p>Choose a month to update the claims below. Your filters stay applied.</p></div>
    <div>{[2023,2024].map((y,i)=><div key={y}><small>{y}</small><div className="month-grid">
      {months.slice(i*12,i*12+12).map((m,j)=><button key={m.month} title={fmt(m[key])} aria-label={m.month+" · "+fmt(m[key])}
        aria-pressed={m.month===month} onClick={()=>choose(m.month)}
        style={{background:"rgba(85,235,207,"+(.1+.85*(m[key]-lo)/(hi-lo||1))+")",color:m[key]>lo+.43*(hi-lo)?"#071936":"white"}}>
        {"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[j]}</button>)}</div></div>)}
      <small>Low {fmt(lo)} <span className="heat-key"/> High {fmt(hi)}</small></div>
  </div>
}
