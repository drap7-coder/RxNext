import { useState } from "react";
import type { ReportingHistory } from "@/lib/employer";
import { Change } from "./Change";
import { money, compactMoney } from "@/lib/format";

const names = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const metrics = ["Net cost", "PMPM", "Fills"];
export function TrendChart({ driver, report }: { driver: string; report: ReportingHistory }) {
  const { months } = report;
  const [metric, setMetric] = useState(0);
  const [index, setIndex] = useState(11);
  const data = months.map(
    (m) => [m.net / 100, m.net / 100 / m.lives, m.fills][metric],
  );
  const fmt = (x: number) =>
    metric === 2 ? x.toLocaleString("en-US") : money(x, metric === 1 ? 2 : 0);
  const flat = Math.max(...data) === Math.min(...data);
  const step = (flat ? [250, 250, 1] : [500000, 10, 5000])[metric];
  const low = (Math.floor(Math.min(...data) / step) - Number(flat)) * step;
  const high = (Math.ceil(Math.max(...data) / step) + Number(flat)) * step;
  const x = (i: number) => (100 * i) / 11;
  const y = (v: number) => (100 * (high - v)) / (high - low);
  const change = 100 * (data[index + 12] / data[index] - 1);
  return (
    <article className="trend-panel">
      <div className="trend-top">
        <div>
          <small>Year over year · monthly</small>
          <h2>
            {
              ["Net plan cost", "Net cost per member", "Prescription fills"][
                metric
              ]
            }
          </h2>
        </div>
        <div className="trend-switch">
          {metrics.map((m, i) => (
            <button
              key={m}
              aria-pressed={metric === i}
              onClick={() => setMetric(i)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="trend-summary" aria-live="polite">
        <b>{names[index]}</b>
        {[1, 0].map((j) => (
          <span key={j}>
            <i style={{ background: j ? "#225bea" : "#8399bc" }} />
            {2023 + j}{" "}
            <b>
              {metric === 0
                ? compactMoney(data[index + j * 12])
                : metric === 1
                  ? money(data[index + j * 12], 2)
                  : fmt(data[index + j * 12])}
            </b>
          </span>
        ))}
        <Change as="strong" value={change} format="percent" />
      </div>
      <div className="trend-plot">
        {Array.from(
          { length: 1 + Math.round((high - low) / step) },
          (_, i) => high - i * step,
        ).map((v) => (
          <div key={v} className="trend-rule" style={{ top: y(v) + "%" }}>
            <span>
              {flat ? fmt(v) : metric === 0
                ? "$" + v / 1e6 + "M"
                : metric === 1
                  ? "$" + v
                  : v / 1000 + "k"}
            </span>
          </div>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="costWash" x2="0" y2="1">
              <stop stopColor="#306dff" stopOpacity=".22" />
              <stop offset="1" stopColor="#306dff" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {[0, 1].map((j) => {
            const line = data
              .slice(12 * j, 12 * j + 12)
              .map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v))
              .join(" ");
            return (
              <g key={j}>
                {!!j && (
                  <path d={line + " L100 100 H0 Z"} fill="url(#costWash)" />
                )}
                <path
                  d={line}
                  stroke={j ? "#225bea" : "#8399bc"}
                  strokeWidth={j ? 3 : 2}
                  strokeDasharray={j ? undefined : "5 5"}
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                  fill="none"
                />
              </g>
            );
          })}
        </svg>
        {names.map((name, i) => (
          <div
            key={name}
            className={"trend-month " + (i === index ? "picked" : "")}
            style={{ left: x(i) + "%" }}
            onMouseEnter={() => setIndex(i)}
          >
            <button aria-label={"Compare " + name} onClick={() => setIndex(i)}>
              {name}
            </button>
            {[0, 1].map((j) => {
              const k = i + j * 12;
              const label = months[k].month + " · " + fmt(data[k]);
              return (
                <a
                  key={j}
                  style={{ top: y(data[k]) + "%" }}
                  href={"/reports?month=" + months[k].month + "&focus=" + driver + "#ledger"}
                  aria-label={label}
                  title={label}
                  onFocus={() => setIndex(i)}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="s-links">
        {!report.control && <a href={"/reports?driver=" + driver + "#bench"}>Compare years &amp; benchmarks →</a>}
        <a href={"/reports?month=" + months[index + 12].month + "&focus=" + driver + "#ledger"}>
          Explore {names[index]} 2024 claims ↗
        </a>
      </div>
    </article>
  );
}
