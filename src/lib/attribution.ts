import annual from "./attribution.json";
import { summit, type Group } from "./employer";
import audit from "./audit-employer.json";
import fixture from "./control.json";
import { compactMoney, money } from "./format";

export type Product = { days: number; combined: number; member: number; month: string };
export type Period = { users: number; products: Record<string, Product> };

function totals({ products, users }: Period) {
  return Object.values(products).reduce((s, p) => ({
    days: s.days + p.days,
    combined: s.combined + p.combined,
    member: s.member + p.member,
    users,
  }), { days: 0, combined: 0, member: 0, users });
}

// Sequential substitution, in cents. Rounding the intermediate totals keeps
// the bridge additive. New products enter at current rates in the mix step.
export function attribute(before: Period, after: Period) {
  const a = totals(before), b = totals(after);
  // Cumulative rounding preserves both the product totals and the four
  // effects to the cent. New products enter the mix at their observed cost.
  let priorCost=0, repriced=0, volume=0, mix=0;
  const products = [...new Set([...Object.keys(before.products), ...Object.keys(after.products)])]
    .map(name => {
      const prev = before.products[name], next = after.products[name];
      const start = prev?.combined ?? 0, end = next?.combined ?? 0;
      priorCost += start;
      repriced += prev?.days ? (next?.days ?? 0)*start/prev.days : end;
      const nextVolume = a.days ? Math.round(priorCost*b.days/a.days) : 0;
      const nextMix = Math.round(repriced);
      const atVolume = nextVolume-volume, atMix=nextMix-mix;
      volume=nextVolume;
      mix=nextMix;
      const member=(prev?.member ?? 0)-(next?.member ?? 0);
      const effects=[atVolume-start,atMix-atVolume,end-atMix,member];
      return { name, month: next?.month || prev.month, cents:end-start+member, effects };
    }).sort((x, y) => Math.abs(y.cents) - Math.abs(x.cents));
  const parts = [
    { label: "Utilization", cents: volume - a.combined },
    { label: "Drug mix", cents: mix - volume },
    { label: "Unit cost", cents: b.combined - mix },
    { label: "Member contribution", cents: a.member - b.member },
  ];
  return { a, b, parts, products, change: b.combined - b.member - a.combined + a.member };
}

export function explain(id: Group, history = summit, periods?: Partial<Record<Group, Period>>[]) {
  const { current } = history;
  // JSON imports infer optional keys for products introduced during 2024.
  const [before, after] = (periods ?? (history.audit ? audit.attribution : history.control ? fixture.attribution : annual)) as Partial<Record<Group, Period>>[];
  const empty = { users: 0, products: {} };
  const detail = attribute(before[id] ?? empty, after[id] ?? empty);
  if (detail.parts.every(p => p.cents === 0)) {
    return {
      detail, headline: "Costs held steady",
      summary: money(current[id] / 100) + " in each period. Days supplied, product mix, cost per day and member payments were unchanged.",
    };
  }
  const [main] = [...detail.parts].sort((x,y) => Math.abs(y.cents) - Math.abs(x.cents));
  const verb = main.cents > 0 ? "added" : "offset";
  const headline = main.label + " " + verb + " " + compactMoney(Math.abs(main.cents) / 100);
  const lead = detail.products[0];
  const summary = headline + ". " + lead.name + " had the largest product change, " +
    (lead.cents < 0 ? "down " : "up ") + compactMoney(Math.abs(lead.cents) / 100) + ".";
  return { detail, headline, summary };
}
