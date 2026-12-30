import {useState} from "react";
import type {ReportingHistory, Group} from "@/lib/employer";
import {money,changeDisplay,compactMoney} from "@/lib/format";
import {economics,decision,steps,type Case} from "@/lib/studio";
import {Change} from "./Change";
import {changeClass, netResult} from "@/lib/metric-tone";
import "./review-charts.css";

const labels="Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

export function DriverMonths({driver,name,months}:{driver:Group;name:string;months:ReportingHistory["months"]}){
  const deltas=months.slice(12).map((m,i)=>(m[driver]-months[i][driver])/100);
  const max=Math.max(...deltas.map(Math.abs));
  const high=Math.max(0,...deltas);
  const range=high-Math.min(0,...deltas)||1;
  const zero=high/range*100;
  const [picked,pick]=useState<number|null>(null);
  const index=picked??deltas.findIndex(n=>Math.abs(n)===max);
  const i=Math.max(0,index);
  return <div className="review-chart month-story">
    <div>
      <small>{name} · {driver==="rebate"?"Unpaid credits":"Cost after earned rebates"}</small>
      <div aria-live="polite">
        <h2>{labels[i]} 2024 · {money(months[i+12][driver]/100)}</h2>
        <p><Change as="strong" value={deltas[i]} /> vs {labels[i]} 2023 · <b>{money(months[i][driver]/100)}</b></p>
      </div>
      {driver==="rebate" && !months[i+12].rebate ? <a href="/reports?driver=rebate#contract">Review rebate terms →</a> : <a href={"/reports?driver="+driver+"&month="+months[i+12].month+"#ledger"}>Open {labels[i]} claims →</a>}
    </div>
    <div>
      <small>Cost change vs same month in 2023</small>
      <div className="driver-months">{deltas.map((n,k)=>
        <button key={k} aria-label={labels[k]+" · "+changeDisplay(n).label} aria-pressed={i===k} onClick={()=>pick(k)}>
          <span style={{background:"none"}}>
            <i style={{height:1,top:zero+"%",background:"#a6bddb",left:0,width:"100%"}}/>
            {n !== 0 && <i style={{height:Math.abs(n)*100/range+"%",top:(zero-Math.max(0,n)*100/range)+"%",background:i===k?"#111827":"#adbbcf"}}/>}
          </span>
          {labels[k]}
        </button>)}</div>
    </div>
  </div>
}

const prompts=["Check the baseline and eligibility rules.","Confirm the scope and agree on success measures.","Track participation and implementation costs.","Compare results with the agreed baseline."];
type CaseProps={annual:number;record:Case;update:(patch:Partial<Case>)=>void};
export function Roadmap({annual,record,update,brief}:CaseProps & {brief:()=>void}){
  const {gross,net}=economics(annual,record);
  const modeled=netResult(net);
  const scale=Math.max(gross,record.cost,1);
  return <div className="review-chart night roadmap">
    <div><small>{record.owner || "Unassigned"} · {record.due || "Set a review date"}</small>
      <h2>{steps[record.stage]}</h2><p>{prompts[record.stage]}</p>
      <div className="review-steps">{steps.map((s,i)=>
        <button key={s} aria-pressed={record.stage===i} onClick={()=>update({stage:i})}>
          <b>{record.stage>i?"✓":i+1}</b>{s}</button>)}</div>
    </div>
    <div><small>Full attainment · {record.candidate}</small>
      <h2 aria-live="polite"><span className={modeled.className}>{modeled.summary}</span></h2>
      {[gross,record.cost].map((v,i)=><div className="review-track" key={i}>{i?"Program costs":"Gross savings"}<strong>{money(v)}</strong>
        <span><i style={{width:100*v/scale+"%",background:i?"#ffc27a":"#6ae6cf"}}/></span></div>)}
      <button className="review-next" onClick={brief}>Preview client brief →</button>
    </div>
  </div>
}

export function Sensitivity({annual,record,update}:CaseProps){
  const {gross,simulated}=economics(annual,record);
  const attained=netResult(simulated);
  const threshold=decision(annual,record).attainment;
  const max=Math.max(1,record.cost,gross-record.cost);
  const points=Array.from(new Set([0,25,50,75,100,record.progress])).sort((a,b)=>a-b);
  return <div className="review-chart sensitivity">
    <div><small>Year one · {attained.label}</small>
      <h2 aria-live="polite"><span className={attained.className}>{attained.amount}</span> at {record.progress}%</h2>
      <p>{!record.cost?"No program cost to recover.":threshold===null?"Even full attainment falls short of program costs.":"At least "+threshold+"% of modeled gross savings covers program costs."}</p>
      <label>Test attainment · updates this plan
        <input aria-label="Brief attainment" type="range" min="0" max="100" value={record.progress} onChange={e=>update({progress:Number(e.target.value)})}/></label>
    </div>
    <div><small>Net after {money(record.cost)} in costs</small>
      <div className="driver-months">{points.map(p=>{
        const n=economics(annual,{...record,progress:p}).simulated;
        return <button key={p} aria-pressed={p===record.progress} title={netResult(n).summary} aria-label={p+"% attainment, "+netResult(n).summary} onClick={()=>update({progress:p})}>
          <span>{Math.abs(n)>=0.5 && <i className={changeClass(n,0)} style={{height:Math.abs(n)*48/max+"%",[n<0?"top":"bottom"]:"50%",background:"currentColor"}}/>}</span>{p}%
        </button>
      })}</div>
    </div>
  </div>
}

type Option={id:string;name:string;fit:number;score:number;hint:string};
export function Shortlist({options,selected,choose,review}:{options:Option[];selected?:string;choose:(id:string)=>void;review:()=>void}){
  const [metric,set]=useState<"fit"|"score">("fit");
  const top=[...options].sort((a,b)=>b[metric]-a[metric]).slice(0,5);
  const current=options.find(o=>o.id===selected);
  if(!top.length)return null;
  return <div className="review-chart night shortlist">
    <div><small>Illustrative comparison · Out of 100</small>
      <h2>{current?.name??"Choose a match"}</h2>
      {current&&<><p>{current.hint}</p>
        <p>Fit {current.fit} / 100　·　Tag match {current.score} / 100</p>
        <button className="review-next" onClick={review}>Review evidence →</button></>}
    </div>
    <div><div className="review-sort">{(["fit","score"] as const).map(k=>
      <button key={k} aria-pressed={k===metric} onClick={()=>set(k)}>{k==="fit"?"Best fit":"Tag match"}</button>)}</div>
      {top.map(o=><button className="comparison" key={o.id} onClick={()=>choose(o.id)} aria-pressed={o.id===selected}>
        {o.name}<span><i style={{width:o[metric]+"%"}}/></span><b>{o[metric]}</b></button>)}
    </div>
  </div>
}

export function Portfolio({items,open}:{items:{id:string;driver:string;annual:number}[];open:(id:string)=>void}){
  const [yearly,set]=useState(true);
  const total=items.reduce((s,x)=>s+x.annual,0);
  const fmt=(n:number)=>compactMoney(n/(yearly?1:12));
  return <div className="review-chart night">
    <div><small>Review exposure · {yearly?"annual":"monthly"}</small><h2>{fmt(total)}</h2>
      <p>Select a review. Exposure includes positive changes eligible for modeling. Savings depend on adoption, impact and fees.</p>
      <div className="review-sort">{[true,false].map(y=><button key={String(y)} aria-pressed={yearly===y} onClick={()=>set(y)}>{y?"Annual":"Monthly"}</button>)}</div>
    </div>
    <div>{items.map(o=><button key={o.id} className="comparison" onClick={()=>open(o.id)}>
      {o.driver}<span><i style={{width:100*o.annual/(total||1)+"%"}}/></span><b>{fmt(o.annual)} ↗</b></button>)}</div>
  </div>
}
