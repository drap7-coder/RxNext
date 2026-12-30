import experience from "./experience.json";
import {
  getPbmClaimsData,
  buildProjectionSnapshot,
  type DemoProjectionInputs,
} from "./claims";


export const { months, years } = experience;
export const [prior, current] = years;
export const employer: DemoProjectionInputs = {
  planName: "Summit Industries",
  lives: current.lives / 12,
  annualSpend: prior.net / 100,
  trendPercent:
    (current.net / current.lives / (prior.net / prior.lives) - 1) * 100,
  specialtySharePercent: (100 * current.channels.Specialty.net) / current.net,
  pressurePoint: "glp1",
};
// Migrate only exact, previously published demo selections. Leave custom plans alone.
export const previousSummit = {...employer, lives:46000, annualSpend:54328346.68,
  trendPercent:7.048732575198624,specialtySharePercent:44.841107887346894};
export const priorLargeSummit = {...employer, lives:46000, annualSpend:53619951.82,
  trendPercent:7.116938677622264,specialtySharePercent:45.52268508322485};
export function restoreEmployer(p: DemoProjectionInputs) {
  return [previousSummit, priorLargeSummit].some(seed =>
    JSON.stringify(p) === JSON.stringify(seed)) ? employer : p;
}
export const historical = (p: DemoProjectionInputs) =>
  JSON.stringify(restoreEmployer(p)) === JSON.stringify(employer);
export const names = {
  glp1: "GLP-1 therapies",
  specialty: "Other specialty",
  biosimilar: "Adalimumab",
  rebate: "Rebate timing",
  other: "Other traditional",
};
export type Group = keyof typeof names;
export function annualDelta(group: Group) {
  return (current[group] - prior[group]) / 100;
}
/** Contribution to overall net PMPM trend in percentage points, using prior total PMPM as the base. */
export function trendImpact(group: Group) {
  const change = current[group] / current.lives - prior[group] / prior.lives;
  return 100 * change / (prior.net / prior.lives);
}
export function clientSnapshot(plan: DemoProjectionInputs) {
  getPbmClaimsData();
  if (!historical(plan)) {
    const p = buildProjectionSnapshot(plan);
    return {
      drivers: p.drivers.map((d) => ({ ...d, events: d.lineage.length })),
      opportunities: p.opportunities,
      delta: p.kpis[0].delta,
      balance: p.ledger.at(-1)!.delta,
      count: p.ledger.length,
    };
  }
  const reviews = [
    ["glp1", "OPP-2094", "Clinical strategy"],
    ["specialty", "OPP-2088", "Network strategy"],
    ["biosimilar", "OPP-2071", "Formulary"],
    ["rebate", "OPP-2079", "Finance"],
    ["other", "OPP-2095", "Pharmacy strategy"],
  ] as const;
  const drivers = reviews.map(([id, code, owner]) => ({
    id, code, owner, name: names[id], dollars: annualDelta(id) / 12,
    events: id === "rebate" ? 0 : years.reduce((s, y) => s + y.groups[id].events, 0),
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
