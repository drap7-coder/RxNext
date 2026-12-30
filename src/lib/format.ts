/** Round before assigning a sign, tone or label so a displayed zero stays neutral. */
export function visibleValue(n: number, digits: number) {
  return Math.abs(n) < 0.5 / 10 ** digits ? 0 : n;
}

export function money(n: number, digits = 0) {
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    currencySign: "accounting",
    maximumFractionDigits: digits,
  }).format(visibleValue(n, digits));
}

/** Client summaries stay compact. Claim prices and source reports use money() directly. */
export function summaryMoney(n:number) {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n)<25000) return money(n);
  const amount = Math.abs(n);
  const value = amount>=999500
    ? "$"+Number((amount/1000000).toFixed(2))+"M"
    : "$"+Math.round(amount/1000)+"K";
  return n<0 ? "("+value+")" : value;
}

export function compactMoney(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (n < 0) return visibleValue(n, 0) ? "(" + compactMoney(-n) + ")" : "$0";
  if (n >= 999_500) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}k`;
  return money(n);
}

export function percentLabel(points: number) {
  if (!Number.isFinite(points)) return "—";
  const value = visibleValue(points, 1);
  const body = Math.abs(value).toFixed(1) + "%";
  return value < 0 ? "(" + body + ")" : body;
}

export type ChangeFormat = "money" | "summary" | "compact" | "percent" | "points" | "count";

/** Percent and point inputs are already scaled. Announce direction independently of the arrow. */
export function changeDisplay(value: number, format: ChangeFormat = "compact", digits?: number) {
  const precision = digits ?? (format === "compact" ? 2 : format === "percent" || format === "points" ? 1 : 0);
  if (!Number.isFinite(value)) return { text: "—", label: "Unavailable", precision };
  const shown = visibleValue(value, precision);
  const amount = Math.abs(shown);
  const magnitude = format === "compact" ? (amount > 0 && amount < 1 ? money(amount, 2) : compactMoney(amount))
    : format === "summary" ? summaryMoney(amount)
    : format === "money" ? money(amount, precision)
    : amount.toLocaleString("en-US", { minimumFractionDigits: precision, maximumFractionDigits: precision }) +
      (format === "percent" ? "%" : format === "points" ? " pts" : "");
  const arrow = shown > 0 ? "↑ " : shown < 0 ? "↓ " : "";
  const direction = shown > 0 ? "Increase of " : "Decrease of ";
  const label = shown ? direction + magnitude.replace(" pts", " percentage points") : "No change";
  return { text: arrow + (shown < 0 ? "(" + magnitude + ")" : magnitude), label, precision };
}

export const pct = (n: number) => (100 * n).toFixed(1) + "%";
