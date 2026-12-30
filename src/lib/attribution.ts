import annual from "./attribution.json";
import { summit, type Group } from "./employer";
import fixture from "./control.json";
import { compactMoney, money } from "./format";

type Product = { days: number; combined: number; member: number; month: string };
type Period = { users: number; products: Record<string, Product> };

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
  const volume = a.days ? Math.round(a.combined * b.days / a.days) : 0;
  const mix = Math.round(Object.entries(after.products).reduce((sum, [name, p]) => {
    const base = before.products[name];
    return sum + (base?.days ? p.days * base.combined / base.days : p.combined);
  }, 0));
  const parts = [
    { label: "Days supplied", cents: volume - a.combined },
    { label: "Product mix", cents: mix - volume },
    { label: "Cost per day", cents: b.combined - mix },
    { label: "Cost sharing effect", cents: a.member - b.member },
  ];
  const products = [...new Set([...Object.keys(before.products), ...Object.keys(after.products)])]
    .map(name => {
      const prev = before.products[name], next = after.products[name];
      const net = (p?: Product) => p ? p.combined - p.member : 0;
      return { name, month: next?.month || prev.month, cents: net(next) - net(prev) };
    }).sort((x, y) => Math.abs(y.cents) - Math.abs(x.cents));
  return { a, b, parts, products, change: b.combined - b.member - a.combined + a.member };
}

export function explain(id: Group, history = summit) {
  const { current, prior } = history;
  // JSON imports infer optional keys for products introduced during 2024.
  const [before, after] = (history.control ? fixture.attribution : annual) as Partial<Record<Exclude<Group, "rebate">, Period>>[];
  if (id === "rebate") {
    const timing = current.rebate - prior.rebate;
    return {
      summary: money(timing / 100) + " in additional earned credits remained unpaid at cutoff. Check the settlement schedule before assuming a loss.",
      headline: "Rebate timing explains the difference",
      detail: null,
    };
  }
  const empty = { users: 0, products: {} };
  const detail = attribute(before[id] ?? empty, after[id] ?? empty);
  if (detail.parts.every(p => p.cents === 0)) {
    return {
      detail, headline: "Costs held steady",
      summary: money(current[id] / 100) + " in each year. Days supplied, product mix, cost per day and member payments were unchanged.",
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
