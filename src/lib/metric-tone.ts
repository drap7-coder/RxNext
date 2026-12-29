import { money, visibleValue } from "./format";

/**
 * Semantic tone for pharmacy metrics.
 * Increased costs are adverse. Increased savings are favorable.
 */
export type MetricTone = "adverse" | "favorable" | "neutral";

export type MetricToneOptions = {
  /** When true, higher values are bad (spend, PMPM above baseline). Default false. */
  higherIsWorse?: boolean;
  epsilon?: number;
};

export function metricTone(
  value: number,
  { higherIsWorse = false, epsilon = 1e-9 }: MetricToneOptions = {},
): MetricTone {
  if (!Number.isFinite(value) || Math.abs(value) <= epsilon) return "neutral";
  const positive = value > 0;
  if (higherIsWorse) return positive ? "adverse" : "favorable";
  return positive ? "favorable" : "adverse";
}

export function toneClass(tone: MetricTone, prefix = "delta"): string {
  return `${prefix}--${tone}`;
}

/** The sign describes direction. The metric determines whether that direction helps. */
export function changeClass(value: number, kind: "cost" | "savings" | "neutral", digits = 2) {
  if (kind === "neutral") return toneClass("neutral");
  return toneClass(metricTone(visibleValue(value, digits), { higherIsWorse: kind === "cost" }));
}

export function netLabel(value: number) {
  if (!Number.isFinite(value)) return "Unavailable";
  const shown = visibleValue(value, 0);
  return shown > 0 ? "Net savings" : shown < 0 ? "Net loss" : "Break-even";
}

/** Year-one results are outcomes, not changes from last year. Always render the label with the amount. */
export function netResult(value: number) {
  const label = netLabel(value);
  const amount = money(Math.abs(value));
  return {
    label,
    amount,
    summary: visibleValue(value, 0) ? label + " of " + amount : label,
    className: changeClass(value, "savings", 0),
  };
}
