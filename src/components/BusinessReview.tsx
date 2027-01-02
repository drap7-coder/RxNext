"use client";
import {useEffect,type ReactNode} from "react";
import type {DemoProjectionInputs} from "@/lib/claims";
import {annualContract,performanceReview,reviewNames,sections,type ReviewMode,type Topic} from "@/lib/business-review";
import {money,pct,summaryMoney} from "@/lib/format";
import {changeClass,netResult} from "@/lib/metric-tone";
import {monthLabel,type Comparison} from "@/lib/periods";
import {historicalReviews,recommendations,steps} from "@/lib/studio";
import type {Portfolio} from "@/lib/portfolio";
import {recommendation,reach} from "./Portfolio";
import {Change} from "./Change";
import "./business-review.css";

type Props={
  mode:ReviewMode; plan:DemoProjectionInputs; period?:Comparison; annual?:Comparison;
  portfolio:Portfolio; scope:string;
};
const usd=(cents:number)=>summaryMoney(cents/100);
const count=(n:number)=>n.toLocaleString("en-US");
const colors=["#178982","#3566d7","#7760c7"];
const number=(n:number)=>String(n+1).padStart(2,"0");
type Slide={headline:ReactNode; body:ReactNode; note:string; basis?:string};

export function ReviewSelect({mode,change}:{mode:ReviewMode;change:(m:ReviewMode)=>void}) {
  return <select className="br-select" aria-label="Presentation type" value={mode}
    onChange={e=>change(e.target.value as ReviewMode)}>
    {Object.entries(reviewNames).map(([key,label])=><option key={key} value={key}>{label} · {sections[key as ReviewMode].length} slides</option>)}
  </select>;
}

function Stats({items}:{items:[string,ReactNode,ReactNode?][]}) {
  return <div className="br-stats">{items.map(([label,val,hint])=><div key={label}>
    <span>{label}</span><b>{val}</b>{hint && <span>{hint}</span>}
  </div>)}</div>;
}
function Row({name,amount,share,color,hint}:{name:string;amount:ReactNode;share:number;color?:string;hint?:ReactNode}){
  return <div className="br-row">
    <div><b>{name}</b><strong>{amount}</strong>{hint && <span>{hint}</span>}</div>
    <i aria-hidden="true"><i style={{width:100*Math.min(1,Math.abs(share))+"%",background:color}}/></i>
  </div>;
}
function Monthly({p}:{p:Comparison}){
  const high=Math.max(...p.months.map(m=>m.net));
  return <div className="br-monthly">
    <div>Monthly net plan cost <span>{p.priorLabel}</span><span>{p.currentLabel}</span></div>
    <div className="br-bars">{p.months.slice(p.length).map((m,i)=><div key={m.month}>
      <div>{[p.months[i],m].map((a,k)=><i key={k} style={{height:100*a.net/high+"%"}}
        aria-label={monthLabel(a.month)+" "+usd(a.net)} title={monthLabel(a.month)+" · "+money(a.net/100)}/>)}</div>
      {monthLabel(m.month).slice(0,3)}
    </div>)}</div>
  </div>;
}

function historical(topic:Topic,p:Comparison,annual:Comparison):Slide {
  const {cards,rows,analysis,classes}=performanceReview(p);
  const {current,prior}=p.history;
  const [pmpm,total,spec,glp]=cards;
  const lead=rows.reduce((a,b)=>a.after>=b.after?a:b);
  const driver=analysis.largest;
  switch(topic){
    case "Executive summary":return {
      headline:analysis.change===0 ? "Plan cost held steady at "+pmpm.current+" per member per month" :
        <>Net plan PMPM <Change value={pmpm.change??0} format="percent"/> · {driver.label} had the largest impact</>,
      body:<><div className="br-metrics">{cards.map(card=><div key={card.id} data-card={card.id}>
        <span>{card.label}</span><b>{card.current}</b>
        <div>vs {card.prior} {card.change===null ? <span>{card.before===card.after?"Flat":"New"}</span>:<Change value={card.change} format="percent"/>}</div>
      </div>)}</div><p>Arrows show relative change. Generic fill rate uses non-specialty fills. {p.overlap>0 && "The two windows share "+p.overlap+" months."}</p></>,
      note:"Lead with plan cost per member. Compare cost sharing and use before discussing individual therapies.",
    };
    case "Financial performance":return {
      headline:<>Net cost {analysis.change===0?"held steady":<>changed by <Change value={analysis.change/100} format="summary"/></>} across {count(current.eligible)} eligible {current.eligible===1?"member":"members"}</>,
      body:<><Stats items={[["Net plan cost",total.current,"vs "+total.prior],["Net plan PMPM",pmpm.current,"vs "+pmpm.prior],
        ["Member payments",usd(current.memberPaid),"vs "+usd(prior.memberPaid)]]}/><Monthly p={p}/>
        <p>Plan payments of {usd(current.plan)} plus {usd(current.admin)} in administration fees less {usd(current.earned)} in rebate credits. Figures are rounded.</p></>,
      note:"PMPM divides net plan cost by all eligible member-months. Check whether a single month accounts for the change.",
    };
    case "Drug mix":return {
      headline:lead.name+" accounted for "+pct(lead.share)+" of net spend",
      body:<><div className="br-mix">
        <svg viewBox="0 0 120 120" aria-hidden="true">{rows.map((r,i)=><circle key={r.id} cx="60" cy="60" r="49" fill="none"
          stroke={colors[i]} strokeWidth="15" pathLength={100} strokeDasharray={r.share*100+" 100"}
          strokeDashoffset={-100*rows.slice(0,i).reduce((s,x)=>s+x.share,0)} transform="rotate(-90 60 60)"/>)}
          <text x="60" y="60" textAnchor="middle">{total.current}</text><text x="60" y="73" textAnchor="middle">Net spend</text>
        </svg>
        <div>{rows.map((r,i)=><Row key={r.id} name={r.name} share={r.share} color={colors[i]} amount={usd(r.after)+" · "+pct(r.share)}
          hint={<Change value={r.delta/100} format="summary"/>}/>)}</div>
      </div><p>Each fill counts once. GLP-1s are included in non-specialty brand. Adalimumab is included in specialty.</p></>,
      note:"The amount at the right of each category shows the change from the comparison period. Distinguish the largest category from the fastest growing one.",
    };
    case "Trend drivers":return {
      headline:analysis.summary,
      body:<><div className="br-bridge">{analysis.effects.map(e=>{
        const width=driver.cents?50*Math.abs(e.cents/driver.cents):0;
        return <div key={e.label}><b>{e.label}</b><i aria-hidden="true"><i className={changeClass(e.cents)} style={{width:width+"%",left:(e.cents<0?50-width:50)+"%"}}/></i>
          <Change value={e.cents/100} format="summary"/><span><Change value={e.pmpm} format="money" digits={2}/> PMPM</span></div>;
      })}</div><p>Net change <Change value={analysis.change/100} format="summary"/>. Higher member payments reduce the plan’s share. Unit cost measures cost per day for the same products.</p></>,
      note:"The four effects add up before rounding. Utilization is measured in days supplied. Drug mix captures shifts in the products used.",
    };
    case "Clinical insights":return {
      headline:classes[0].name+" led therapy spending at "+usd(classes[0].net),
      body:<><Stats items={[["GLP-1 cost share",glp.current,"vs "+glp.prior],["GLP-1 users",count(current.glpUsers),"vs "+count(prior.glpUsers)],["Specialty cost share",spec.current,"vs "+spec.prior]]}/>
        {classes.slice(0,4).map(r=><Row key={r.name} name={r.name} amount={usd(r.net)} share={r.net/classes[0].net} hint={<Change value={r.delta/100} format="summary"/>}/>)}
        <p>Leading therapy groups by net plan cost. Claims alone cannot establish indication or clinical appropriateness.</p></>,
      note:"These therapy groups are already included in the spending figures. Ask which therapies warrant a clinical or access review.",
    };
    default:{
      const c=annualContract(annual);
      return {
        basis:"Full year 2024 · Base agreement",
        headline:c.audit?usd(c.variance)+" in excess plan cost across "+annual.history.exceptions.length+" claims":c.control?"The plan paid the full $1,000 per fill":c.short?usd(c.short)+" in additional annual rebate guarantees":"Credits met all four channel guarantees",
        body:<><Stats items={[["Rebate credits",usd(c.current.earned),c.control?"None in test agreement":c.terms.passThrough+"% pass-through"],
          ["Administration",usd(c.current.admin),money(c.terms.admin,2)+" per fill"],["Guarantee top-up",usd(c.short),c.audit?"Two active channels":c.control?"No guarantees":c.floors.filter(r=>!r.short).length+" of 4 floors met"]]}/>
          {c.rows.map(r=><Row key={r.id} name={r.name} amount={pct(r.effective)+" effective"} hint={r.discount+"% base"} share={r.effective}/>)}
          <p>{c.audit?usd(c.variance-c.rebateGap)+" in ingredient overcharges and "+usd(c.rebateGap)+" in missing credits. The corrected cost is "+money((c.current.net-c.variance)/100,2)+". Disputed fills are excluded from savings.":"Discounts from synthetic average wholesale price reflect channel, network and price limits. Annual top-ups are separate from claim credits."}</p></>,
        note:"Review the base agreement. Each channel minimum is tested separately. Saved contract scenarios are available in Analytics.",
      };
    }
  }
}

function projection(topic:Topic,plan:DemoProjectionInputs):Slide {
  const base=plan.annualSpend;
  const forecast=base*(1+plan.trendPercent/100);
  const share=plan.specialtySharePercent/100;
  const figures=<Stats items={[["Projected annual cost",summaryMoney(forecast),"vs "+summaryMoney(base)],
    ["Projected PMPM",money(forecast/12/plan.lives,2),"vs "+money(base/12/plan.lives,2)],["Covered lives",count(plan.lives)]]}/>;
  const note="This employer is a projection. Request claims, eligibility and contract data before assessing actual performance.";
  const message:Partial<Record<Topic,string>>={
    "Executive summary":"Projected annual plan cost of "+summaryMoney(forecast),
    "Financial performance":"Annual cost change of "+summaryMoney(forecast-base),
    "Drug mix":pct(share)+" specialty share assumed",
    "Trend drivers":"The scenario assumes "+plan.trendPercent+"% annual trend",
    "Clinical insights":"Clinical rankings require claim history",
    "Contract performance":"Contract validation requires an agreement",
  };
  return {headline:message[topic],note,body:<>{
    topic==="Drug mix"?<><Row name="Specialty" share={share} amount={pct(share)}/><Row name="Non-specialty" share={1-share} amount={pct(1-share)}/></>:
    topic==="Clinical insights"?<p>Review utilization, specialty concentration and GLP-1 use once pharmacy data is available.</p>:
    topic==="Contract performance"?<p>Confirm ingredient discounts, dispensing fees, rebate credits and guarantees with the benefit manager.</p>:figures
  }<p>Only annual projections are available for this employer. No observed claims, trend attribution or contract results are assumed.</p></>};
}

function opportunity(topic:Topic,p:Portfolio):Slide {
  const ranked=[...p.selected].sort((a,b)=>b.net-a.net);
  const basis=p.priced?"Full year 2024 · Modeled offers":"Annual projection · Modeled offers";
  if(!ranked.length) return {basis,headline:"No opportunities selected",body:<p>Choose opportunities in the portfolio to compare costs, savings and next steps.</p>,note:"Confirm the areas the client wants to evaluate."};
  const lead=ranked[0], result=netResult(p.net/100);
  const net=<span className={result.className}>{usd(p.net)}</span>;
  const stats=<Stats items={[[p.priced?"Gross potential":"Annual exposure",usd(p.potential)],["Program costs",usd(p.cost)],["Year-one net",net]]}/>;
  const high=Math.max(...ranked.map(r=>Math.abs(r.net)),1);
  const options=<div className="br-list">{ranked.map(r=><Row key={r.item.id} name={r.item.name} amount={<span className={changeClass(r.net/100,0)}>{usd(r.net)} net</span>}
    share={r.net/high} color={r.net<0?"#bb3345":"#16877e"} hint={usd(r.potential)+(p.priced?" potential":" exposure")}/>)}</div>;
  const actions=<div className="br-actions">{ranked.map(({item,record,net})=><div key={item.id}>
    <b>{item.name}</b><span>{record.owner||"Assign owner"}</span><span>{record.due||"Set date"}</span><strong>{net<0?"Revisit costs":steps[record.stage]}</strong>
  </div>)}</div>;
  const [,task,measure]=(p.priced?historicalReviews:recommendations)[lead.item.id];
  const rationale=p.losses?"Review any negative returns before funding. ":"";
  switch(topic){
    case "Savings opportunities":
    case "Selected opportunities":return {basis,headline:result.summary+" modeled for year one",
      body:<>{stats}{options}<p>{reach(p)}. Ranked by modeled net after adoption, pricing, attainment and costs. {rationale}Savings are hypothetical.</p></>,
      note:"Review the net amounts separately from the full-adoption estimates. Ask which offers warrant validation."};
    case "Opportunity summary":return {basis,headline:recommendation(p),body:<>{stats}<p>{ranked.length} selected · {reach(p)}. {rationale}Estimates depend on adoption and implementation costs.</p></>,
      note:"Confirm scope before discussing a potential return."};
    case "Annual comparison":return {basis,headline:usd(p.potential)+(p.priced?" potential at full adoption":" projected annual exposure"),
      body:p.priced?<><Row name="Eligible fills at current prices" share={1} amount={usd(p.current)}/>
        <Row name="Same fills at quoted prices" share={p.alternative/p.current} amount={usd(p.alternative)} color="#15837b"/>
        <p>{reach(p)}. Each fill receives one winning quote. Member payments are held constant.</p></>:<>{stats}<p>Based on the assumed annual cost change. No claim-level prices are available.</p></>,
      note:"This comparison is before implementation costs and participation assumptions."};
    case "Year-one economics":return {basis,headline:result.summary+" after program costs",body:<><Stats items={[
      ["Before costs",usd(p.beforeCosts)],["Program costs",usd(p.cost)],["Modeled net",net]]}/>
      {ranked.map(({record,item})=><Row key={item.id} name={item.name} share={record.adoption*record.reduction*record.progress/1e6}
        amount={record.adoption+"% adoption"} hint={record.reduction+(p.priced?"% of quote":"% reduction")+" · "+record.progress+"% attainment"}/>)}
      <p>Bars show the share of gross potential retained before program costs.</p></>,note:"Validate costs and assumptions before making any commitment."};
    case "Client decision":return {basis,headline:recommendation(p),
      body:<><Stats items={[["Lead opportunity",lead.item.name],["Review owner",lead.record.owner||"Assign owner"],["Next review",lead.record.due||"Set date"]]}/>
        <p><b>Decision requested</b> · {rationale}{task}</p><p><b>Measure success</b> · {measure}</p></>,
      note:"Agree on a validation step. The largest modeled return determines the first item to review."};
    default:return {basis,headline:topic==="Accountability"?"Confirm owners and review dates":recommendation(p),
      body:<>{actions}<p>{rationale}{lead.item.name} · {task}</p></>,
      note:"Confirm a specific decision, owner and follow-up date for each item. Review member access before implementation."};
  }
}

function reviewSlide(props:Props,index:number){
  const {period,annual,mode,plan,portfolio}=props;
  const topic=sections[mode][index];
  const slide=mode==="opportunities" || index>=6 ? opportunity(topic,portfolio) :
    period && annual ? historical(topic,period,annual) : projection(topic,plan);
  return {...slide,topic,basis:slide.basis??period?.caption??"Annual projection"};
}

function Panel({slide,index,deck=false}:{slide:ReturnType<typeof reviewSlide>;index:number;deck?:boolean}){
  const Title=deck?"h1":"h2";
  return <section className="br-panel" data-topic={slide.topic}>
    <div className="br-kicker"><b>{number(index)} &nbsp; {slide.topic}</b><span>{slide.basis}</span></div>
    <Title>{slide.headline}</Title>
    {slide.body}
  </section>;
}

export function ReviewBrief(props:Props){
  const {mode,plan}=props;
  const list=sections[mode];
  return <div className="br-brief">
    <div className="br-toolbar">
      <b>{reviewNames[mode]} · {list.length} sections</b>
      <button className="s-primary" onClick={()=>window.print()}>Print / PDF</button>
    </div>
    {list.map((topic,index)=>index%2===0 && <div className="br-sheet" key={topic}>
      <div className="br-mast"><b>{plan.planName}</b><span>RxNext · Synthetic · {reviewNames[mode]} · {index/2+1} / {list.length/2}</span></div>
      <Panel slide={reviewSlide(props,index)} index={index}/>
      <Panel slide={reviewSlide(props,index+1)} index={index+1}/>
    </div>)}
  </div>;
}

type DeckProps=Props & {changeScope:(id:string)=>void;selectedCount:number;index:number;setIndex:(n:number)=>void;changeMode:(m:ReviewMode)=>void;
  notes:boolean;toggleNotes:()=>void;openBrief:()=>void};
export function ReviewDeck(props:DeckProps){
  const {mode,plan,index,setIndex,changeMode,notes,toggleNotes,openBrief,portfolio,scope,changeScope}=props;
  const list=sections[mode], last=list.length-1;
  const slide=reviewSlide(props,index);
  useEffect(()=>{window.scrollTo(0,0)},[index,mode]);
  return <main className="studio br-deck">
    <div className="br-top">
      <div><b>RxNext</b> / {plan.planName}<small>Synthetic client</small></div>
      <ReviewSelect mode={mode} change={changeMode}/>
      <button onClick={()=>setIndex(-1)}>Exit ×</button>
    </div>
    <div className="br-stage">
      <div className="br-progress">
        <label>Slide {index+1} / {list.length}
          <select aria-label="Jump to slide" value={index} onChange={e=>setIndex(Number(e.target.value))}>
            {list.map((name,i)=><option key={name} value={i}>{name}</option>)}
          </select>
        </label>
        {mode==="opportunities" || index>=6 ? <label>Opportunities
          <select aria-label="Presentation opportunities" value={scope} onChange={e=>changeScope(e.target.value)}>
            <option value="portfolio">Selected portfolio ({props.selectedCount})</option>
            {portfolio.rows.map(r=><option key={r.item.id} value={r.item.id}>{r.item.name}</option>)}
          </select>
        </label> : <span className="br-population">{count(plan.lives)} {plan.lives===1?"covered life":"covered lives"}{props.period?" per month":" projected"}</span>}
      </div>
      <div className="br-track" aria-hidden="true">{list.map((name,i)=><i key={name} className={i<=index?"done":""}/>)}</div>
      <div aria-live="polite"><Panel slide={slide} index={index} deck/></div>
      {notes && <div className="br-note"><b>Speaker notes</b> {slide.note}</div>}
    </div>
    <div className="br-foot">
      <button onClick={toggleNotes} aria-pressed={notes}>{notes?"Hide":"Show"} speaker notes</button>
      <button disabled={!index} onClick={()=>setIndex(index-1)}>← Back</button>
      <button className="s-primary" onClick={index===last?openBrief:()=>setIndex(index+1)}>{index===last?"Open client brief":"Next →"}</button>
    </div>
  </main>;
}
