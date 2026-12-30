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
  specialty: "Other specialty",
  biosimilar: "Adalimumab",
  rebate: "Rebate timing",
  other: "Other traditional",
};
export type Group = keyof typeof names;

export const { months, years } = experience;
export const [prior, current] = years;
export type ReportYear = Omit<typeof current, "groups" | "channels" | "drugs"> & {
  groups: Partial<Record<Exclude<Group, "rebate">, { events: number; fills: number; net: number }>>;
  channels: Record<string, { fills: number; net: number }>;
  drugs: Partial<Record<string, { fills: number; net: number }>>;
};
type Periods = { months: typeof months; years: ReportYear[] };

function reportingHistory(source: Periods, planName: string, distinct: number, control: boolean) {
  const [prior, current] = source.years;
  const employer: DemoProjectionInputs = {
    planName,
    lives: current.lives / 12,
    annualSpend: prior.net / 100,
    trendPercent: (current.net / current.lives / (prior.net / prior.lives) - 1) * 100,
    specialtySharePercent: "Specialty" in current.channels ? (100 * current.channels.Specialty.net) / current.net : 0,
    pressurePoint: "glp1",
  };
  const groups = (Object.keys(names) as Group[]).filter(id => id === "rebate"
    ? !!(prior.earned || current.earned)
    : !!(prior.groups[id]?.events || current.groups[id]?.events));
  return {
    groups, employer, prior, current, months: source.months, distinct, control,
    annualDelta: (id: Group) => (current[id] - prior[id]) / 100,
    trendImpact: (id: Group) => {
      const change = current[id] / current.lives - prior[id] / prior.lives;
      return 100 * change / (prior.net / prior.lives);
    },
  };
}
export const summit = reportingHistory(experience, "Summit Industries", population.distinct, false);
export const control = reportingHistory(fixture, "Test Employer · GLP-1", 1, true);
export const { employer, annualDelta, trendImpact } = summit;
export type ReportingHistory = typeof summit;
// Migrate only exact, previously published demo selections. Leave custom plans alone.
export const previousSummit = {...employer, lives:46000, annualSpend:54328346.68,
  trendPercent:7.048732575198624,specialtySharePercent:44.841107887346894};
export const priorLargeSummit = {...employer, lives:46000, annualSpend:53619951.82,
  trendPercent:7.116938677622264,specialtySharePercent:45.52268508322485};
export function restoreEmployer(p: DemoProjectionInputs) {
  return [previousSummit, priorLargeSummit].some(seed =>
    JSON.stringify(p) === JSON.stringify(seed)) ? employer : p;
}
export function historyFor(p: DemoProjectionInputs) {
  const key = JSON.stringify(restoreEmployer(p));
  return [summit, control].find(h => JSON.stringify(h.employer) === key);
}
export const historical = (p: DemoProjectionInputs) => !!historyFor(p);
export function clientSnapshot(plan: DemoProjectionInputs) {
  getPbmClaimsData();
  const history = historyFor(plan);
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
  const reviews = [
    ["glp1", "OPP-2094", "Clinical strategy"],
    ["specialty", "OPP-2088", "Network strategy"],
    ["biosimilar", "OPP-2071", "Formulary"],
    ["rebate", "OPP-2079", "Finance"],
    ["other", "OPP-2095", "Pharmacy strategy"],
  ] as const;
  const drivers = reviews.filter(([id]) => history.groups.includes(id)).map(([id, code, owner]) => ({
    id, code, owner, name: names[id], dollars: annualDelta(id) / 12,
    events: id === "rebate" ? 0 : [prior, current].reduce((s, y) => s + (y.groups[id]?.events ?? 0), 0),
  }));
  return {
    drivers,
    opportunities: drivers.map(({id, code, owner, name}) => {
      // Settlement timing and declines are reviews, never a recurring savings base.
      const annual = id === "rebate" ? 0 : Math.max(0, annualDelta(id));
      return {
        id, code, owner,
        name: name + " review",
        driver: name,
        value: annual / 12,
        annual,
        stage: id === "rebate" ? "Reconcile" : annual ? "Validate" : "Monitoring",
      };
    }),
    delta: (current.net - prior.net) / 1200,
    balance: 0,
    count: prior.events + current.events,
  };
}
