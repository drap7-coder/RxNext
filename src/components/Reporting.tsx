"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { ReportingHistory } from "@/lib/employer";
import { compare, modes, monthLabel, monthNames, selection, type Comparison, type Mode, type Selection } from "@/lib/periods";
import { money, pct, summaryMoney } from "@/lib/format";
import { Change } from "./Change";
import "./reporting.css";

const notify = "rxnext-period";
const fallback = new Map<string,string>();
function subscribe(fn:()=>void) {
  window.addEventListener(notify, fn);
  return ()=>window.removeEventListener(notify,fn);
}
const server = () => "";
export function usePeriod(report?: ReportingHistory) {
  const key = "rxnext-period-v1-" + (report?.control ? "control" : "summit");
  const raw = useSyncExternalStore(subscribe, () => {
    try { return fallback.get(key) ?? sessionStorage.getItem(key) ?? ""; }
    catch { return fallback.get(key) ?? ""; }
  }, server);
  const period = useMemo(()=>report && compare(report,selection(raw)),[report,raw]);
  function update({mode,start,end}:Selection) {
    const next = [mode,start,end].join("/");
    try { sessionStorage.setItem(key,next); fallback.delete(key); }
    catch { fallback.set(key,next); }
    window.dispatchEvent(new Event(notify));
  }
  return { period, update };
}

type Props = {period:Comparison; update:(next:Selection)=>void};
const count = (n:number) => n.toLocaleString("en-US");
const measures = ["Net plan cost", "Net PMPM", "Net fills", "Members with fills"];
type Figures = Pick<ReportingHistory["current"],"net"|"lives"|"fills"|"users">;
const figures = (m:Figures) => [m.net/100, m.net/m.lives/100, m.fills, m.users];
const format = (n:number, i:number) => i===0 ? summaryMoney(n) : i===1 ? money(n,2) : count(n);
const destinations = ["financials","financials","utilization","utilization"];

export function Scorecard({period}:Pick<Props,"period">) {
  const {history:{current,prior}, mix, priorLabel, currentLabel, length} = period;
  const before = figures(prior);
  const stats = [
    ["Active lives / month",count(current.lives/length),"utilization"],
    ["Net cost / fill",money(current.net/current.fills/100,2),"financials"],
    ["Generic fill rate¹",pct(current.generic/current.traditional),"drugmix"],
    ["Specialty cost share",pct((mix.breakdown.type.Specialty?.net??0)/current.net),"drugmix"],
  ];
  return <section className="rx-score" aria-label="Key metrics" aria-live="polite">
    <div className="rx-main">
      {figures(current).map((value,i)=>
        <a key={i} href={"/reports#"+destinations[i]} title={measures[i]+" · "+currentLabel+" · "+(i===0?money(value,2):format(value,i))}>
          <span>{measures[i]} <i aria-hidden="true">↗</i></span>
          <strong>{format(value,i)}</strong>
          <div><Change format="percent" value={100*(value/before[i]-1)} /> <span>vs {format(before[i],i)}</span></div>
        </a>)}
    </div>
    <div className="rx-sub">{stats.map(([label,value,tab])=>
      <a key={label} href={"/reports#"+tab}><span>{label}</span><b>{value}</b></a>)}</div>
    <div className="rx-foot">Change vs {priorLabel} · PMPM is cost per member per month · ¹ Non-specialty fills only</div>
  </section>;
}

function Rolling({period,update}:Props) {
  const [metric,setMetric] = useState(0);
  const {rolling,settings} = period;
  const data = rolling.map(m=>figures(m)[metric]);
  const min = Math.min(...data), max = Math.max(...data);
  const y = (v:number) => min===max ? 50 : 87-74*(v-min)/(max-min);
  const chosen = settings.end+1;
  const label = (i:number) => monthLabel(rolling[i].month)+" · "+format(data[i],metric);
  const line = data.map((v,i)=>(i?"L":"M")+i*100+" "+y(v)).join(" ");
  return <div className="rx-roll">
    <div className="rx-line">
      <label>Trailing 12 months <select aria-label="Rolling metric" value={metric} onChange={e=>setMetric(+e.target.value)}>
        {measures.map((name,i)=><option value={i} key={name}>{name}</option>)}</select></label>
      <b aria-live="polite">Through {label(chosen)}</b>
    </div>
    <div className="rx-plot" aria-label="12-month totals by end month">
      <svg viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="rollingFill" x2="0" y2="1"><stop stopColor="#2c71df" stopOpacity=".2"/><stop offset="1" stopColor="#2c71df" stopOpacity=".025"/></linearGradient></defs>
        <path d={line+" V100 H0 Z"} fill="url(#rollingFill)"/>
        <path d={line} stroke="#2862d7" strokeWidth="2.5" vectorEffect="non-scaling-stroke" fill="none"/>
      </svg>
      {rolling.map((m,i)=><button key={m.month} disabled={!i} aria-pressed={chosen===i}
        title={label(i)} aria-label={(i?"Through ":"Base ")+label(i)}
        style={{left:i*100/12+"%"}} onClick={()=>update({...settings,end:i-1})}>
        <i style={{top:y(data[i])+"%"}}/><span>{i%12 ? monthNames[i-1] : "Dec ’"+m.month.slice(2,4)}</span>
      </button>)}
    </div>
    <div className="rx-caption">Each point covers 12 months. Select a 2024 end month to update the comparison.
</div>
  </div>;
}

export function PeriodPicker({period,update,children}:Props & {children?:React.ReactNode}) {
  const {settings:{mode,start,end},caption} = period;
  const choices = monthNames.map((m,i)=><option key={m} value={i}>{m} 2024</option>);
  return <div className="rx-period">
    <div className="rx-line">
      <div role="group" aria-label="Reporting period" className="rx-modes">
        {(Object.keys(modes) as Mode[]).map(id=><button key={id} aria-pressed={mode===id}
          onClick={()=>{if(mode!==id)update({mode:id,start:id==="custom"?9:0,end:11})}}>{modes[id]}</button>)}
      </div>
      {mode!=="annual" && <div className="rx-dates">
        {mode==="custom" && <label>From <select aria-label="From" value={start} onChange={e=>update({mode,start:+e.target.value,end:Math.max(end,+e.target.value)})}>{choices}</select></label>}
        <label>Through <select aria-label="Through" value={end} onChange={e=>update({mode,start:Math.min(start,+e.target.value),end:+e.target.value})}>{choices}</select></label>
      </div>}
      <strong className="rx-comparison" aria-live="polite">{caption}</strong>
    </div>
    {period.overlap>0 && <div className="rx-caption rx-overlap">Compared with the first complete year. The periods share {period.overlap} {period.overlap===1?"month":"months"}.</div>}
    {children}
    {mode==="rolling" && <Rolling period={period} update={update}/>}
  </div>;
}
