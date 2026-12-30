import {
  defaultProjectionInputs as base,
  sanitizeProjectionInputs,
  type DemoProjectionInputs,
} from "./claims";
import { employer, historyFor, control, restoreEmployer } from "./employer";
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
  control.employer,
];
export const projectionKey = "rxnext-client-v2";
// Check for exact historical fixtures before applying the minimums for projections.
export function readSelectedPlan(): DemoProjectionInputs {
  if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("client") === "glp1-test") {
    try { localStorage.setItem(projectionKey, JSON.stringify(control.employer)); } catch {}
    return control.employer;
  }
  try {
    const raw = localStorage.getItem(projectionKey);
    if (raw) {
      const stored = JSON.parse(raw);
      return historyFor(stored)?.employer ?? restoreEmployer(sanitizeProjectionInputs(stored));
    }
  } catch { /* Use the first synthetic employer if the saved plan is unavailable. */ }
  return employer;
}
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
  implementation?: number;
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
  const report = historyFor(plan);
  const initial = {
    owner,
    due: "2027-02-15",
    stage: 0,
    adoption: 35,
    reduction: 18,
    cost: report && (report.control || id === "rebate" || id === "biosimilar") ? 0 : 85000,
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
type Terms = Pick<Case, "adoption" | "reduction" | "progress" | "cost">;
export function economics(annual: number, c: Terms) {
  // Use the same unrounded inputs for full and selected attainment.
  const exposure = Math.round(Math.max(0, annual) * 100);
  const cost = Math.round(c.cost * 100);
  const gross = exposure * c.adoption * c.reduction;
  const full = Math.round(gross / 10000);
  const selected = Math.round(gross * c.progress / 1000000);
  return { gross: full / 100, net: (full - cost) / 100, simulated: (selected - cost) / 100 };
}

export const historicalReviews: typeof recommendations = {
  ...recommendations,
  other: [
    "Review traditional drug costs",
    "Compare the largest product increases with changes in days supplied. Reprice the same products across eligible channels and check rebate exclusions.",
    "Track cost per day, member payments and refill gaps outside GLP-1 and specialty.",
  ],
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

// Whole percentages are the smallest increments on the scenario sliders.
// Compute the smallest feasible rate by checking the same model as the UI.
export function decision(annual: number, c: Terms, timing = false) {
  const { net, gross, simulated } = economics(annual, c);
  const limit = economics(annual, {...c, cost:0}).simulated;
  const threshold = (key: "progress" | "adoption") => {
    for (let rate = 0; rate <= 100; rate++) {
      if (economics(annual, { ...c, [key]: rate }).simulated >= 0) return rate;
    }
    return null;
  };
  const adoption = threshold("adoption");
  const attainment = threshold("progress");
  const gap = Math.max(0, -simulated);
  const title = timing ? "Reconcile outstanding credits"
    : annual <= 0 ? "Monitor plan cost"
    : gross === 0 ? "Validate the assumptions"
    : net < 0 ? "Renegotiate before committing"
    : simulated < 0 ? "Hold funding until the case improves"
    : simulated === 0 ? "Build a margin above break-even"
    : "Validate a limited pilot";
  const rationale = timing ? "Match the balance to remittances. Collecting an earned credit creates no recurring savings."
    : annual <= 0 ? "There is no positive increase to target. Confirm the trend and check member access."
    : gross === 0 ? "The current adoption and reduction assumptions generate no gross savings."
    : net < 0 ? "Even full attainment falls short of the proposed cost."
    : simulated < 0 ? "The full case covers costs, but the selected attainment does not."
    : simulated === 0 ? "The selected case just covers costs. Test a lower fee before proceeding."
    : "The selected case covers costs. Confirm eligible volume, access protections and pricing before funding.";
  return { title, rationale, limit, gap, adoption, attainment };
}
