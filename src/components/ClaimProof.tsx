import { useEffect, useState } from "react";
import { money, summaryMoney } from "@/lib/format";
import { claimsPath, type Source } from "@/lib/claims/history";
import { parseFile } from "@/lib/claims/synthetic.mjs";
import { offers, screenClaims } from "@/lib/claims/interventions.mjs";
import type { Screen } from "@/lib/opportunities";
import "./claim-proof.css";

type Row = ReturnType<typeof screenClaims>["rows"][number];
type Month = Screen["months"][number];
const usd = (cents:number) => money(cents/100,2);
const count = (n:number) => n.toLocaleString("en-US");
const label = (month:string) => new Date(month + "-01").toLocaleString("en-US",{month:"short",timeZone:"UTC"});

// Read back the released ledger on demand. Never display a stale or partial match.
async function inspect(control:Source, id:string, item:Month, signal?:AbortSignal) {
  const response = await fetch(claimsPath(control) + item.month + ".csv", {signal});
  if (!response.ok) throw Error("Missing month");
  const result = screenClaims(parseFile(await response.text(),item.month,control));
  const rows = result.rows.filter(r => r.id === id);
  if (rows.length !== item.fills || ["current","alternative","saving"].some(k =>
    rows.reduce((sum,r)=>sum+r[k as "current"|"alternative"|"saving"],0) !== item[k as "current"|"alternative"|"saving"]))
    throw Error("Mismatched month");
  return rows;
}

export function ClaimProof({screen,control}:{screen:Screen;control:Source}) {
  const [month,pick] = useState<Month>();
  const [page,setPage] = useState(0);
  const [rows,setRows] = useState<Row[]>();
  const [failed,setFailed] = useState(false);
  const [download,setDownload] = useState("");
  const offer = offers[screen.id as keyof typeof offers];
  const peak = Math.max(...screen.months.map(m=>m.saving));
  useEffect(()=>{
    if (!month) return;
    const controller = new AbortController();
    inspect(control,screen.id,month,controller.signal).then(lines=>{
      if (!controller.signal.aborted) setRows(lines);
    }).catch(()=>{if(!controller.signal.aborted) setFailed(true)});
    return ()=>controller.abort();
  }, [control,screen.id,month]);
  function select(m:Month) {
    if (month?.month===m.month && !failed) {pick(undefined);return;}
    setPage(0); setRows(undefined); setFailed(false); pick({...m});
  }
  async function exportEvidence() {
    try {
      const chunks = ["claim,member,date,product,days,channel,opportunity,currentCents,alternativeCents,savingsCents\n"];
      for (const item of screen.months) {
        setDownload("Reading "+item.month);
        const lines = await inspect(control,screen.id,item);
        chunks.push(lines.map(r=>[r.claim,r.member,r.date,r.product,r.days,r.channel,r.id,
          r.current,r.alternative,r.saving].join(",")+"\n").join(""));
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob(chunks,{type:"text/csv"}));
      link.download = (control==="audit"?"Audit-":control?"Test-":"Summit-")+screen.id+"-2024.csv";
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1500);
      setDownload("");
    } catch { setDownload("Unable to verify all months. Retry CSV"); }
  }
  return <section className="claim-proof" aria-label="Claim pricing evidence">
    <div className="proof-head"><div><small>2024 · Final paid fills · Synthetic prices</small>
      <h2 title={usd(screen.saving)}>{summaryMoney(screen.saving/100)} potential annual savings</h2>
      <p>{count(screen.fills)} fills · {count(screen.members)} {screen.members===1?"member":"members"} · {usd(screen.saving/screen.fills)} per fill on average</p>
    </div>
    <button onClick={exportEvidence} disabled={download.startsWith("Reading")}>{download||"Download priced claims ↓"}</button></div>
    <div className="proof-prices">
      <div><small>Current plan cost</small><strong title={usd(screen.current)}>{summaryMoney(screen.current/100)}</strong></div>
      <div><small>Alternative plan cost</small><strong title={usd(screen.alternative)}>{summaryMoney(screen.alternative/100)}</strong></div>
      <div><small>Reduction before costs</small><strong>{(100*screen.saving/screen.current).toFixed(1)}%</strong></div>
    </div>
    <p>{offer.basis} {control===true && "12 fills × ($1,000 − $900) = $1,200 per year."}</p>
    <div className="proof-months">{screen.months.map(m=>
      <button key={m.month} aria-label={"Inspect priced fills "+m.month} aria-pressed={month?.month===m.month}
        title={m.month+" · "+count(m.fills)+" fills · "+usd(m.saving)} onClick={()=>select(m)}>
        <span><i style={{height:(100*m.saving/peak)+"%"}}/></span>{label(m.month)}
      </button>)}</div>
    {month ? <div className="proof-ledger">
      <strong>{month.month} · {count(month.fills)} {month.fills===1?"fill":"fills"} · {summaryMoney(month.saving/100)} potential savings</strong>
      {failed ? <button onClick={()=>select(month)}>Retry month</button> : !rows ? <p role="status">Reconciling monthly claims…</p> : <>
        <div className="proof-scroll"><table><thead><tr><th>Claim ↗</th><th>Member</th><th>Product</th><th>Current</th><th>Alternative</th><th>Difference</th></tr></thead>
          <tbody>{rows.slice(page*5,page*5+5).map(r=><tr key={r.claim}>
            <td><a href={"/reports?month="+month.month+"&q="+r.claim+"&client="+(control==="audit"?"audit-test":control?"glp1-test":"summit")+"#ledger"}>{r.claim} ↗</a></td>
            <td>{r.member}</td><td>{r.product}</td>
            <td data-label="Current">{usd(r.current)}</td><td data-label="Alternative">{usd(r.alternative)}</td>
            <td data-label="Difference">{usd(r.saving)}</td>
          </tr>)}</tbody></table></div>
        {rows.length>5 && <div><button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button> {page+1} / {Math.ceil(rows.length/5)} <button disabled={(page+1)*5>=rows.length} onClick={()=>setPage(page+1)}>Next</button></div>}
      </>}
    </div> : <p>Choose a month to compare individual fills. Each claim counts once, under its largest eligible price difference.</p>}
    <details><summary>Assumptions and checks</summary>
      <p>Exact annual comparison · {usd(screen.current)} − {usd(screen.alternative)} = {usd(screen.saving)}.</p>
      <p>{offer.check} {offer.measure}</p>
      <p>Quotes include assumed product credits. Member payment and volume stay fixed. Rejected and reversed fills are excluded. Clinical and coverage eligibility require separate review. All amounts precede adoption, implementation and vendor costs.</p>
      {screen.id==="glp1" && <p>{count(screen.firstFills)} original fills and {count(screen.fills-screen.firstFills)} refills. A refill number alone cannot establish treatment continuity.</p>}
    </details>
  </section>;
}
