import screens from "./screens.json";
import { offers } from "./claims/interventions.mjs";
import type { Opportunity } from "./opportunities";
import auditFixture from "./audit-employer.json";
import fixture from "./control.json";
import { population } from "./claims/synthetic.mjs";
import experience from "./experience.json";
import {
  getPbmClaimsData,
  buildProjectionSnapshot,
  type DemoProjectionInputs,
} from "./claims";


export const names = {
  glp1: "GLP-1 therapies",
  specialty: "Specialty excluding adalimumab",
  biosimilar: "Adalimumab",
  other: "Non-specialty excluding GLP-1s",
};
export type Group = keyof typeof names;

export const { months, years } = experience;
export const [prior, current] = years;
export type ReportYear = Omit<typeof current, "groups" | "channels" | "drugs"> & {
  groups: Partial<Record<Group, { events: number; fills: number; net: number }>>;
  channels: Record<string, { fills: number; net: number }>;
  drugs: Partial<Record<string, { fills: number; net: number }>>;
};
type Periods = { months: typeof months; years: ReportYear[] };

function reportingHistory(dataset: Periods, planName: string, distinct: number, client:"summit"|"glp1-test"|"audit-test") {
  const control=client==="glp1-test", audit=client==="audit-test";
  const source=audit?"audit" as const:control;
  const exceptions=audit?auditFixture.exceptions:[];
  const variance=exceptions.reduce((s,x)=>s+x.variance,0);
  const rebateGap=exceptions.reduce((s,x)=>s+x.expectedRebate-x.credit,0);
  const [prior, current] = dataset.years;
  const employer: DemoProjectionInputs = {
    planName,
    lives: current.lives / 12,
    annualSpend: prior.net / 100,
    trendPercent: (current.net / current.lives / (prior.net / prior.lives) - 1) * 100,
    specialtySharePercent: "Specialty" in current.channels ? (100 * current.channels.Specialty.net) / current.net : 0,
    pressurePoint: "glp1",
  };
  const groups = (Object.keys(names) as Group[]).filter(id => !!(prior.groups[id]?.events || current.groups[id]?.events));
  return {
    client, source, audit, exceptions, variance, rebateGap, groups, employer, prior, current, portfolio:audit?screens.audit:control ? screens.control : screens.summit, months: dataset.months, distinct, control,
    annualDelta: (id: Group) => (current[id] - prior[id]) / 100,
    trendImpact: (id: Group) => {
      const change = current[id] / current.lives - prior[id] / prior.lives;
      return 100 * change / (prior.net / prior.lives);
    },
  };
}
export const summit = reportingHistory(experience, "Summit Industries", population.distinct, "summit");
export const control = reportingHistory(fixture, "Test Employer · GLP-1", 1, "glp1-test");
export const audit = reportingHistory(auditFixture,"Test Employer · PBM audit",2,"audit-test");
export const { employer, annualDelta, trendImpact } = summit;
export type ReportingHistory = typeof summit;
// Migrate only exact, previously published demo selections. Leave custom plans alone.
export const previousSummit = {...employer, lives:46000, annualSpend:54328346.68,
  trendPercent:7.048732575198624,specialtySharePercent:44.841107887346894};
export const priorLargeSummit = {...employer, lives:46000, annualSpend:53619951.82,
  trendPercent:7.116938677622264,specialtySharePercent:45.52268508322485};
export const previousCreditBasis = {...employer, trendPercent:6.230538056419821, specialtySharePercent:44.703656798572};
export function restoreEmployer(p: DemoProjectionInputs) {
  return [previousSummit, priorLargeSummit, previousCreditBasis].some(seed =>
    JSON.stringify(p) === JSON.stringify(seed)) ? employer : p;
}
export function historyFor(p: DemoProjectionInputs) {
  const key = JSON.stringify(restoreEmployer(p));
  return [summit, control, audit].find(h => JSON.stringify(h.employer) === key);
}
export const historical = (p: DemoProjectionInputs) => !!historyFor(p);
export function clientSnapshot(plan: DemoProjectionInputs, history = historyFor(plan), duration = 12) {
  getPbmClaimsData();
  if (!history) {
    const p = buildProjectionSnapshot(plan);
    return {
      drivers: p.drivers.map((d) => ({ ...d, events: d.lineage.length })),
      opportunities: p.opportunities,
      delta: p.kpis[0].delta,
      balance: p.ledger.at(-1)!.delta,
      count: p.ledger.length,
    };
  }
  const { current, prior, annualDelta } = history;
  const drivers = history.groups.map(id => ({
    id, ...offers[id], name: names[id], dollars: annualDelta(id) / duration,
    events: [prior,current].reduce((sum, y) => sum + (y.groups[id]?.events ?? 0), 0),
  }));
  // Historical variance explains costs. Only per-fill bids enter the portfolio.
  const opportunities: Opportunity[] = history.portfolio.items.map(screen => {
    const id = screen.id as keyof typeof offers;
    const { code, owner, name } = offers[id];
    return {
      id, code, owner, name, driver:name, screen,
      value:screen.saving / 1200, annual:screen.saving / 100, stage:"Validate",
    };
  });
  return {
    drivers, opportunities,
    delta: (current.net - prior.net) / (100 * duration),
    balance: 0,
    count: prior.events + current.events,
  };
}
