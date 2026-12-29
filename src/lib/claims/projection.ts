import { generateLedger, reconcile } from "./ledger";
import { demoClaimsSnapshot } from "@/lib/claims/demo";
import type { PbmClaimsSnapshot } from "@/lib/claims/types";

export type DemoProjectionInputs = {
  planName: string;
  lives: number;
  annualSpend: number;
  trendPercent: number;
  specialtySharePercent: number;
  pressurePoint: "balanced" | "glp1" | "specialty" | "biosimilar" | "rebates";
};

export const defaultProjectionInputs: DemoProjectionInputs = {
  planName: "ACME Holdings",
  lives: 49_954,
  annualSpend: 48_240_000,
  trendPercent: 18.4,
  specialtySharePercent: 52,
  pressurePoint: "glp1",
};

const pressureWeights: Record<DemoProjectionInputs["pressurePoint"], number[]> =
  {
    balanced: [0.36, 0.27, 0.2, 0.17],
    glp1: [0.45, 0.24, 0.18, 0.13],
    specialty: [0.28, 0.43, 0.16, 0.13],
    biosimilar: [0.3, 0.22, 0.14, 0.34],
    rebates: [0.3, 0.2, 0.36, 0.14],
  };

function usd(value: number, digits = 0): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: Math.abs(value) >= 1_000_000 ? "compact" : "standard",
    maximumFractionDigits: Math.abs(value) >= 1_000_000 ? 2 : digits,
  }).format(value);
}

export function sanitizeProjectionInputs(
  input: DemoProjectionInputs,
): DemoProjectionInputs {
  return {
    planName: input.planName.trim() || defaultProjectionInputs.planName,
    lives: Math.min(
      100000000,
      Math.max(
        100,
        Math.round(Number(input.lives) || defaultProjectionInputs.lives),
      ),
    ),
    annualSpend: Math.min(
      1e12,
      Math.max(
        100_000,
        Number(input.annualSpend) || defaultProjectionInputs.annualSpend,
      ),
    ),
    trendPercent: Math.min(50, Math.max(-20, Number(input.trendPercent) || 0)),
    specialtySharePercent: Math.min(
      100,
      Math.max(0, Number(input.specialtySharePercent) || 0),
    ),
    pressurePoint: Object.hasOwn(pressureWeights, input.pressurePoint)
      ? input.pressurePoint
      : "balanced",
  };
}

/**
 * Produce the normalized snapshot consumed by Reports. A future PBM connector can
 * replace this adapter without changing the reporting or opportunity workflow.
 */
export function buildProjectionSnapshot(raw: DemoProjectionInputs) {
  const input = sanitizeProjectionInputs(raw);
  const baselineMonthly = Math.round((input.annualSpend * 100) / 12) / 100;
  const projectedMonthly =
    Math.round(baselineMonthly * (100 + input.trendPercent)) / 100;
  const monthlyDelta = projectedMonthly - baselineMonthly;
  const projectedPmpm = projectedMonthly / input.lives;
  const baselinePmpm = baselineMonthly / input.lives;
  const pmpmDelta = projectedPmpm - baselinePmpm;

  const specialtyFactor = Math.max(0.5, input.specialtySharePercent / 52);
  const rawWeights = pressureWeights[input.pressurePoint].map(
    (weight, index) =>
      index === 1 || index === 3 ? weight * specialtyFactor : weight,
  );
  const weightTotal = rawWeights.reduce((sum, weight) => sum + weight, 0);
  const weights = rawWeights.map((weight) => weight / weightTotal);

  const ledger = generateLedger(
    demoClaimsSnapshot.drivers,
    Math.round(baselineMonthly * 100),
    Math.round(monthlyDelta * 100),
    weights,
    input.lives,
  );
  const total = reconcile(ledger);
  if (total.paid !== projectedMonthly || total.baseline !== baselineMonthly)
    throw Error("Ledger mismatch");
  const drivers = demoClaimsSnapshot.drivers.map((driver) => {
    const lineage = ledger.filter((row) => row.driver === driver.id);
    const dollars = reconcile(lineage).delta;
    const claims =
      lineage.filter((row) => row.kind === "paid").length -
      lineage.filter((row) => row.kind === "reversal").length;
    return {
      ...driver,
      dollars,
      pmpm: dollars / input.lives,
      claims,
      lineage,
      evidence:
        lineage.length +
        " simulated events · " +
        usd(dollars, 2) +
        " monthly change from the modeled baseline.",
    };
  });
  const explainedDelta = reconcile(
    ledger.filter((row) => row.driver !== "other"),
  ).delta;
  const opportunities = demoClaimsSnapshot.opportunities.map((item) => {
    const driver = drivers.find((d) => d.id === item.id)!;
    const value = Math.max(0, driver.dollars);
    return {
      ...item,
      value,
      annual: Math.round(value * 1200) / 100,
      stage: value ? item.stage : "Monitoring",
    };
  });

  return {
    ledger,
    scope: {
      periodLabel: "Illustrative year 1",
      populationLives: input.lives,
      basis: "User-entered assumptions · Illustrative",
      comparison: `${input.trendPercent.toFixed(1)}% trend projection`,
    },
    kpis: [
      {
        id: "net-spend",
        label: "Projected monthly spend",
        valueLabel: usd(projectedMonthly),
        delta: monthlyDelta,
        deltaLabel: "vs. current baseline",
        percent: input.trendPercent,
        higherIsWorse: true,
      },
      {
        id: "net-pmpm",
        label: "Projected PMPM",
        valueLabel: usd(projectedPmpm, 2),
        delta: pmpmDelta,
        deltaDigits: 2,
        deltaLabel: "vs. current baseline",
        percent: input.trendPercent,
        higherIsWorse: true,
      },
      {
        id: "forecast",
        label: "Projected annual spend",
        valueLabel: usd(projectedMonthly * 12),
        delta: monthlyDelta * 12,
        deltaLabel: "annualized variance",
        percent: input.trendPercent,
        higherIsWorse: true,
      },
      {
        id: "explained",
        label: "Modeled variance",
        valueLabel: "91.8%",
        delta: explainedDelta,
        deltaLabel: "allocated to illustrative drivers",
        higherIsWorse: true,
        chipLabel: "Projection",
        chipTone: "neutral",
      },
    ],
    drivers,
    opportunities,
  } satisfies PbmClaimsSnapshot & { ledger: typeof ledger };
}
