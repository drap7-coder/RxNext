import {
  defaultProjectionInputs as base,
  type DemoProjectionInputs,
} from "./claims";
import { employer, restoreEmployer } from "./employer";
export const clients: DemoProjectionInputs[] = [
  employer,
  base,
  {
    planName: "Harborline Foods",
    lives: 22600,
    annualSpend: 31600000,
    trendPercent: 14.2,
    specialtySharePercent: 63,
    pressurePoint: "specialty",
  },
  {
    planName: "Juniper Works",
    lives: 8100,
    annualSpend: 10800000,
    trendPercent: 9.6,
    specialtySharePercent: 41,
    pressurePoint: "rebates",
  },
];
export const projectionKey = "rxnext-client-v2";
export const steps = ["Validate", "Client review", "Pilot", "Measure"];
export const recommendations: Record<string, [string, string, string]> = {
  glp1: [
    "Review GLP-1 access",
    "Separate new starts from continuing therapy. Compare eligibility rules and verify continuity protections with the clinical team.",
    "Track persistence and denied fills alongside cost per treated member.",
  ],
  specialty: [
    "Evaluate infusion settings",
    "Compare allowed costs across eligible sites. Check clinical exceptions, network capacity and travel distance before suggesting a change.",
    "Track missed infusions, travel burden and cost per episode.",
  ],
  rebate: [
    "Reconcile rebate timing",
    "Match settlement records to contract periods. Separate delayed payments from permanent shortfalls before forecasting recovery.",
    "Track outstanding balances and days to settlement.",
  ],
  biosimilar: [
    "Review preferred alternatives",
    "Compare net cost after rebates. Validate formulary exceptions, provider readiness and transition support.",
    "Track net cost per course and treatment interruptions.",
  ],
};
export type Case = {
  owner: string;
  due: string;
  stage: number;
  adoption: number;
  reduction: number;
  cost: number;
  candidate: string;
  decision?: { solution: string; stage: number; net: number; updated: string };
  progress: number;
  notes: string;
};
export function caseKey(plan: DemoProjectionInputs, id: string) {
  // Keep decisions based on a different population in their original browser keys.
  plan = restoreEmployer(plan);
  return (
    "rxnext-review-v1:" +
    JSON.stringify([
      plan.planName,
      plan.lives,
      plan.annualSpend,
      plan.trendPercent,
      plan.specialtySharePercent,
      plan.pressurePoint,
      id,
    ])
  );
}
export function readCase(
  plan: DemoProjectionInputs,
  id: string,
  owner: string,
): Case {
  const initial = {
    owner,
    due: "2027-02-15",
    stage: 0,
    adoption: 35,
    reduction: 18,
    cost: 85000,
    candidate: "Pending diligence",
    progress: 75,
    notes: "",
  };
  try {
    return {
      ...initial,
      ...JSON.parse(localStorage.getItem(caseKey(plan, id)) || "{}"),
    };
  } catch {
    return initial;
  }
}
export function economics(annual: number, c: Case) {
  const gross = (Math.max(0, annual) * c.adoption * c.reduction) / 10000;
  return {
    gross,
    net: gross - c.cost,
    simulated: (gross * c.progress) / 100 - c.cost,
  };
}

export const historicalReviews: typeof recommendations = {
  ...recommendations,
  specialty: [
    "Review specialty utilization",
    "Compare drug mix, days supplied and unit costs in the specialty channel excluding adalimumab. Validate high-cost outliers with the account team.",
    "Track net cost per treated member and gaps in therapy.",
  ],
  rebate: [
    "Reconcile unpaid rebates",
    "Compare claim-level contractual credits with receipts. Verify settlement deadlines before classifying a balance as recoverable.",
    "Track the unpaid balance and validate any recovery against remittances.",
  ],
  biosimilar: [
    "Review adalimumab switching",
    "Compare Humira and Hyrimoz fills after modeled rebates. A fall in spend is not a new savings opportunity.",
    "Monitor changes in net cost per fill and access.",
  ],
};
