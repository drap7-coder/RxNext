import { useState } from "react";
import { months, current, prior, annualDelta, names as groups, type Group } from "@/lib/employer";
import { compactMoney, money, roundedChange } from "@/lib/format";
import { signedPercent } from "@/lib/metric-tone";

const labels = ["Net plan cost", "Cost per member / mo", "Net fills"];
const names = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const values = (m: { net: number; lives: number; fills: number }) =>
  [m.net / 100, m.net / m.lives / 100, m.fills];
const growth = (current.net - prior.net) / 100;


export function ReportPulse({ month, choose, focus }: {
  focus: Group;
  month: string;
  choose: (month: string, group?: string) => void;
}) {
  const change = annualDelta(focus);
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
              <span>{signedPercent(delta)} vs 2023</span>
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
          <div className="pulse-key">
            <b>{names[selected]}</b>
            {[0, 1].map(y => <span key={y}>{2023+y} <b>{format(data[12*y+selected], metric)}</b></span>)}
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
        <section className="pulse-focus">
          <small>2024 / Cost driver</small>
          <div className="pulse-ring" style={{background: 'conic-gradient(#63ead5 '+Math.min(100, Math.abs(share))+'%, #ffffff24 0)'}}>
            <strong>{share}%</strong>
          </div>
          <h2>{groups[focus]}</h2>
          <p>{roundedChange(change)} {change < 0 ? "offset part of the" : "of the"} {compactMoney(growth)} increase in annual net cost.</p>
          <button onClick={() => choose(month, focus)}>Explore {names[Number(month.slice(-2))-1]} {month.slice(0,4)} claims →</button>
        </section>
      </div>
    </div>
  );
}
