"use client";

import { useState } from "react";
import { reconcile, type EventRow } from "@/lib/claims/ledger";
import { Change } from "./Change";
import { money } from "@/lib/format";

export function Ledger({ rows, driver }: { rows: EventRow[]; driver: string }) {
  const [scope, setScope] = useState(driver);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const filtered = rows.filter(
    (r) =>
      (!scope || r.driver === scope) &&
      Object.values(r)
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const total = reconcile(filtered);
  const columns = [
    "id",
    "kind",
    "member",
    "drug",
    "date",
    "baseline",
    "paid",
    "delta",
  ] as const;

  function download() {
    const csv = [
      columns.join(","),
      ...filtered.map((r) =>
        columns.map((k) => JSON.stringify(r[k])).join(","),
      ),
    ].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "rxnext-synthetic-events.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <section id="ledger" className="report-panel report-lineage ledger">
      <header>
        <div>
          <span>Synthetic ledger · September 2026</span>
          <h2>{filtered.length.toLocaleString("en-US")} matching events</h2>
        </div>
        <button onClick={download}>Download CSV ↓</button>
      </header>
      <div className="ledger-tools">
        <select
          aria-label="Ledger scope"
          value={scope}
          onChange={(e) => {
            setScope(e.target.value);
            setPage(0);
          }}
        >
          <option value={driver}>Selected driver</option>
          <option value="">All events</option>
          <option value="other">Unallocated</option>
        </select>
        <input
          aria-label="Search ledger"
          placeholder="Find drug, member or event"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
        />
        <strong>
          {money(total.baseline, 2)} → {money(total.paid, 2)}
        </strong>
        <span>Cost change <Change as="b" value={total.delta} format="money" digits={2} /></span>
      </div>
      <div className="ledger-scroll">
        <table>
          <thead>
            <tr>
              {[
                "Event",
                "Type",
                "Member",
                "Drug / event",
                "Date",
                "Baseline",
                "Projected",
                "Change",
              ].map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(page * 8, page * 8 + 8).map((r) => (
              <tr key={r.id}>
                {columns.map((k) => (
                  <td key={k}>
                    {k === "delta" ? <Change value={r.delta} format="money" digits={2} /> : typeof r[k] === "number" ? money(Number(r[k]), 2) : r[k]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ledger-tools">
        <button disabled={!page} onClick={() => setPage(page - 1)}>
          ← Previous
        </button>
        {filtered.length
          ? page + 1 + " / " + Math.ceil(filtered.length / 8)
          : "No matches"}
        <button
          disabled={(page + 1) * 8 >= filtered.length}
          onClick={() => setPage(page + 1)}
        >
          Next →
        </button>
        <details>
          <summary>How this reconciles</summary>
          Synthetic allocations use 91.8% of monthly change across four drivers.
          The balance is unallocated. The initial payment and reversal cancel.
          Rejected events contribute zero. Settlement rows model cost exposure.
          Select all events and clear search to reconcile the plan. Figures are
          simulated, including confidence and utilization assumptions.
        </details>
      </div>
    </section>
  );
}
