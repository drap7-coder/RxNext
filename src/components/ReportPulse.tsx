import { monthLabel } from "@/lib/periods";
import { useState, useRef } from "react";
import { useReport } from "./ReportContext";
import { names as groups, type Group } from "@/lib/employer";
import { compactMoney, money } from "@/lib/format";
import { changeClass } from "@/lib/metric-tone";
import { Change } from "./Change";

const labels = ["Net plan cost", "Cost per member / mo", "Net fills"];
const names = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const values = (m: { net: number; lives: number; fills: number }) =>
  [m.net / 100, m.net / m.lives / 100, m.fills];
export function ReportPulse({ month, choose, focus: active, select }: {
  focus: Group;
  select: (id: Group) => void;
  month: string;
  choose: (month: string, group?: string) => void;
}) {
  const detail = useRef<HTMLDetailsElement>(null);
  const { months, length, overlap, priorLabel, currentLabel, caption, history: { months: allMonths, current, prior, annualDelta, control, groups: available } } = useReport();
  const growth = (current.net - prior.net) / 100;
  const drivers = [...available].sort((a,b)=>annualDelta(b)-annualDelta(a));
  const increases = Math.max(0, annualDelta(drivers[0]));
  const offsets = Math.max(0, -annualDelta(drivers.at(-1)!));
  const range = increases + offsets || 1;
  const checks = control ? allMonths.map(m => ({
    month: m.month,
    matches: m.lives === 1 && m.events === 1 && m.fills === 1 && m.ingredient === 100000 &&
      m.plan === 100000 && m.glp1 === 100000 && m.net === 100000 &&
      !m.memberPaid && !m.fee && !m.admin && !m.earned && !m.received,
  })) : [];
  const change = annualDelta(active);
  const share = growth ? Math.round(100 * change / growth) : 0;
  const [metric, setMetric] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const data = months.map(m => values(m)[metric]);
  const max = Math.max(...data);
  const selected = hover ?? months.slice(length).findIndex(m=>m.month===month);
  const format = (n: number, i: number) => i === 0 ? compactMoney(n) :
    i === 1 ? money(n, 2) : n.toLocaleString("en-US");
  return (
    <div className="pulse">
      <div className="cost-story">
        <div className="pulse-focus" aria-live="polite">
          <small>{caption} · Net cost change <Change value={growth} /></small>
          {!change ? <>
            <h2>{groups[active]} costs were unchanged</h2>
            <p>{money(current[active] / 100)} each period · {current.fills.toLocaleString("en-US")} net {current.fills===1?"fill":"fills"} in {currentLabel}.</p>
          </> : <><h2>{groups[active]} {change < 0 ? "lowered costs by" : "raised costs by"} <em className={changeClass(change)}>{compactMoney(Math.abs(change))}</em></h2>
          <p>{growth && share > 0 && share <= 100
            ? "That accounts for " + share + "% of the net cost "+(growth>0?"increase.":"decrease.")
            : "All other groups together changed cost by "+compactMoney(growth-change)+"."}</p></>}
          <button onClick={() => choose(month, active)}>See {names[Number(month.slice(-2))-1]} {month.slice(0,4)} claims →</button>
        </div>
        {control ? <div className="control-check">
          <small>All months · Jan 2023–Dec 2024</small>
          <h3>{checks.filter(m => m.matches).length} of 24 months match</h3>
          <p>One $1,000 GLP-1 fill per month. Select a month to inspect the claim.</p>
          <details><summary>Inspect monthly checks</summary>
          {[2023, 2024].map((year, index) => <div key={year}>
            <b>{year}</b>
            {checks.slice(index * 12, index * 12 + 12).map(({month: key, matches}, i) =>
              <button key={key} onClick={() => choose(key)} aria-pressed={key === month}
                aria-label={key + (matches ? " matches" : " needs review")}
                title={names[i] + " " + year + (matches ? " · Matches" : " · Review")}>
                {matches ? names[i] : "!"}
              </button>)}
          </div>)}</details>
        </div> : <div className="driver-bars">
          <small>Therapy detail · Net cost change</small>
          {drivers.map(id=>{
            const amount = annualDelta(id);
            const zero = 100*offsets/range;
            const width = 100*Math.abs(amount)/range;
            return <button key={id} aria-pressed={active===id} onClick={()=>select(id)}>
              {groups[id]}
              <span aria-hidden="true">
                <i style={{left:zero+"%"}}/>
                <b className={changeClass(amount)} style={{left:(amount<0?zero-width:zero)+"%",width:width+"%",background:"currentColor"}}/>
              </span>
              <Change as="strong" value={amount} />
            </button>
          })}
        </div>}
      </div>
      <div className="pulse-kpis">
        {labels.map((label, i) => {
          const value = values(current)[i];
          const delta = 100 * (value / values(prior)[i] - 1);
          const series = months.slice(length).map(m => values(m)[i]);
          const min = Math.min(...series);
          const range = Math.max(...series) - min || 1;
          const path = series.map((v, k) =>
            (k ? "L" : "M") + k * 110 / Math.max(1,length-1) + " " + (36 - 30 * (v - min) / range)).join(" ");
          return (
            <button key={label} aria-pressed={metric === i} onClick={() => {setMetric(i); if(detail.current) detail.current.open=true}}>
              <small>{label}</small>
              <strong>{format(value, i)}</strong>
              <span><Change as="b" value={delta} format="percent" /> vs {priorLabel}</span>
              {length>1 && <svg viewBox="0 0 110 42" aria-hidden="true">
                <path d={path + " V42 H0 Z"} fill="currentColor" opacity=".12" />
                <path d={path} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
              </svg>}
            </button>
          );
        })}
      </div>
      <details ref={detail} className="pulse-detail"><summary>Monthly detail · {caption}</summary>
      <div className="pulse-panels">
        <section className="pulse-plot">
          <small>Monthly comparison · {labels[metric]}</small>
          <div className="pulse-key" aria-live="polite">
            {[0, 1].map(y => <span key={y}>{monthLabel(months[length*y+selected].month)} <b>{format(data[length*y+selected], metric)}</b></span>)}
            <Change as="strong" value={100 * (data[selected+length]/data[selected] - 1)} format="percent" />
          </div>
          <div className="pulse-months" onMouseLeave={() => setHover(null)} onBlur={() => setHover(null)}>
            {months.slice(length).map(({month:name}, i) => (
              <div key={name} onMouseEnter={() => setHover(i)} data-active={selected === i}>
                {[0, 1].map(y => {
                  const index = i + y * length;
                  const id = months[index].month;
                  const title = id + " · " + format(data[index], metric);
                  return <button key={y} aria-label={title} title={title}
                    onFocus={() => setHover(i)} onClick={() => choose(id)}
                    style={{ height: 100 * data[index] / max + "%" }} />;
                })}
                <span>{monthLabel(name).slice(0,3)}</span>
              </div>
            ))}
          </div>
          <p>{overlap>0 && "Shared months appear in both series. "}Select a bar to see all claims for the month.</p>
        </section>
      </div></details>
    </div>
  );
}
