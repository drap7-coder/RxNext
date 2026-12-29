import type { SpendDriver } from "../report-data";

export type EventRow = {
  id: string;
  member: string;
  drug: string;
  date: string;
  driver: string;
  kind: "paid" | "reversal" | "rejected" | "settlement" | "other";
  baseline: number;
  paid: number;
  delta: number;
};

// Allocate integer cents by cumulative rounding so the last row closes the ledger.
export function allocate(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let cumulative = 0,
    previous = 0;
  return weights.map((weight) => {
    cumulative += weight;
    const end = Math.round(total * (cumulative / sum));
    const amount = end - previous;
    previous = end;
    return amount || 0;
  });
}

export function generateLedger(
  drivers: SpendDriver[],
  baseline: number,
  change: number,
  weights: number[],
  lives: number,
) {
  const deltas = allocate(change, [...weights.map((w) => w * 0.918), 0.082]);
  const bases = allocate(baseline, [...weights.map((w) => w * 0.918), 0.082]);
  const rows: EventRow[] = [];
  drivers.forEach((driver, i) => {
    const settlement = driver.id === "rebate";
    const count = settlement
      ? 2
      : Math.min(
          2500,
          Math.max(4, Math.round((driver.claims * lives) / 49954)),
        );
    const sizes = Array.from(
      { length: count },
      (_, j) => 80 + ((j * 37 + i * 13) % 41),
    );
    const before = allocate(bases[i], sizes);
    const changes = allocate(deltas[i], sizes);
    before.forEach((base, j) => {
      const sample = driver.lineage[j % driver.lineage.length];
      const row: EventRow = {
        id: "SIM-" + driver.id + "-" + String(j + 1).padStart(4, "0"),
        driver: driver.id,
        kind: settlement ? "settlement" : "paid",
        member: settlement
          ? "—"
          : "M-" + String(1 + ((j * 53 + i * 23) % lives)).padStart(5, "0"),
        drug: sample.drug,
        date: "2026-09-" + String(1 + ((j * 7 + i) % 30)).padStart(2, "0"),
        baseline: base / 100,
        delta: changes[j] / 100,
        paid: (base + changes[j]) / 100,
      };
      if (!settlement && j === 0) {
        rows.push(
          { ...row, id: row.id + "-original", baseline: row.paid, delta: 0 },
          {
            ...row,
            id: row.id + "-reverse",
            kind: "reversal",
            baseline: -row.paid,
            paid: -row.paid,
            delta: 0,
          },
          {
            ...row,
            id: row.id + "-reject",
            kind: "rejected",
            baseline: 0,
            paid: 0,
            delta: 0,
          },
        );
      }
      rows.push(row);
    });
  });
  rows.push({
    id: "SIM-other",
    driver: "other",
    kind: "other",
    member: "—",
    drug: "Unallocated balance",
    date: "2026-09-30",
    baseline: bases[4] / 100,
    delta: deltas[4] / 100,
    paid: (bases[4] + deltas[4]) / 100,
  });
  return rows;
}

export function reconcile(rows: EventRow[]) {
  const ids = new Set<string>();
  let paid = 0,
    baseline = 0,
    delta = 0;
  for (const row of rows) {
    const [p, b, d] = [row.paid, row.baseline, row.delta].map((n) =>
      Math.round(n * 100),
    );
    if (
      !row.id ||
      ids.has(row.id) ||
      ![p, b, d].every(Number.isSafeInteger) ||
      p - b !== d ||
      (row.kind === "rejected" && (p !== 0 || b !== 0))
    )
      throw Error("Invalid or duplicate event " + row.id);
    ids.add(row.id);
    paid += p;
    baseline += b;
    delta += d;
  }
  return { paid: paid / 100, baseline: baseline / 100, delta: delta / 100 };
}
