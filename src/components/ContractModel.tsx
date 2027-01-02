import Link from "next/link";
import { useEffect, useState } from "react";
import { baseline as summitTerms, controlTerms, replay, floorKeys, type Terms } from "@/lib/claims/contract";
import type { ReportingHistory } from "@/lib/employer";
import { useReport } from "./ReportContext";
import { claimsPath, type Source } from "@/lib/claims/history";
import { compactMoney, money, pct, summaryMoney } from "@/lib/format";
import { Change } from "./Change";
import { Highlights, type Inspect } from "./MixReport";

const lanes = ["Retail 30","Retail 90","Mail","Specialty"];
const fields: [string, [keyof Terms,string,number][]][] = [
  ["Ingredient pricing · % off synthetic AWP",[
    ["genericDiscount","Generic %",95],["brandDiscount","Brand %",60],["specialtyDiscount","Specialty %",60],
    ["mailExtra","Mail bonus (points)",5],["networkPenalty","Outside preferred (points)",10],
  ]],
  ["Fees · $ per fill",[
    ["retailFee","Retail dispensing",20],["mailFee","Mail dispensing",20],["specialtyFee","Specialty dispensing",50],["admin","Administration",25],
  ]],
  ["Member benefit · calendar year",[
    ["deductible","Rx deductible $",5000],["maximum","Rx out-of-pocket cap $",15000],
    ["genericCopay","Generic copay $",100],["brandCopay","Preferred brand $",300],
    ["nonpreferredCopay","Nonpreferred brand $",500],["extendedFactor","90-day multiplier",3],
    ["specialtyPercent","Specialty coinsurance %",100],["specialtyCap","Specialty per-fill cap $",2000],
  ]],
  ["Rebates · eligible brand and specialty fills",[
    ["passThrough","Pass-through %",100],["retailFloor","Retail 30 floor $",1000],
    ["extendedFloor","Retail 90 floor $",3000],["mailFloor","Mail floor $",3000],
    ["specialtyFloor","Specialty floor $",10000],
  ]],
];
type Result = ReturnType<typeof replay>;
const usd = (n:number)=>money(n/100,2);
const metrics = [
  ["Ingredient cost","ingredient"],["Dispensing fees","fee"],["Members pay","memberPaid"],
  ["Administration","admin"],["Product credits","earned"],
  ["Plan cost before guarantees","net"],["Guarantee top-up","balance"],["Plan cost after guarantees","settled"],
] as const;

const modelKey = (control:Source) => control==="audit"?"rxnext:audit-test:2024:v1":control ? "rxnext:glp1-test:2024:v1" : "rxnext:summit:cb23:2024:v1";
function savedTerms(control:Source): Terms | undefined {
  const saved = JSON.parse(localStorage.getItem(modelKey(control)) || "null");
  if (saved && fields.every(([,list])=>list.every(([k,,max])=>Number.isFinite(saved[k]) && saved[k]>=0 && saved[k]<=max))) return saved;
}

export function ContractComparison({report}:{report:ReportingHistory}) {
  const [model,setModel] = useState<{base:Result; next:Result; edits:string}>();
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    const controller = new AbortController();
    async function load() {
      const terms = savedTerms(report.source);
      if (!terms) return;
      const original = report.control ? controlTerms : summitTerms;
      const res = await fetch(claimsPath(report.source)+(report.source ? "replay.bin" : "cb23.bin"), {signal:controller.signal});
      if(!res.ok) throw Error();
      const data = new Uint32Array(await res.arrayBuffer());
      const base = replay(data,original);
      if (data.length !== report.current.fills*4 || base.net !== report.current.net-report.variance) throw Error();
      const edits = fields.flatMap(([,list])=>list.filter(([k])=>terms[k]!==original[k]).map(([k,name])=>name+" "+original[k]+" → "+terms[k])).join(" · ");
      if (!controller.signal.aborted && edits) setModel({base,next:replay(data,terms),edits});
    }
    load().catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[report]);
  const plan = model ? model.next.settled-model.base.settled : 0;
  const member = model ? model.next.memberPaid-model.base.memberPaid : 0;
  return <section className="quote-comparison" aria-label="Contract alternative">
    <small>Separate alternative · 2024 contract replay{report.audit?" · Corrected baseline":""}</small>
    {model ? <>
      <h3>Plan cost {summaryMoney(model.base.settled/100)} → {summaryMoney(model.next.settled/100)}</h3>
      <p>{model.edits}</p>
      <p>Plan change <Change value={plan/100} format="summary"/> · Member change <Change value={member/100} format="summary"/> · Combined change <Change value={(plan+member)/100} format="summary"/></p>
      {plan+member===0 && member!==0 && <b>Cost shift only. Combined savings are $0.</b>}
    </> : failed ? <p>Unable to reconcile the saved contract. Reopen the model to retry.</p> : <h3>Compare a different PBM agreement</h3>}
    <p>Repricing all {report.current.fills.toLocaleString("en-US")} fills overlaps the opportunities above. This comparison stays outside the portfolio total.</p>
    <a href="/reports#contract">Model contract changes →</a>
  </section>;
}

export function ContractModel({inspect}:{inspect:Inspect}) {
  const { history: { current, employer, control, audit, variance, rebateGap, source:fixture }, mix } = useReport();
  const baseline = control ? controlTerms : summitTerms;
  const storageKey = modelKey(fixture);
  const [source,setSource] = useState<{data:Uint32Array; original:Result}>();
  const [failed,setFailed] = useState(false);
  const [attempt,retry] = useState(0);
  const [terms,setTerms] = useState(baseline);
  const [result,setResult] = useState<Result>();
  const [notice,setNotice] = useState("");
  useEffect(()=>{
    const controller = new AbortController();
    async function load(){
      const res = await fetch(claimsPath(fixture) + (fixture ? "replay.bin" : "cb23.bin"), {signal:controller.signal});
      if(!res.ok) throw Error();
      const data = new Uint32Array(await res.arrayBuffer());
      const original = replay(data,baseline);
      if(data.length !== current.fills*4 || original.net!==current.net-variance ||
        original.memberPaid!==current.memberPaid || original.received!==current.received+rebateGap) throw Error();
      if(controller.signal.aborted) return;
      setSource({data,original});
      setResult(original);
      try {
        const saved = savedTerms(fixture);
        if (saved) {
          setTerms(saved);
          setResult(replay(data,saved));
          setNotice("Restored the last scenario saved on this device.");
        }
      } catch { /* The model also works without storage. */ }
    }
    load().catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[attempt,fixture,baseline,current,storageKey,variance,rebateGap]);

  function run(next: Terms) {
    if(!source)return;
    setTerms(next);
    setResult(next===baseline?source.original:replay(source.data,next));
    try {
      if(next===baseline) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey,JSON.stringify(next));
      setNotice(next===baseline?"Contract restored.":"Scenario saved on this device.");
    } catch {setNotice("Calculated for this session. Browser storage unavailable.")}
  }
  const [fee,preview] = useState(control ? 0 : 75);
  const base = source?.original;
  const feeChange = (fee-Math.round(baseline.admin*100))*current.fills;
  const projected = current.net-variance+feeChange;
  const planChange = result && base ? result.settled-base.settled : 0;
  const memberChange = result && base ? result.memberPaid-base.memberPaid : 0;
  const combinedChange = planChange+memberChange;
  return <div className="cb">
    <div className="viz fee-preview">
      <div><small>2024 · Administration fee preview{audit?" · Corrected baseline":""}</small>
        <h2>{feeChange ? <>Plan cost <Change value={feeChange/100} /></> : "No change in plan cost"}</h2>
        <p>{current.fills.toLocaleString("en-US")} net fills · No change in member costs. All other terms held at contract values.</p>
        <button disabled={!source} onClick={()=>{
          run({...baseline,admin:fee/100});
          document.getElementById("model")?.scrollIntoView();
        }}>Replace scenario with this fee →</button>
      </div>
      <div>
        <label>Fee per fill <strong>{usd(fee)}</strong>
          <input type="range" aria-label="Preview administration fee" min={0} max={350} step={5} value={fee} onChange={e=>preview(+e.target.value)}/>
        </label>
        {[[baseline.admin*100,"Agreement"],[fee,"Preview"]].map(([n,label])=>
          <div key={label} className="fee-bar">{label} · {usd(+n)}<strong>{compactMoney(+n*current.fills/100)}</strong>
            <span><i style={{width:pct(+n/350)}}/></span></div>)}
        <small>Projected net before guarantees · {control ? usd(projected) : compactMoney(projected/100)}</small>
      </div>
    </div>
    <section className="cb-summary">
      {control ? <>
        <small>Synthetic test agreement · Jan 2023 – Dec 2024</small>
        <h2>{employer.planName}</h2>
        <p>One approved preferred brand fill at a retail pharmacy each month. The plan pays the full $1,000.</p>
        <div className="cb-clauses">
          <div><strong>Pricing</strong>The synthetic AWP and submitted ceiling both equal $1,000. The discount is 0%.</div>
          <div><strong>Member payments</strong>No deductible or copay applies. The annual member limit is $2,000.</div>
          <div><strong>Fees and credits</strong>No dispensing fee, administration fee, rebate or guarantee applies.</div>
        </div>
        <div className="cb-actions">
          <a href="#model">Model changes ↓</a>
          <a download href="/glp1-test-agreement.txt">Download agreement ↓</a>
        </div>
      </> : <>
      <small>Fictional agreement · {audit?"AT-24":"CB-23"} · Jan 2023 – Dec 2024</small>
      <h2>{audit?employer.planName:"Summit Industries × Clear Brook Rx"}</h2>
      <p>Commercial pharmacy benefit · pass-through pricing · {employer.lives.toLocaleString("en-US")} active members each month</p>
      <div className="cb-clauses">
        <div><strong>Pharmacy pricing</strong>Lower of the synthetic price ceiling or AWP less 82% generic, 18% brand or 16% specialty. Mail adds 3 discount points. Outside preferred subtracts 1.5 points.</div>
        <div><strong>Member cost sharing</strong>$75 individual Rx deductible except generics. $9 / $42 / $75 copays, 2.5× for 90 days. Specialty costs 20% up to $125. Annual member limit $2,000.</div>
        <div><strong>Fees &amp; guarantees</strong>$1.75 administration per net fill. Retail / mail / specialty dispensing fees of $1.35 / $0.50 / $3.50. Full rebate pass-through with four annual guarantees.</div>
      </div>
      <div className="cb-actions">
        <a href="#model" onClick={e=>{e.preventDefault();document.getElementById("model")?.scrollIntoView()}}>Model changes ↓</a>
        <a download href={audit?"/audit-test-agreement.txt":"/summit-cb23.txt"}>Download agreement ↓</a>
      </div>
      <details><summary>Coverage rules and guarantees</summary>
        <p>Check enrollment and coverage, then days supplied and prior authorization. Retail 30 allows 30 days. Extended retail, mail and specialty allow up to 90. GLP-1 and specialty require approval. Corrected requests can be resubmitted. Rejected and fully reversed events do not consume benefits.</p>
        <p>AWP means average wholesale price. All benchmarks are simulated. The generic ceiling represents a maximum allowable cost and the other ceilings represent submitted prices. Apply the deductible before cost sharing. Member payments cannot exceed the allowed amount or remaining annual limit. Limits reset January 1.</p>
        <p>{audit?"AT-24 requires 20% of contracted retail brand ingredient cost and 45% of contracted specialty ingredient cost.":"Product credits apply in full at adjudication."} The annual guarantee adds only the shortfall below each channel minimum. Excess credit in one channel cannot offset another.</p>
      </details>
      </>}
    </section>
    <section>
      <small>2024 · Modeled pricing</small><h2>Discounts and dispensing</h2>
      <div className="rank-scroll"><table><thead><tr><th>Type</th><th>Base discount</th><th>Effective discount</th><th>Ingredient</th><th>Claims</th></tr></thead>
      <tbody>{Object.entries(mix.breakdown.type).map(([name,r])=><tr key={name}>
        <td>{name}</td><td>{name==="Generic"?baseline.genericDiscount:name==="Specialty"?baseline.specialtyDiscount:baseline.brandDiscount}%</td>
        <td>{pct(1-r.ingredient/r.awp)}</td><td>{compactMoney(r.ingredient/100)}</td>
        <td><button onClick={()=>inspect("type",name,r.month)}>{r.month} ↗</button></td></tr>)}</tbody></table></div>
      <p>Effective discounts compare ingredient dollars with synthetic AWP after channel, network and price ceilings. The base rate applies before these adjustments.</p>
    </section>
    <section id="model"><small>Scenario lab · 2024</small><h2>Model contract changes</h2>
      {audit && <p>All comparisons start from the corrected contract cost of {usd(current.net-variance)}. The billed {usd(current.net)} includes {usd(variance)} in pricing exceptions. Member payments stay unchanged when correcting those exceptions.</p>}
      <p>Reprice all {current.fills.toLocaleString("en-US")} net fills in service order. Keep eligibility, utilization and approvals fixed. Saved terms appear as a separate comparison in Opportunities.</p>
      {!source && (failed?<button onClick={()=>{setFailed(false);retry(attempt+1)}}>Unable to verify baseline. Retry</button>:<p role="status">Reconciling with 2024 claims…</p>)}
      {base && result && <>
        <form key={JSON.stringify(terms)} onSubmit={e=>{
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const next = {...baseline};
          for (const [,list] of fields) for (const [key] of list) next[key]=Number(form.get(key));
          run(next);
        }} onChange={()=>setNotice("Unapplied changes. Results below reflect the last calculation.")}>
          {fields.map(([label,list],i)=><details key={label} open={i===0}>
            <summary>{label}</summary><div className="term-fields">
            {list.map(([k,name,max])=><label key={k}>{name}
              <input type="number" aria-label={name} required step=".01" min="0" max={max} name={k} defaultValue={terms[k]} onInvalid={e=>{const d=e.currentTarget.closest("details"); if(d)d.open=true}}/>
              <span>Contract {baseline[k]}</span></label>)}
          </div></details>)}
          <div className="exp-controls">
            <button className="run-model" type="submit">Reprice claims</button>
            <button type="button" onClick={e=>{e.currentTarget.form?.reset();run(baseline);}}>Restore contract</button>
          </div>
          <span role="status">{notice}</span>
          <div className="cb-diff">{fields.flatMap(([,list])=>list.map(([key,name])=>
            terms[key] !== baseline[key] && <span key={key}>{name} · {baseline[key]} → {terms[key]}</span>
          ))}</div>
        </form>
        <div data-testid="model-results" aria-live="polite">
          <Highlights items={[
            ["Plan cost",<Change key="plan" value={planChange/100} />,"After guarantees"],
            ["Member cost",<Change key="member" value={memberChange/100} />,memberChange>0?"Members pay more":memberChange<0?"Members pay less":"No change"],
            ["Combined cost",<Change key="combined" value={combinedChange/100} />,combinedChange>0?"Higher total cost":combinedChange<0?"Lower total cost":"No change in total cost"],
          ]}/>
          {combinedChange!==0 && memberChange>0 && planChange<0 && <p className="transfer-note">
            <b>Members pay more.</b> Plan cost falls by {usd(-planChange)} while member cost rises by {usd(memberChange)}.
            Combined cost {combinedChange<0?"falls":"rises"} by {usd(Math.abs(combinedChange))}.
          </p>}
          {combinedChange===0 && memberChange!==0 && <p className="transfer-note">
            <b>Cost shift only.</b> The {memberChange>0?"plan saves":"members save"} {usd(Math.abs(memberChange))} and {memberChange>0?"members pay":"the plan pays"} the same amount more.
          </p>}
        </div>
        <div className="rank-scroll"><table><thead><tr><th>2024 costs and credits</th><th>Contract</th><th>Scenario</th><th>Scenario vs contract</th></tr></thead>
          <tbody>{metrics.map(([label,key])=><tr key={key}><td>{label}</td><td>{usd(base[key])}</td><td>{usd(result[key])}</td><td>
            <Change value={(result[key]-base[key])/100} format="money" digits={2} />
          </td></tr>)}
          <tr><th>PMPM after guarantees</th><td>{usd(base.settled/current.lives)}</td><td>{usd(result.settled/current.lives)}</td><td><Change value={planChange/current.lives/100} format="money" digits={2} /></td></tr></tbody>
        </table></div>
        <h3>Scenario rebate guarantees</h3>
        <div className="rank-scroll"><table><thead><tr><th>Channel</th><th>Eligible fills</th><th>Floor / fill</th><th>Earned / fill</th><th>Top-up</th></tr></thead>
          <tbody>{result.groups.map((g,i)=><tr key={i}><td>{lanes[i]}</td><td>{g.fills.toLocaleString("en-US")}</td><td>{money(terms[floorKeys[i]],2)}</td><td>{g.fills?usd(g.earned/g.fills):"—"}</td><td>{usd(g.short)}</td></tr>)}</tbody>
        </table></div>
        <p>All brand and specialty net fills qualify. Guarantees remain binding even when modeled pass-through decreases.</p>
        <div className="exp-controls">
          <a href="/reports#ledger">Inspect baseline fills ↗</a>
          <Link href="/solutions">Compare with opportunities →</Link>
        </div>
      </>}
    </section>
  </div>;
}
