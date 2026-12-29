"use client";
import Link from "next/link";
import { useState } from "react";
import { mix, oldMix, channels, floors, settlement } from "@/lib/validation";
import { current } from "@/lib/employer";
import { money } from "@/lib/format";
import reps from "@/lib/replicates.json";
const pct = (n: number) => (100 * n).toFixed(1) + "%";
const usd = (n: number) => money(n / 100, 2);
const format = (key: string, n: number) =>
  key === "pmpm" ? money(n, 2) : key === "fills" ? n.toFixed(2) : pct(n);
export function Calibration() {
  const [rates, setRates] = useState(floors);
  const rows = channels.map((k) => ({
    key: k,
    ...mix.pools[k],
    ...settlement(mix.pools[k], rates[k]),
  }));
  const additional = rows.reduce((sum, r) => sum + r.short, 0);
  return (
    <>
      <section id="mix">
        <small>Distribution check · full calendar years</small>
        <h2>Who uses the benefit?</h2>
        <table>
          <thead>
            <tr>
              <th>Eligible population</th>
              <th>2023</th>
              <th>2024</th>
              <th>2024 share</th>
            </tr>
          </thead>
          <tbody>
            {[
              "No fills",
              "1–4 fills",
              "5–11 fills",
              "12–23 fills",
              "24–51 fills",
              "52+ fills",
            ].map((s, i) => (
              <tr key={s}>
                <td>{s}</td>
                <td>{oldMix.distribution[i].toLocaleString("en-US")}</td>
                <td>{mix.distribution[i].toLocaleString("en-US")}</td>
                <td>{pct(mix.distribution[i] / current.eligible)}</td>
              </tr>
            ))}
            <tr>
              <td>Any specialty fill</td>
              <td>{oldMix.specialtyUsers}</td>
              <td>{mix.specialtyUsers}</td>
              <td>{pct(mix.specialtyUsers / current.eligible)}</td>
            </tr>
          </tbody>
        </table>
        <p>
          Specialty users overlap the fill bands. The highest-cost 1%, 5% and
          10% of eligible people accounted for{" "}
          <b>
            {pct(current.top1 / current.net)}, {pct(mix.top5 / current.net)} and{" "}
            {pct(mix.top10 / current.net)}
          </b>{" "}
          of 2024 net plan cost. No matched top-1% commercial benchmark was
          available.
        </p>
        <details>
          <summary>Model sensitivity · ten simulated populations</summary>
          <p>
            Same assumptions, ten deterministic draws including Summit. Ranges
            describe simulation variability only. They do not capture
            uncertainty in pricing or plan design.
          </p>
          <table>
            <thead>
              <tr>
                <th>2024 measure</th>
                <th>Summit</th>
                <th>Minimum</th>
                <th>Maximum</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  "fills",
                  "pmpm",
                  "trend",
                  "top1",
                  "specialty",
                  "gdr",
                  "rebates",
                ] as const
              ).map((key, i) => {
                const ns = reps.map((x) => x[key]);
                return (
                  <tr key={key}>
                    <td>
                      {
                        [
                          "Fills per member-year",
                          "Net plan PMPM",
                          "Total PMPM trend",
                          "Top 1% net share",
                          "Specialty net share",
                          "Non-specialty generic rate",
                          "Received / gross",
                        ][i]
                      }
                    </td>
                    {[ns[0], Math.min(...ns), Math.max(...ns)].map((n, j) => (
                      <td key={j}>{format(key, n)}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </details>
      </section>
      <section id="contract">
        <small>2024 contract sensitivity · hypothetical</small>
        <h2>Would a rebate floor change the result?</h2>
        <p>
          Starting rates use the commercial schedule in{" "}
          <a
            target="_blank"
            rel="noreferrer"
            href="https://apps.mesaaz.gov/purchasingcontracts/Documents/%7B00E66556-47E7-4E44-929C-B93530D0C379%7D_0.pdf#page=2"
          >
            Mesa’s public MedImpact amendment
          </a>
          . For this comparison, apply each minimum to all net brand or
          specialty fills in its group. Actual exclusions and payment terms may
          differ.
        </p>
        <table>
          <thead>
            <tr>
              <th>Group</th>
              <th>Net fills</th>
              <th>Earned / fill</th>
              <th>Floor $ / fill</th>
              <th>Additional minimum</th>
              <th>Balance due under test</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>
                  {r.key === "Retail"
                    ? "Retail 30"
                    : r.key === "Retail90"
                      ? "Retail 90"
                      : r.key}
                </td>
                <td>{r.fills.toLocaleString("en-US")}</td>
                <td>{usd(r.earned / r.fills)}</td>
                <td>
                  <input
                    style={{ width: 115 }}
                    aria-label={r.key + " floor"}
                    type="number"
                    min={0}
                    max={100000}
                    step=".01"
                    value={rates[r.key]}
                    onChange={(e) =>
                      setRates({
                        ...rates,
                        [r.key]: Math.min(
                          100000,
                          Math.max(0, Number(e.target.value)),
                        ),
                      })
                    }
                  />
                </td>
                <td>{usd(r.short)}</td>
                <td>{usd(r.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Unpaid earned credits <b>{usd(current.rebate)}</b> + incremental floor
          protection <b>{usd(additional)}</b> ={" "}
          <b>{usd(current.rebate + additional)}</b>. Each group uses the greater
          of earned credits or the floor, less receipts. No cross-group offsets.
          These test amounts do not change Summit’s ledger.
        </p>
        <div className="exp-controls">
          <button onClick={() => setRates(floors)}>
            Restore example rates
          </button>
          <a href="/reports?driver=rebate#ledger">Inspect unpaid credits</a>
          <Link href="/?view=actions&driver=rebate">Plan a review →</Link>
        </div>
      </section>
    </>
  );
}
