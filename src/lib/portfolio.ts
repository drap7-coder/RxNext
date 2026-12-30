import type { DemoProjectionInputs } from "./claims";
import type { Opportunity } from "./opportunities";
import { historyFor } from "./employer";
import { caseKey, economics, type Case } from "./studio";

export const portfolioKey = (plan: DemoProjectionInputs) => caseKey(plan, "portfolio");
export type ReviewRow = { item: Opportunity; record: Case };
const cents = (amount: number) => Math.round(amount * 100);

// A cleared selection is meaningful. Only start a new portfolio with the two
// largest priced opportunities when there is no previous choice.
export function selectedIds(items: Opportunity[], saved: string | null) {
  const ids = items.map(o=>o.id);
  if (saved !== null) {
    try {
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) return ids.filter(id=>parsed.includes(id));
    } catch { /* Fall back to the initial demonstration. */ }
  }
  return [...items].filter(o=>o.annual>0).sort((a,b)=>b.annual-a.annual).slice(0,2).map(o=>o.id);
}

export function modelPortfolio(plan: DemoProjectionInputs, worklist: ReviewRow[], ids: string[]) {
  const coverage = historyFor(plan)?.portfolio.coverage;
  const wanted = new Set(ids);
  const rows = [...worklist].sort((a,b)=>b.item.annual-a.item.annual).map(({item,record})=>{
    const { simulated } = economics(item.annual,record);
    const cost = cents(record.cost);
    return {item,record,cost,net:cents(simulated),potential:cents(item.annual),picked:wanted.has(item.id)};
  });
  const selected = rows.filter(r=>r.picked);
  const included = new Set(selected.map(r=>r.item.id));
  // Each cohort represents one distinct pattern of claims. A person whose
  // fills qualify for three interventions counts once across the selection.
  const members = coverage?.reduce((n,c)=>n+(c.ids.some(id=>included.has(id)) ? c.count : 0),0);
  const fills = selected.reduce((n,r)=>n+(r.item.screen?.fills??0),0);
  const current = selected.reduce((n,r)=>n+(r.item.screen?.current??0),0);
  const alternative = selected.reduce((n,r)=>n+(r.item.screen?.alternative??0),0);
  const cost = selected.reduce((n,r)=>n+r.cost,0);
  const net = selected.reduce((n,r)=>n+r.net,0);
  const potential = selected.reduce((n,r)=>n+r.potential,0);
  return {
    rows, selected, members, fills, current, alternative, cost, net, potential,
    priced: !!coverage, beforeCosts: net+cost,
    losses: selected.filter(r=>r.net<0).length,
    available: rows.reduce((n,r)=>n+r.potential,0),
    allNet: rows.reduce((n,r)=>n+r.net,0),
  };
}
export type Portfolio = ReturnType<typeof modelPortfolio>;
