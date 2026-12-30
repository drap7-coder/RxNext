import { drugTypeName } from "@/lib/plan-review";
import { useState } from "react";
import { useReport, type Breakdown } from "./ReportContext";
import { compactMoney, money, pct } from "@/lib/format";

import { Change } from "./Change";
import { changeClass } from "@/lib/metric-tone";

export type Facet = keyof Breakdown;
export type Inspect = (field:Facet,label:string,month:string) => void;
const titles = {
  type:"Drug mix", tier:"Formulary tiers", drug:"Top products", class:"Therapeutic classes",
  lane:"Dispensing channels", network:"Network use", reason:"Rejected submissions",
};
const count = (n:number) => n.toLocaleString("en-US");

export function Ranking({facet,inspect}: {facet:Facet;inspect:Inspect}) {
  const {mix,oldMix,currentLabel,priorLabel,history:{current}} = useReport();
  const [all,setAll] = useState(false);
  const [sort,setSort] = useState<"net"|"fills"|"growth">(facet==="reason"?"fills":"net");
  const table = mix.breakdown[facet];
  const prior = oldMix.breakdown[facet];
  const rows = Object.entries(table).map(([name,r])=>({
    ...r,name,label:facet==="type"?drugTypeName(name):name,growth:r.net-(prior[name]?.net??0),
  })).sort((a,b)=>b[sort]-a[sort]);
  const max = Math.max(...rows.map(r=>Math.abs(r[sort])),1);
  const rejected = facet==="reason";
  if (!rows.length && rejected) return <section><h2>{titles[facet]}</h2><p>No rejected submissions in {currentLabel}.</p></section>;
  return <section className="rank-panel">
    <div className="rank-heading"><div><small>{currentLabel} · {rejected?"Attempts":"After rebate credits"}</small>
      <h2>{titles[facet]}</h2></div>
      {!rejected && <select aria-label={"Rank "+titles[facet]} value={sort} onChange={e=>setSort(e.target.value as typeof sort)}>
        <option value="net">Net spend</option><option value="fills">Fills</option><option value="growth">Cost change</option>
      </select>}
    </div>
    <div className="rank-scroll"><table>
      <thead><tr><th>Category</th><th>{rejected?"Rejected":"Net fills"}</th>
        {rejected?<th>Share</th>:<><th>Net cost</th><th>Cost share</th><th>Net / fill</th><th>Cost vs {priorLabel}</th>
          {facet==="lane" && <th>Days</th>}</>}
        <th>Claims</th></tr></thead>
      <tbody>{rows.slice(0,all?undefined:8).map(r=><tr key={r.name}>
        <td><strong>{r.label}</strong><div className="rank-line"><i className={sort==="growth"?changeClass(r.growth):undefined} style={{width:100*Math.abs(r[sort])/max+"%",background:sort==="growth"?"currentColor":undefined}} /></div></td>
        <td>{count(r.fills)}</td>
        {rejected?<td>{pct(r.fills/current.rejects)}</td>:<>
          <td title={money(r.net/100,2)}>{compactMoney(r.net/100)}</td>
          <td>{pct(r.net/current.net)}</td><td>{r.fills?money(r.net/r.fills/100,2):"—"}</td>
          <td title={money(r.growth/100,2)}><Change value={r.growth/100} /></td>{facet==="lane" && <td>{count(r.days)}</td>}</>}
        <td><button aria-label={"Inspect "+r.label+" "+r.month} onClick={()=>inspect(facet,r.name,r.month)}>{r.month} ↗</button></td>
      </tr>)}</tbody>
    </table></div>
    {rows.length>8 && <button onClick={()=>setAll(!all)}>{all?"Top eight":"Show all "+rows.length}</button>}
    <p>{rejected?"Rejected submissions have zero dollars.":"Change compares net cost with "+priorLabel+"."} Open a month to see matching transactions.</p>
  </section>;
}

export function Highlights({items}:{items:[string,React.ReactNode,string][]}) {
  return <div className="report-highlights">{items.map(([label,value,hint])=><div key={label}>
    <small>{label}</small><strong>{value}</strong><span>{hint}</span>
  </div>)}</div>;
}

export function DrugMix({inspect}:{inspect:Inspect}) {
  const {mix,currentLabel,history:{current}} = useReport();
  const {Generic, Specialty} = mix.breakdown.type;
  const products = mix.breakdown.drug;
  const reference = products["Humira 40mg"], bio = products["Hyrimoz 40mg"];
  const fills = (bio?.fills ?? 0) + (reference?.fills ?? 0);
  const share = fills ? (bio?.fills ?? 0)/fills : null;
  return <>
    <Highlights items={[
      ["Generic dispensing",pct((Generic?.fills ?? 0) / current.traditional),"Non-specialty fills"],
      ["Specialty spend",pct((Specialty?.net ?? 0)/current.net),count(Specialty?.fills ?? 0)+" net fills"],
      ["Biosimilar uptake",share === null ? "—" : pct(share),share === null ? "No adalimumab fills" : "Adalimumab fills only"],
    ]}/>
    <Ranking facet="type" inspect={inspect}/>
    {share !== null && <section className="bio-band">
      <small>Adalimumab · {currentLabel}</small><h2>Reference vs biosimilar</h2>
      <div className="share-strip"><i style={{width:pct(1-share)}}/></div>
      <div className="bio-options">{[reference,bio].map((r,i)=>{
        const name = i?"Hyrimoz 40mg":"Humira 40mg";
        if (!r?.fills) return <span key={name}>{name} · No fills</span>;
        return <button key={name} onClick={()=>inspect("drug",name,r.month)}>
          <strong>{name} · {pct(i?share:1-share)}</strong>
          {count(r.fills)} fills · {money(r.net/r.fills/100,2)} net per fill · {r.month} ↗</button>;
      })}</div>
      <p>Both products are specialty. Fill share measures use, not clinical interchangeability or verified savings.</p>
    </section>}
    <Ranking facet="tier" inspect={inspect}/>
  </>;
}
