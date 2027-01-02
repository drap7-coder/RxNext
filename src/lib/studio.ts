import {
  defaultProjectionInputs as base,
  sanitizeProjectionInputs,
  type DemoProjectionInputs,
} from "./claims";
import { offers } from "./claims/interventions.mjs";
import { employer, historyFor, control, audit, restoreEmployer, previousCreditBasis } from "./employer";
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
    pressurePoint: "network",
  },
  control.employer,
  audit.employer,
];
export const projectionKey = "rxnext-client-v2";
// Check for exact historical fixtures before applying the minimums for projections.
export function readSelectedPlan(): DemoProjectionInputs {
  const client = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("client");
  if (client === "audit-test" || client === "glp1-test" || client === "summit") {
    const plan = client==="audit-test" ? audit.employer : client === "glp1-test" ? control.employer : employer;
    try { localStorage.setItem(projectionKey, JSON.stringify(plan)); } catch {}
    return plan;
  }
  try {
    const raw = localStorage.getItem(projectionKey);
    if (raw) {
      const stored = JSON.parse(raw);
      if (stored?.pressurePoint === "rebates") stored.pressurePoint = "network";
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
  network: [
    "Compare retail pharmacy prices",
    "Check preferred pricing for the same drug, quantity and days supplied.",
    "Track transfer completion, access and net cost per fill.",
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
    (historyFor(plan) ? "rxnext-claims-v2:" : "rxnext-review-v1:") +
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
    adoption: report ? (report.source ? 100 : 70) : 35,
    reduction: report ? 100 : 18,
    cost: report?.source ? 0 : report && id === "contract" ? 15000 : 85000,
    candidate: "Pending diligence",
    progress: report?.control ? 100 : 75,
    notes: "",
  };
  if (typeof window==="undefined") return initial;
  try {
    const saved = localStorage.getItem(caseKey(plan, id));
    if (saved) return {...initial, ...JSON.parse(saved)};
    // Keep prior notes and ownership without applying old growth-based economics.
    if (report && !report.audit) {
      const old = report.control ? plan : previousCreditBasis;
      const key = "rxnext-review-v1:" + JSON.stringify([old.planName, old.lives, old.annualSpend,
        old.trendPercent, old.specialtySharePercent, old.pressurePoint, id]);
      const legacy = JSON.parse(localStorage.getItem(key) || "null");
      if (legacy) return {...initial, owner:legacy.owner ?? owner, notes:legacy.notes ?? "", due:legacy.due ?? initial.due};
    }
    return initial;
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

export const historicalReviews: typeof recommendations = Object.fromEntries(
  Object.entries(offers).map(([id, offer]) => [id, [offer.name, offer.check, offer.measure]]),
);

// Whole percentages are the smallest increments on the scenario sliders.
// Compute the smallest feasible rate by checking the same model as the UI.
export function decision(annual: number, c: Terms) {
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
  const title = annual <= 0 ? "Monitor plan cost"
    : gross === 0 ? "Validate the assumptions"
    : net < 0 ? "Renegotiate before committing"
    : simulated < 0 ? "Hold funding until the case improves"
    : simulated === 0 ? "Build a margin above break-even"
    : "Validate a limited pilot";
  const rationale = annual <= 0 ? "No positive savings are modeled. Confirm the trend and check member access."
    : gross === 0 ? "The current adoption and reduction assumptions generate no gross savings."
    : net < 0 ? "Even full attainment falls short of the proposed cost."
    : simulated < 0 ? "The full case covers costs, but the selected attainment does not."
    : simulated === 0 ? "The selected case just covers costs. Test a lower fee before proceeding."
    : "The selected case covers costs. Confirm eligible volume, access protections and pricing before funding.";
  return { title, rationale, limit, gap, adoption, attainment };
}
