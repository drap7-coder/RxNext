export function money(n: number, digits = 0) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: digits,
  }).format(n);
}

export function compactMoney(n: number):string {
  if (n < 0) return "−" + compactMoney(Math.abs(n));
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `$${Math.round(n / 1_000)}k`;
  return money(n);
}

export function direction(n: number) {
  return n > 0 ? "rx-up" : n < 0 ? "rx-down" : "rx-flat";
}
export function roundedChange(n: number) {
  const magnitude = Math.abs(n);
  return (
    (n > 0 ? "+" : n < 0 ? "−" : "") +
    (magnitude > 0 && magnitude < 1
      ? money(magnitude, 2)
      : compactMoney(magnitude))
  );
}
export const pct = (n: number) => (100 * n).toFixed(1) + "%";
