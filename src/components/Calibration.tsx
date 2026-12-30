"use client";
import { pct } from "@/lib/format";
import { mix, oldMix } from "@/lib/validation";
import { current } from "@/lib/employer";
import { money } from "@/lib/format";
import reps from "@/lib/replicates.json";


const format = (key: string, n: number) =>
  key === "pmpm" ? money(n, 2) : key === "fills" ? n.toFixed(2) : pct(n);
export function Calibration() {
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
                          "Plan + member PMPM trend, excl. admin",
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
    </>
  );
}
