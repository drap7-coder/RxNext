import { summaryMoney, visibleValue } from "./format";

/** Color follows the displayed sign for all changes, including costs, savings and utilization. */
export function changeClass(value: number, digits = 2) {
  const shown = visibleValue(value, digits);
  if (!Number.isFinite(shown) || !shown) return "delta--neutral";
  return shown > 0 ? "delta--positive" : "delta--negative";
}

export function netResult(value: number) {
  const shown = visibleValue(value, 0);
  const label = !Number.isFinite(value) ? "Unavailable"
    : shown > 0 ? "Net savings" : shown < 0 ? "Net loss" : "Break-even";
  return {
    label,
    amount: summaryMoney(value),
    // In prose, the word "loss" already supplies the direction.
    summary: Number.isFinite(value) && shown ? label + " of " + summaryMoney(Math.abs(value)) : label,
    className: changeClass(value, 0),
  };
}
