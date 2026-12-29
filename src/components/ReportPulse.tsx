import { useState } from "react";
import { months, current, prior, annualDelta, names as groups, type Group } from "@/lib/employer";
import { compactMoney, money } from "@/lib/format";
import { changeClass } from "@/lib/metric-tone";
import { Change } from "./Change";

const labels = ["Net plan cost", "Cost per member / mo", "Net fills"];
const names = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const values = (m: { net: number; lives: number; fills: number }) =>
  [m.net / 100, m.net / m.lives / 100, m.fills];
const growth = (current.net - prior.net) / 100;


const drivers = (Object.keys(groups) as Group[]).sort((a,b)=>annualDelta(b)-annualDelta(a));
const increases = annualDelta(drivers[0]);
const offsets = Math.abs(annualDelta(drivers.at(-1)!));

export function ReportPulse({ month, choose, focus: active, select }: {
  focus: Group;
  select: (id: Group) => void;
  month: string;
  choose: (month: string, group?: string) => void;
}) {
  const change = annualDelta(active);
  const share = Math.round(100 * change / growth);
  const [metric, setMetric] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const data = months.map(m => values(m)[metric]);
  const max = Math.max(...data);
  const selected = hover ?? Number(month.slice(-2)) - 1;
  const format = (n: number, i: number) => i === 0 ? compactMoney(n) :
    i === 1 ? money(n, 2) : n.toLocaleString("en-US");
  return (
    <div className="pulse">
      <div className="cost-story">
        <div className="pulse-focus" aria-live="polite">
          <small>2024 vs 2023 · Net cost <Change value={growth} /></small>
          <h2>{groups[active]} {change < 0 ? "lowered costs by" : "raised costs by"} <em className={changeClass(change, "cost")}>{compactMoney(Math.abs(change))}</em></h2>
          <p>{change < 0
            ? "Without this offset, annual costs would have risen by " + compactMoney(growth-change) + "."
            : "That accounts for " + share + "% of the annual increase in net plan cost."}</p>
          <button onClick={() => choose(month, active)}>See {names[Number(month.slice(-2))-1]} {month.slice(0,4)} claims →</button>
        </div>
        <div className="driver-bars">
          <small>Select a driver · annual impact</small>
          {drivers.map(id=>{
            const amount = annualDelta(id);
            const zero = 100*offsets/(increases+offsets);
            const width = 100*Math.abs(amount)/(increases+offsets);
            return <button key={id} aria-pressed={active===id} onClick={()=>select(id)}>
              {groups[id]}
              <span aria-hidden="true">
                <i style={{left:zero+"%"}}/>
                <b className={changeClass(amount,"cost")} style={{left:(amount<0?zero-width:zero)+"%",width:width+"%",background:"currentColor"}}/>
              </span>
              <Change as="strong" value={amount} />
            </button>
          })}
        </div>
      </div>
      <div className="pulse-kpis">
        {labels.map((label, i) => {
          const value = values(current)[i];
          const delta = 100 * (value / values(prior)[i] - 1);
          const series = months.slice(12).map(m => values(m)[i]);
          const min = Math.min(...series);
          const range = Math.max(...series) - min || 1;
          const path = series.map((v, k) =>
            (k ? "L" : "M") + k * 10 + " " + (36 - 30 * (v - min) / range)).join(" ");
          return (
            <button key={label} aria-pressed={metric === i} onClick={() => setMetric(i)}>
              <small>{label}</small>
              <strong>{format(value, i)}</strong>
              <span><Change as="b" value={delta} format="percent" kind={i === 2 ? "neutral" : "cost"} /> vs 2023</span>
              <svg viewBox="0 0 110 42" aria-hidden="true">
                <path d={path + " V42 H0 Z"} fill="currentColor" opacity=".12" />
                <path d={path} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
              </svg>
            </button>
          );
        })}
      </div>
      <div className="pulse-panels">
        <section className="pulse-plot">
          <small>Monthly comparison · {labels[metric]}</small>
          <div className="pulse-key" aria-live="polite">
            <b>{names[selected]}</b>
            {[0, 1].map(y => <span key={y}>{2023+y} <b>{format(data[12*y+selected], metric)}</b></span>)}
            <Change as="strong" value={100 * (data[selected+12]/data[selected] - 1)} format="percent"
              kind={metric === 2 ? "neutral" : "cost"} />
          </div>
          <div className="pulse-months" onMouseLeave={() => setHover(null)} onBlur={() => setHover(null)}>
            {names.map((name, i) => (
              <div key={name} onMouseEnter={() => setHover(i)} data-active={selected === i}>
                {[0, 1].map(y => {
                  const index = i + y * 12;
                  const id = months[index].month;
                  const title = id + " · " + format(data[index], metric);
                  return <button key={id} aria-label={title} title={title}
                    onFocus={() => setHover(i)} onClick={() => choose(id)}
                    style={{ height: 100 * data[index] / max + "%" }} />;
                })}
                <span>{name}</span>
              </div>
            ))}
          </div>
          <p>Select a bar to see all claims for the month.</p>
        </section>
      </div>
    </div>
  );
}
